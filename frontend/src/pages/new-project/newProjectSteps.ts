/*
 * Yeni proje anketindeki modül soruları. Ankette bu sırayla sorulur (Dizayn ile başlar).
 * Modül id'leri backend'deki gibi İngilizce (backend/docs/db-design.md).
 */

import type { ModuleId } from '../home/modules'

/** Backend'deki modül id'leri (db-design.md). */
export type BackendModuleId =
  | 'designer'
  | 'documenter'
  | 'structurer'
  | 'tester'
  | 'deployer'
  | 'security_reviewer'
  | 'analyzer'

/**
 * Modül sorularının üç seçeneği. Değerler endpoint'tekiyle aynı
 * (backend/app/projects/schemas.py → ModuleChoice).
 */
export type ModuleChoice = 'yes' | 'no' | 'ai'

/** Seçenekler, ekranda bu sırayla gösterilir. */
export const MODULE_CHOICES: { value: ModuleChoice; label: string }[] = [
  { value: 'yes', label: 'Evet' },
  { value: 'no', label: 'Hayır' },
  { value: 'ai', label: 'CoDevO benim yerime karar ver' },
]

export type ModuleQuestion = {
  /** Backend'e gönderilecek modül id'si. */
  id: BackendModuleId
  /** Ekranda görünen modül adı. */
  title: string
  /**
   * ModuleIcon'un kullandığı frontend modül id'si.
   * Frontend id'leri henüz Türkçe; backend'e bağlanırken db-design.md'ye göre güncellenecek.
   */
  iconId: ModuleId
  /** Ankette sorulan soru. */
  question: string
}

export const MODULE_QUESTIONS: ModuleQuestion[] = [
  {
    id: 'designer',
    title: 'Dizayn',
    iconId: 'dizayn',
    question: 'Bu projenin dizayn edilecek bir arayüzü var mı?',
  },
  {
    id: 'documenter',
    title: 'Dokümanlar',
    iconId: 'dokumanlar',
    question: 'Bu projenin dokümanları var mı?',
  },
  {
    id: 'structurer',
    title: 'Mimari',
    iconId: 'mimari',
    question: 'Bu projenin kodunu yazarken uyduğunuz kurallar var mı?',
  },
  {
    id: 'tester',
    title: 'Testler',
    iconId: 'testler',
    question: 'Bu projenin testleri var mı?',
  },
  {
    id: 'deployer',
    title: 'Canlıya Alma',
    iconId: 'canliya-alma',
    question: "Bu projeyi Kubernetes ya da Rancher'da deploy ediyor musunuz?",
  },
  {
    id: 'security_reviewer',
    title: 'Güvenlik',
    iconId: 'guvenlik',
    question: 'Bu projenin güvenlik açıklarını da raporlamak ister misiniz?',
  },
  {
    id: 'analyzer',
    title: 'Analiz',
    iconId: 'analiz',
    question: 'Bu projenin koduna hakim olmak için analiz aracı ister misiniz?',
  },
]
