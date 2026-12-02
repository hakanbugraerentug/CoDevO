/*
 * Bitmiş Görevler sayfasının veri tipleri.
 * Veri backend'den gelir ve bu tiplere completedTasksApi.ts'te çevrilir.
 */

/** Görevin genel sonucu: ok = bütün adımlar bitti, fail = bir adım başarısız oldu ve görev durdu. */
export type TaskStatus = 'ok' | 'fail'

/**
 * Bir commit'te değişen tek dosya.
 * lines: birleşik diff (unified diff) satırları. Her satırın ilk karakteri satırın türünü söyler:
 *   ' ' bağlam (değişmeyen), '+' eklenen, '-' silinen, '@' hunk başlığı ("@@ -18,9 +19,12 @@ ...").
 */
export type DiffFile = {
  path: string
  /** Dosya bu commit'te mi oluşturuldu? Başlığında "Yeni dosya" rozeti çıkar. */
  isNew?: boolean
  lines: string[]
}

/** Başarısız bir adımın hata bilgisi. */
export type StepFailure = {
  /** Kırmızı kutunun başlığı. Örn. "2 test başarısız oldu, adım durduruldu" */
  title: string
  /** Test çıktısı; satır sonlarıyla olduğu gibi gösterilir. */
  log: string
}

/** Görevin bir adımı (alt görevi). Kod değiştiren her adım bir commit'tir. */
export type TaskStep = {
  title: string
  /** Commit'in kısa hash'i. Commit oluşmadıysa (adım başarısız oldu ya da kod değiştirmedi) "—". */
  hash: string
  /** Örn. "25 Kas 2026 · 01:09" */
  date: string
  /** Boşsa adımda kod değişikliği yoktur; ajan yalnızca kodu incelemiştir. */
  files: DiffFile[]
  /** Commit'i atan ajanın e-postası (commit'in yazarı). Commit yoksa boş. */
  authorEmail: string
  /** Varsa adım başarısız olmuştur. */
  failure?: StepFailure
}

export type CompletedTask = {
  id: string
  title: string
  /** Görevin çalıştığı dal. Örn. "codevo/20261202-0100-tfs-4821" */
  branch: string
  /** Dalın açıldığı uzak dal. Örn. "master" */
  baseBranch: string
  /** Sekmede gösterilen zaman: görevin başladığı an. Örn. "2 Ara 2026 · 01:00" */
  time: string
  /** Görevi veren kişi ya da ajan. */
  requester: string
  status: TaskStatus
  steps: TaskStep[]
  /** Push'un gideceği uzak depo: projenin repo adresi. */
  remoteUrl: string
}

/** Görevin, kod değiştiren ilk adımının sırası. Hiçbir adım kod değiştirmediyse 0. */
export function firstStepWithChanges(task: CompletedTask): number {
  const index = task.steps.findIndex((step) => step.files.length > 0)
  return index === -1 ? 0 : index
}

/** Tarihi "1 Ara 2026 · 21:05" biçimine çevirir (commit tarihi, görevin saati, push zamanı). */
export function formatDateTime(date: Date): string {
  const day = date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })
  const time = date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  return `${day} · ${time}`
}
