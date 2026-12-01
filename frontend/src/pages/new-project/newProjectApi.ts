/**
 * Proje oluşturma isteği: POST /api/projects.
 * Gövde ve cevap backend'deki şemalarla aynı (backend/app/projects/schemas.py → ProjectCreate, ProjectOut).
 */

import { apiRequest } from '../../api/apiRequest'
import type { ProjectRef } from '../projects/projects'
import type { BackendModuleId, ModuleChoice } from './newProjectSteps'

/** İsteğin gövdesi. Alan adları backend'deki gibi snake_case. */
export type ProjectCreateRequest = {
  title: string
  git_repo_name: string
  git_url: string
  /** Repoya erişim anahtarı (TFS PAT). Backend repoyu bununla klonlar; cevapta geri dönmez. */
  pat: string
  /** 7 modülün hepsi için bir seçim. */
  modules: Record<BackendModuleId, ModuleChoice>
}

/** Backend'in cevabından bize gereken kısım (cevapta başka alanlar da var). */
type ProjectCreateResponse = {
  id: string
  title: string
}

/**
 * Yeni projeyi oluşturur ve oluşan projenin kimliğini ve adını verir.
 * Sunucuya ulaşılamazsa ya da cevap başarısızsa hata fırlatır.
 */
export async function createProject(username: string, request: ProjectCreateRequest): Promise<ProjectRef> {
  const data = await apiRequest<ProjectCreateResponse>(username, '/api/projects', { method: 'POST', body: request })
  return { id: data.id, name: data.title }
}
