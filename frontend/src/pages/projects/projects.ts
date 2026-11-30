/*
 * Proje seçimi sayfasının veri tipleri ve proje listesi.
 * Alanlar proje seçimi tasarımındaki örnek veriden (ProjeSecim.dc.html).
 * Liste şimdilik boş; veri sonraki görevde eklenecek.
 */

import type { ModuleId } from '../home/modules'

/** Bir entegrasyonun bağlantı durumu: ok = bağlı, off = bağlı değil, err = bağlantı hatası. */
export type IntegrationStatus = 'ok' | 'off' | 'err'

/** Bir projede tek bir modülün durumu. */
export type ProjectModule = {
  /** Modül bu projede açık mı? Kapalı modül kartta gri ve kesik çizgili görünür. */
  enabled: boolean
  /** Modüldeki yeni bildirim sayısı. */
  notifications: number
}

export type Project = {
  id: string
  /** Örn. "Proje Alfa" */
  name: string
  /** Karttaki kutuda gösterilen baş harfler. Örn. "PA" */
  initials: string
  /** Örn. "repo/proje-alfa" */
  repo: string
  /** Ekranda olduğu gibi gösterilen son güncelleme metni. Örn. "12 dk önce" */
  lastUpdated: string
  /** Record<ModuleId, ...> sayesinde 9 modülden biri unutulursa TypeScript hata verir. */
  modules: Record<ModuleId, ProjectModule>
  integrations: {
    codebeamer: IntegrationStatus
    tfs: IntegrationStatus
  }
}

/**
 * Bir projeyi seçmek için yeterli bilgi: kimliği ve adı.
 * Pick<Project, ...> → Project tipinden sadece bu iki alanı alır; tam bir Project de bu tipe uyar.
 * Yeni oluşturulan projenin elinde sadece bu bilgiler olduğu için App bu tipi tutar.
 */
export type ProjectRef = Pick<Project, 'id' | 'name'>

/** Proje listesi. Veri sonraki görevde eklenecek. */
export const PROJECTS: Project[] = []

/** Projenin tüm modüllerindeki bildirimlerin toplamı (tasarımdaki gibi kapalı modüller dahil). */
export function getNotificationCount(project: Project): number {
  return Object.values(project.modules).reduce((sum, module) => sum + module.notifications, 0)
}
