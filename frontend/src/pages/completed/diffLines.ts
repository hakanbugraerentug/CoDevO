/*
 * Diff satırlarını ekranda çizilecek satırlara çevirir: her satırın türü ve
 * eski / yeni dosyadaki satır numarası. Diff satırlarının biçimi: completedTasks.ts → DiffFile.
 */

/** hunk = "@@ ... @@" başlığı, add = eklenen, del = silinen, context = değişmeyen satır. */
export type DiffRowKind = 'hunk' | 'add' | 'del' | 'context'

export type DiffRow = {
  kind: DiffRowKind
  /** Satırın eski dosyadaki numarası. Eklenen satırda ve hunk başlığında yok (null). */
  oldNo: number | null
  /** Satırın yeni dosyadaki numarası. Silinen satırda ve hunk başlığında yok (null). */
  newNo: number | null
  /** Ekrana yazılacak metin: baştaki işaret karakteri atılmış satır (hunk başlığında satırın tamamı). */
  text: string
}

/** "@@ -18,9 +19,12 @@" içinden eski (18) ve yeni (19) başlangıç numaralarını yakalar. */
const HUNK_START = /-(\d+)(?:,\d+)? \+(\d+)/

/**
 * Numaralar her hunk başlığında oradaki başlangıç değerlerine kurulur, sonra satır satır artar:
 * bağlam satırı ikisini de, silinen satır sadece eskiyi, eklenen satır sadece yeniyi artırır.
 */
export function toDiffRows(lines: string[]): DiffRow[] {
  const rows: DiffRow[] = []
  let oldNo = 0
  let newNo = 0

  for (const line of lines) {
    const mark = line[0]
    const text = line.slice(1)

    if (mark === '@') {
      const match = HUNK_START.exec(line)
      if (match) {
        oldNo = Number(match[1])
        newNo = Number(match[2])
      }
      rows.push({ kind: 'hunk', oldNo: null, newNo: null, text: line })
    } else if (mark === '+') {
      rows.push({ kind: 'add', oldNo: null, newNo, text })
      newNo++
    } else if (mark === '-') {
      rows.push({ kind: 'del', oldNo, newNo: null, text })
      oldNo++
    } else {
      rows.push({ kind: 'context', oldNo, newNo, text })
      oldNo++
      newNo++
    }
  }

  return rows
}
