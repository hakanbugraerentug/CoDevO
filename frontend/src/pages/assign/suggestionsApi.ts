/**
 * Görev önerisi istekleri: GET /api/projects/{id}/suggestions/{kaynak}.
 * Her kaynağın (TFS, codeBeamer, ajanlar) kendi adresi var; cevap backend'deki SuggestionList
 * şemasıyla aynı (backend/app/suggestions/schemas.py), alan adları zaten aynı olduğu için çevrilmez.
 * Ayrıntılar: backend/docs/db-design.md → "suggestions"
 */

import { apiRequest } from '../../api/apiRequest'

/** Önerinin geldiği yer. CSS'teki renkler (karo, etiket) bu id'ye göre seçilir. */
export type SuggestionSourceId = 'tfs' | 'codebeamer' | 'agents'

/** Bir öneri kartı. */
export type Suggestion = {
  /** Kaynaktaki kimliği (TFS work item no, codeBeamer madde no, ajan önerisinin id'si). */
  id: string
  /** Kısa tür etiketi, ör. "Bug", "YGÖ", "Security". */
  tag: string
  /** Kaynaktaki numarası ya da kısa bağlamı, ör. "#4821", "YGÖ-112", "kapsam %58". */
  reference: string
  title: string
  /** Kartın altındaki küçük bilgi, ör. "Öncelik 1", "Sprint 24". */
  meta: string
  /** "Görev yap"a basılınca editöre yazılacak görev açıklaması. */
  description: string
}

/** Kaynağın durumu: ok = okundu, off = entegrasyon ayarlı değil, err = okunamadı. */
export type SuggestionSourceStatus = 'ok' | 'off' | 'err'

/** Bir kaynağın önerileri ve durumu. */
export type SuggestionList = {
  status: SuggestionSourceStatus
  items: Suggestion[]
}

/** Bir kaynağın önerilerini okur. */
export async function fetchSuggestions(
  username: string,
  projectId: string,
  source: SuggestionSourceId,
): Promise<SuggestionList> {
  return apiRequest<SuggestionList>(username, `/api/projects/${projectId}/suggestions/${source}`)
}
