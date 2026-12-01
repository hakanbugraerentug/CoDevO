/**
 * Görev (process) istekleri: Görevlendir'de "Kuyruğa ekle" ile eklenen görevler.
 * Cevaplar backend'deki ProcessOut şemasıyla aynı (backend/app/processes/schemas.py);
 * burada sayfanın kullandığı Process tipine çevrilir.
 * DB'deki yapı ve durumların anlamı: backend/docs/db-design.md → "processes"
 */

import { apiRequest } from '../../api/apiRequest'

/** Görevin durumu. splitting: Claude adımlara bölüyor; queued: kuyrukta başlangıç saatini bekliyor. */
export type ProcessStatus = 'splitting' | 'queued' | 'running' | 'done' | 'failed' | 'cancelled'

/** Görevin geldiği öneri kaynağı (öneri penceresinin üç sütunu). */
export type ProcessSourceType = 'tfs' | 'codebeamer' | 'agents'

/** Görev bir öneriden geldiyse kaynağı, ör. { type: 'tfs', ref: '#4821' }. */
export type ProcessSource = {
  type: ProcessSourceType
  ref: string
}

/** Bir alt görev (adım). */
export type ProcessSubTask = {
  number: number
  title: string
  /** Tahmini süre (dakika). */
  minutes: number
}

/** Sayfanın kullandığı görev bilgisi. */
export type Process = {
  id: string
  description: string
  splitNow: boolean
  status: ProcessStatus
  /** Planlanan başlangıç. */
  startAt: Date
  /** Alt görevler; görev bölünene kadar boş. */
  subTasks: ProcessSubTask[]
  /** Hemen bölme başarısız olduysa nedeni; görev yine kuyruktadır, gece bölünür. */
  splitError: string | null
}

/** Yeni görev; POST gövdesi. Alan adları backend'deki gibi snake_case. */
export type NewProcess = {
  description: string
  split_now: boolean
  /** Seçilen başlangıç saati, ör. "01:00" (NIGHT_HOURS'tan biri). */
  start_hour: string
  source: ProcessSource | null
}

/** Backend'in döndürdüğü görevden bize gereken kısım. Alan adları backend'deki gibi snake_case. */
type ProcessOut = {
  id: string
  description: string
  split_now: boolean
  status: ProcessStatus
  /** ISO 8601 metni (UTC), ör. "2026-12-01T22:00:00Z". */
  start_at: string
  sub_tasks: { number: number; title: string; minutes: number }[]
  split_error: string | null
}

/** Görevi kuyruğa ekler: POST /api/projects/{id}/processes. Kaydedilen görevi verir. */
export async function createProcess(username: string, projectId: string, newProcess: NewProcess): Promise<Process> {
  const out = await apiRequest<ProcessOut>(username, `/api/projects/${projectId}/processes`, {
    method: 'POST',
    body: newProcess,
  })
  return toProcess(out)
}

/** Tek bir görevi okur: GET /api/projects/{id}/processes/{pid}. Bölme bitti mi diye sorulur. */
export async function fetchProcess(username: string, projectId: string, processId: string): Promise<Process> {
  const out = await apiRequest<ProcessOut>(username, `/api/projects/${projectId}/processes/${processId}`)
  return toProcess(out)
}

function toProcess(out: ProcessOut): Process {
  return {
    id: out.id,
    description: out.description,
    splitNow: out.split_now,
    status: out.status,
    startAt: new Date(out.start_at),
    subTasks: out.sub_tasks.map(({ number, title, minutes }) => ({ number, title, minutes })),
    splitError: out.split_error,
  }
}

/**
 * Başlangıç zamanını kısa metne çevirir: "2 Ara 01:00".
 * Gün de yazılır, çünkü seçilen saat bu gece geçtiyse görev ertesi geceye yazılır.
 */
export function formatStartAt(date: Date): string {
  const day = date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
  const time = date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  return `${day} ${time}`
}
