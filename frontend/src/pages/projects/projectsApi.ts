/**
 * Proje listesi isteği: GET /api/projects.
 * Cevap backend'deki ProjectOut şemasıyla aynı (backend/app/projects/schemas.py).
 * Backend'in verdiği şekil burada sayfanın kullandığı Project tipine çevrilir.
 */

import { apiRequest } from '../../api/apiRequest'
import type { BackendModuleId } from '../new-project/newProjectSteps'
import type { IntegrationStatus, Project, ProjectModule } from './projects'
import { formatRelativeTime } from './relativeTime'

/** Backend'in döndürdüğü projeden bize gereken kısım. Alan adları backend'deki gibi snake_case. */
type ProjectOut = {
  id: string
  title: string
  git_repo_name: string
  modules: Record<BackendModuleId, { enabled: boolean }>
  tfs: { status: IntegrationStatus }
  codebeamer: { status: IntegrationStatus }
  /** ISO 8601 metni, ör. "2026-11-30T16:41:26.957000Z". */
  updated_at: string
}

/** Kullanıcının erişebildiği projeleri verir; en son güncellenen en üstte (backend'in sırası). */
export async function fetchProjects(username: string): Promise<Project[]> {
  const projects = await apiRequest<ProjectOut[]>(username, '/api/projects')
  return projects.map(toProject)
}

function toProject(out: ProjectOut): Project {
  return {
    id: out.id,
    name: out.title,
    initials: getInitials(out.title),
    repo: out.git_repo_name,
    lastUpdated: formatRelativeTime(new Date(out.updated_at)),
    modules: toModules(out.modules),
    integrations: { tfs: out.tfs.status, codebeamer: out.codebeamer.status },
  }
}

/**
 * Proje adından kartta gösterilen baş harfleri üretir (Türkçe büyük harf kuralıyla):
 *   "Proje Alfa" → "PA",  "proje alfa beta" → "PA",  "MyChess" → "MY"
 */
function getInitials(name: string): string {
  const words = name.trim().split(/\s+/)
  const letters = words.length >= 2 ? words[0][0] + words[1][0] : words[0].slice(0, 2)
  return letters.toLocaleUpperCase('tr')
}

/**
 * Backend'in 7 İngilizce modül id'sini frontend'in 9 Türkçe id'sine çevirir
 * (eşleme tablosu: backend/docs/db-design.md → "Modüller").
 * Görevlendir ve Bitmiş Görevler modül değildir, her projede bulunur; bu yüzden hep açık.
 */
function toModules(backendModules: ProjectOut['modules']): Project['modules'] {
  // GEÇİCİ: Bildirim backend'i yok; bütün bildirim sayıları 0.
  const fromBackend = (id: BackendModuleId): ProjectModule => ({
    enabled: backendModules[id].enabled,
    notifications: 0,
  })
  return {
    gorevlendir: { enabled: true, notifications: 0 },
    'bitmis-gorevler': { enabled: true, notifications: 0 },
    dokumanlar: fromBackend('documenter'),
    mimari: fromBackend('structurer'),
    dizayn: fromBackend('designer'),
    testler: fromBackend('tester'),
    'canliya-alma': fromBackend('deployer'),
    guvenlik: fromBackend('security_reviewer'),
    analiz: fromBackend('analyzer'),
  }
}
