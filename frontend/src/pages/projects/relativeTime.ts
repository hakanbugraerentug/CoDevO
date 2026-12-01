const MINUTE_MS = 60 * 1000

/**
 * Bir zamanın şu andan ne kadar önce olduğunu kısa Türkçe metinle verir:
 *   1 dakikadan az → "Az önce"
 *   1 saatten az   → "12 dk önce"
 *   1 günden az    → "3 saat önce"
 *   24–48 saat     → "Dün"  (takvim günü değil, geçen süreye göre)
 *   daha eski      → "5 gün önce"
 * Bilgisayar saati geride olduğu için gelecekte görünen bir zaman da "Az önce" sayılır.
 */
export function formatRelativeTime(date: Date, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - date.getTime()) / MINUTE_MS)
  if (minutes < 1) {
    return 'Az önce'
  }
  if (minutes < 60) {
    return `${minutes} dk önce`
  }
  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    return `${hours} saat önce`
  }
  const days = Math.floor(hours / 24)
  if (days === 1) {
    return 'Dün'
  }
  return `${days} gün önce`
}
