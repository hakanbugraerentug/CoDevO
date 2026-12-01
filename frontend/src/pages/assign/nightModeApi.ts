/**
 * Otonom gece modu istekleri. Ayar projenin bir alanıdır (`night_mode`); okumak için projenin
 * kendisi istenir (GET /api/projects/{id}), yazmak için kendi endpoint'i var.
 * Ayrıntılar: backend/docs/db-design.md → "Otonom gece modu nasıl ayarlanır"
 */

import { apiRequest } from '../../api/apiRequest'

/** Projeden bize gereken kısım. Backend alan hiç ayarlanmadıysa da `enabled: true` döner. */
type ProjectNightMode = {
  night_mode: { enabled: boolean }
}

/** Projenin otonom gece modu açık mı? */
export async function fetchNightMode(username: string, projectId: string): Promise<boolean> {
  const project = await apiRequest<ProjectNightMode>(username, `/api/projects/${projectId}`)
  return project.night_mode.enabled
}

/** Otonom gece modunu açar ya da kapatır: PUT /api/projects/{id}/night_mode. */
export async function saveNightMode(username: string, projectId: string, enabled: boolean): Promise<void> {
  await apiRequest<ProjectNightMode>(username, `/api/projects/${projectId}/night_mode`, {
    method: 'PUT',
    body: { enabled },
  })
}
