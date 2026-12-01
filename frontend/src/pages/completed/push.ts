/*
 * Bir görevin dalını uzak depoya gönderme (push) durumu.
 *
 * GEÇİCİ: Push endpoint'i henüz yok. startFakePush, tasarımdaki gibi git çıktısını satır satır
 * akıtıp sonuçlanan sahte bir push oynatır (BitmisGorevler.dc.html → runPush). Başarısız görevin
 * push'u uzak depoda reddedilir, başarılınınki kabul edilir. Endpoint gelince yalnızca bu dosya değişir.
 */

import { REMOTE_URL, type CompletedTask } from './completedTasks'

/** idle = henüz basılmadı, running = gönderiliyor, ok = gönderildi, err = uzak depo reddetti. */
export type PushStatus = 'idle' | 'running' | 'ok' | 'err'

/**
 * Log'daki bir satırın rengi:
 * command = çalıştırılan komut (gri), plain = normal çıktı (beyaz), success = yeşil, error = kırmızı.
 */
export type PushLogTone = 'command' | 'plain' | 'success' | 'error'

export type PushLogLine = {
  text: string
  tone: PushLogTone
}

export type PushState = {
  status: PushStatus
  /** Şimdiye kadar gelen log satırları. */
  lines: PushLogLine[]
  /** Push'un bittiği an. Örn. "1 Ara 2026 · 21:05". Sadece ok ve err durumunda var. */
  finishedAt?: string
}

/** Push'a hiç basılmamış görevin durumu. */
export const IDLE_PUSH: PushState = { status: 'idle', lines: [] }

/** İlk log satırının gelmesine kadar geçen süre (ms). Tasarımdaki değer. */
const FIRST_LINE_MS = 350
/** İki log satırı arasındaki süre (ms). Tasarımdaki değer. */
const LINE_INTERVAL_MS = 420
/** Son satırdan sonra sonucun açıklanmasına kadar geçen süre (ms). Tasarımdaki değer. */
const RESULT_DELAY_MS = 200

/** Tasarımdaki git çıktısı. Başarısız görevin push'u CI kontrolüne takılıp reddedilir. */
function getFakeLog(branch: string, rejected: boolean): PushLogLine[] {
  if (rejected) {
    return [
      { text: `$ git push origin ${branch}`, tone: 'command' },
      { text: 'Enumerating objects: 11, done.', tone: 'plain' },
      { text: 'Writing objects: 100% (6/6), 1.02 KiB | 1.02 MiB/s, done.', tone: 'plain' },
      { text: 'remote: error: CI kontrolleri başarısız (2 test)', tone: 'error' },
      { text: `To ${REMOTE_URL}`, tone: 'plain' },
      { text: ` ! [remote rejected] ${branch} -> ${branch} (pre-receive hook declined)`, tone: 'error' },
      { text: `error: failed to push some refs to '${REMOTE_URL}'`, tone: 'error' },
    ]
  }
  return [
    { text: `$ git push origin ${branch}`, tone: 'command' },
    { text: 'Enumerating objects: 23, done.', tone: 'plain' },
    { text: 'Counting objects: 100% (23/23), done.', tone: 'plain' },
    { text: 'Writing objects: 100% (14/14), 2.31 KiB | 2.31 MiB/s, done.', tone: 'plain' },
    { text: `To ${REMOTE_URL}`, tone: 'plain' },
    { text: ` * [new branch]      ${branch} -> ${branch}`, tone: 'success' },
  ]
}

/** Şu anki zaman, "1 Ara 2026 · 21:05" biçiminde. */
function formatNow(): string {
  const now = new Date()
  const date = now.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })
  const time = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  return `${date} · ${time}`
}

/**
 * GEÇİCİ: Sahte push'u başlatır. Durum her değiştiğinde (yeni log satırı, sonuç) onChange
 * push'un o anki tam hâliyle çağrılır. Dönen fonksiyon bekleyen zamanlayıcıları iptal eder;
 * sayfa kapanırken çağrılmalı ki kapanmış sayfanın state'i değiştirilmesin.
 */
export function startFakePush(task: CompletedTask, onChange: (push: PushState) => void): () => void {
  const rejected = task.status === 'fail'
  const log = getFakeLog(task.branch, rejected)
  const timers: number[] = []
  // Gelen satırlar burada birikir; her seferinde dizinin yeni bir kopyası gönderilir.
  let lines: PushLogLine[] = []

  onChange({ status: 'running', lines })

  log.forEach((line, index) => {
    const timer = window.setTimeout(() => {
      lines = [...lines, line]
      onChange({ status: 'running', lines })
    }, FIRST_LINE_MS + index * LINE_INTERVAL_MS)
    timers.push(timer)
  })

  const resultTimer = window.setTimeout(
    () => onChange({ status: rejected ? 'err' : 'ok', lines, finishedAt: formatNow() }),
    FIRST_LINE_MS + log.length * LINE_INTERVAL_MS + RESULT_DELAY_MS,
  )
  timers.push(resultTimer)

  return () => timers.forEach((timer) => window.clearTimeout(timer))
}
