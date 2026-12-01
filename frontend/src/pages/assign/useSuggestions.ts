import { useEffect, useState } from 'react'
import { SUGGESTION_SOURCES } from './suggestions'
import { fetchSuggestions, type SuggestionList, type SuggestionSourceId } from './suggestionsApi'

/** Bir sütunun yüklenme durumu. */
export type SuggestionColumnState =
  | { kind: 'loading' }
  | { kind: 'loaded'; list: SuggestionList }
  /** İstek başarısız oldu (ağ hatası, sunucu hatası). */
  | { kind: 'failed' }

export type SuggestionColumns = Record<SuggestionSourceId, SuggestionColumnState>

const ALL_LOADING: SuggestionColumns = {
  tfs: { kind: 'loading' },
  codebeamer: { kind: 'loading' },
  agents: { kind: 'loading' },
}

/**
 * Üç kaynağın önerilerini ayrı ayrı yükler; her sütun kendi cevabı gelince dolar, biri yavaşsa
 * diğerlerini beklemez. reloadCount her arttığında yeniden yüklenir (ör. pencere açılınca);
 * yeniden yüklenirken eski öneriler ekranda kalır.
 *
 * ignore: effect kapandıktan sonra (sayfadan çıkıldı ya da yeniden yükleme başladı) gelen
 * eski cevaplar state'e yazılmaz.
 */
export function useSuggestions(username: string, projectId: string, reloadCount: number): SuggestionColumns {
  const [columns, setColumns] = useState<SuggestionColumns>(ALL_LOADING)

  useEffect(() => {
    let ignore = false
    for (const source of SUGGESTION_SOURCES) {
      fetchSuggestions(username, projectId, source.id)
        .then((list) => {
          if (!ignore) {
            setColumns((previous) => ({ ...previous, [source.id]: { kind: 'loaded', list } }))
          }
        })
        .catch(() => {
          if (!ignore) {
            setColumns((previous) => ({ ...previous, [source.id]: { kind: 'failed' } }))
          }
        })
    }
    return () => {
      ignore = true
    }
  }, [username, projectId, reloadCount])

  return columns
}

/** Yüklenmiş sütunlardaki toplam öneri sayısı; "Benim yerime görev öner" butonunun rozeti. */
export function countSuggestions(columns: SuggestionColumns): number {
  let count = 0
  for (const column of Object.values(columns)) {
    if (column.kind === 'loaded') {
      count += column.list.items.length
    }
  }
  return count
}
