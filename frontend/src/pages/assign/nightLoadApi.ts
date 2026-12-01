/**
 * Gece yoğunluğu isteği: GET /api/night-load.
 * Cevap backend'deki NightLoadOut şemasıyla aynı (backend/app/processes/schemas.py); burada
 * sayfanın kullandığı NightLoad tipine çevrilir.
 * Hesabın kuralları: backend/docs/db-design.md → "Gece yoğunluğu nasıl hesaplanır"
 */

import { apiRequest } from '../../api/apiRequest'
import { NIGHT_HOURS } from './nightLoad'

/** Bu gecenin doluluğu. Diziler NIGHT_HOURS ile aynı sırada. */
export type NightLoad = {
  /** Her saatin doluluk yüzdesi (0–100). */
  loads: number[]
  /** Dilimi bitmiş saatler. Böyle bir saati seçen görev bir sonraki geceye yazılır. */
  passed: boolean[]
  /** Bu gece bekleyen görev sayısı (bütün projelerde). */
  queuedCount: number
  /** En sakin saatin sırası; görevin varsayılan başlangıç saati. */
  calmestSlot: number
  /** Bir saatte sığan iş, dakika. */
  capacityMinutes: number
  /** Adımları belli olmayan görevin tahmini süresi, dakika. */
  defaultTaskMinutes: number
}

/** Backend'in cevabı. Alan adları backend'deki gibi snake_case. */
type NightLoadOut = {
  capacity_minutes: number
  default_task_minutes: number
  queued_count: number
  calmest_hour: string
  hours: { hour: string; load: number; passed: boolean }[]
}

export async function fetchNightLoad(username: string): Promise<NightLoad> {
  const out = await apiRequest<NightLoadOut>(username, '/api/night-load')
  return {
    loads: out.hours.map((hour) => hour.load),
    passed: out.hours.map((hour) => hour.passed),
    queuedCount: out.queued_count,
    calmestSlot: NIGHT_HOURS.indexOf(out.calmest_hour),
    capacityMinutes: out.capacity_minutes,
    defaultTaskMinutes: out.default_task_minutes,
  }
}
