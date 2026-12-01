/*
 * Bu gecenin bilgileri: saatler, her saatte ajanların kapasitesinin ne kadar dolu olduğu
 * ve kuyrukta bekleyen görev sayısı.
 * GEÇİCİ: Doluluk yüzdeleri ve kuyruk sayısı Görevlendir tasarımındaki (Gorevlendir.dc.html)
 * sahte değerler; ajan kuyruğunun backend'i gelince oradan gelecek.
 */

/** Bu gece kuyrukta bekleyen görev sayısı. Yeni görev kuyruğa bunlardan sonra, bir sonraki sırayla girer. */
export const QUEUED_TASK_COUNT = 7

/** Görevin başlayabileceği saatler (20:00–04:00). Bir saatin bu dizideki sırasına "slot" diyoruz. */
export const NIGHT_HOURS = ['20:00', '21:00', '22:00', '23:00', '00:00', '01:00', '02:00', '03:00', '04:00']

/** Her saatin doluluk yüzdesi (0–100); NIGHT_HOURS ile aynı sırada. */
export const NIGHT_LOAD = [62, 85, 74, 48, 30, 14, 22, 51, 38]

/** Bir saatin ne kadar dolu olduğu: sakin, orta ya da yoğun. */
export type LoadLevel = 'calm' | 'medium' | 'busy'

/** Doluluk seviyesi: %70 ve üstü yoğun, %40–69 orta, daha azı sakin (tasarımdaki eşikler). */
export function getLoadLevel(load: number): LoadLevel {
  if (load >= 70) {
    return 'busy'
  }
  if (load >= 40) {
    return 'medium'
  }
  return 'calm'
}

/** Seviyelerin ekranda (grafik açıklaması, ekran okuyucu) görünen adları. */
export const LOAD_LEVEL_LABELS: Record<LoadLevel, string> = {
  calm: 'Sakin',
  medium: 'Orta',
  busy: 'Yoğun',
}

/**
 * Yeni görevin başlayacağı saate ekleyeceği tahmini doluluk (yüzde puanı), saatin kendi
 * doluluğu hesaba katılmadan. Grafikte o saatin sütununa çizgili bir ek olarak çizilir.
 * GEÇİCİ: Tasarımdaki formül; gerçek tahmini ajan kuyruğunun backend'i verecek.
 *   alt görevlere bölünüyorsa → adım başına 4 puan
 *   bölünmüyorsa             → görev yazılmışsa 6 puan, yazılmamışsa 0
 */
export function getTaskLoadPoints(splitNow: boolean, stepCount: number, hasTask: boolean): number {
  if (splitNow) {
    return stepCount * 4
  }
  return hasTask ? 6 : 0
}

/**
 * Doluluğu en düşük saatin sırası; görevin varsayılan başlangıç saati.
 * indexOf ilk eşleşmeyi verir, yani eşitlikte erken saat seçilir.
 */
export const CALMEST_SLOT = NIGHT_LOAD.indexOf(Math.min(...NIGHT_LOAD))
