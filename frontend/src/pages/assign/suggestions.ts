/*
 * "Benim yerime görev öner" penceresinin üç sütunu: TFS, codeBeamer ve diğer ajanlar.
 * Önerilerin kendisi backend'den gelir (suggestionsApi.ts); burada sütunların sabit bilgileri var.
 */

import type { SuggestionSourceId } from './suggestionsApi'

/** Bir sütunun sabit bilgileri. */
export type SuggestionSource = {
  id: SuggestionSourceId
  name: string
  subtitle: string
  /** Sütunun bir tam turu kaç saniye sürer. Sütunlar aynı hızda kaymasın diye her birinde farklı. */
  loopSeconds: number
}

export const SUGGESTION_SOURCES: SuggestionSource[] = [
  { id: 'tfs', name: 'TFS', subtitle: 'Work item’lar', loopSeconds: 46 },
  { id: 'codebeamer', name: 'codeBeamer', subtitle: 'SGÖ · STT · YGÖ maddeleri', loopSeconds: 54 },
  { id: 'agents', name: 'Ajanlar', subtitle: 'Diğer ajanların önerileri', loopSeconds: 50 },
]
