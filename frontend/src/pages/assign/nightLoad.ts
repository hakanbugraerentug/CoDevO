/*
 * Gece saatleri ve doluluk seviyeleri. Saat saat doluluk backend'den gelir (nightLoadApi.ts).
 */

import type { NightLoad } from './nightLoadApi'

/**
 * Görevin başlayabileceği saatler (20:00–04:00). Bir saatin bu dizideki sırasına "slot" diyoruz.
 * Backend'deki NIGHT_HOURS ile aynı (backend/app/processes/night.py).
 */
export const NIGHT_HOURS = ['20:00', '21:00', '22:00', '23:00', '00:00', '01:00', '02:00', '03:00', '04:00']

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
 * Görev kuyruğa eklenmeden önce adımları belli olmadığı için varsayılan görev süresi kullanılır:
 * 30 dk / 60 dk kapasite → 50 puan. Doluluk bilinmiyorsa ya da görev yazılmamışsa 0.
 */
export function getTaskLoadPoints(nightLoad: NightLoad | null, hasTask: boolean): number {
  if (nightLoad === null || !hasTask) {
    return 0
  }
  return Math.round((100 * nightLoad.defaultTaskMinutes) / nightLoad.capacityMinutes)
}
