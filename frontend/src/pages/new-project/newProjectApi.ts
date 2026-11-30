/**
 * Proje oluşturma isteği: POST /api/projects.
 * Gövde ve cevap backend'deki şemalarla aynı (backend/app/projects/schemas.py → ProjectCreate, ProjectOut).
 */

import type { ProjectRef } from '../projects/projects'
import type { BackendModuleId, ModuleChoice } from './newProjectSteps'

/** İsteğin gövdesi. Alan adları backend'deki gibi snake_case. */
export type ProjectCreateRequest = {
  title: string
  git_repo_name: string
  git_url: string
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
  const response = await fetch('/api/projects', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // GEÇİCİ: Sahte kimlik doğrulama, isteği kimin gönderdiğini bu başlıktaki kullanıcı adından
      // anlıyor (backend/app/fake_auth/dependencies.py). Keycloak'a geçince burada bir JWT olacak.
      Authorization: `Bearer ${username}`,
    },
    body: JSON.stringify(request),
  })

  // fetch sadece ağ hatasında hata fırlatır. 4xx/5xx cevapları burada ayrıca yakalıyoruz.
  if (!response.ok) {
    throw new Error(`Proje oluşturma isteği başarısız: HTTP ${response.status}`)
  }

  const data: ProjectCreateResponse = await response.json()
  return { id: data.id, name: data.title }
}
