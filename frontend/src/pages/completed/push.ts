/*
 * Bir görevin dalını uzak depoya gönderme (push) durumu.
 *
 * startPush backend'e push isteğini gönderir (POST .../processes/{pid}/push). Backend git push'u
 * projenin PAT'iyle çalıştırır ve git'in çıktısını satır satır, renkleriyle döner. İstek sürerken
 * yalnızca çalıştırılan komut satırı gösterilir; çıktı push bitince bir kerede gelir.
 */

import { formatDateTime, type CompletedTask } from './completedTasks'
import { pushTask } from './completedTasksApi'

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

/**
 * Push'u başlatır. Durum her değiştiğinde (başladı, bitti) onChange push'un o anki tam hâliyle
 * çağrılır. Dönen fonksiyon sonucu yok sayar; sayfa kapanırken çağrılmalı ki kapanmış sayfanın
 * state'i değiştirilmesin. (İstek backend'de yine tamamlanır; sonuç görev açılınca görünür.)
 */
export function startPush(
  username: string,
  projectId: string,
  task: CompletedTask,
  onChange: (push: PushState) => void,
): () => void {
  let cancelled = false
  const command: PushLogLine = { text: `$ git push origin ${task.branch}`, tone: 'command' }

  onChange({ status: 'running', lines: [command] })

  pushTask(username, projectId, task.id)
    .then((push) => {
      if (!cancelled) onChange(push)
    })
    .catch((error: Error) => {
      // İstek hiç sonuçlanmadı (ağ hatası, 409...): git çalışmadı ya da sonucu okunamadı.
      if (!cancelled) {
        onChange({
          status: 'err',
          lines: [command, { text: error.message, tone: 'error' }],
          finishedAt: formatDateTime(new Date()),
        })
      }
    })

  return () => {
    cancelled = true
  }
}
