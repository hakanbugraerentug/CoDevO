import type { DiffFile } from './completedTasks'
import { toDiffRows } from './diffLines'
import { countFileLines } from './diffStats'
import './FileDiff.css'

/** Satırın başındaki işaret. Silinen için tire değil eksi işareti (−), tasarımdaki gibi. */
const SIGNS = { hunk: '', add: '+', del: '−', context: '' }

type FileDiffProps = {
  file: DiffFile
  /** Dosyanın commit içindeki sırası (1'den başlar); başlıktaki hapta gösterilir. */
  number: number
  /** Kutunun id'si; üstteki dosya çipleri buraya bağlantı verir. */
  anchorId: string
  /** Kod açık mı? Kapalıyken yalnızca başlık görünür. */
  open: boolean
  /** Başlığa tıklanınca çağrılır. */
  onToggle: () => void
}

/**
 * Bir commit'te değişen tek dosyanın diff'i: tıklanınca açılıp kapanan başlık ve altında
 * eski / yeni satır numaralı kod. Uzun satırlar kutunun içinde yatayda kaydırılır.
 * Değerler Bitmiş Görevler tasarımından (BitmisGorevler.dc.html).
 */
export default function FileDiff({ file, number, anchorId, open, onToggle }: FileDiffProps) {
  const counts = countFileLines(file)

  return (
    <div id={anchorId} className="cv-file-diff">
      <button
        className={`cv-file-diff-head ${open ? 'cv-file-diff-head-open' : ''}`}
        type="button"
        aria-expanded={open}
        onClick={onToggle}
      >
        {/* Aşağı ok; kapalıyken sağa bakacak şekilde döner. */}
        <svg className="cv-file-diff-chevron" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M6 9l6 6 6-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="cv-file-diff-number">{number}</span>
        {/* Dosya */}
        <svg className="cv-file-diff-file-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 3h8l4 4v14H6z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M14 3v4h4" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
        <span className="cv-file-diff-path">{file.path}</span>
        {file.isNew && <span className="cv-file-diff-new">Yeni dosya</span>}
        <span className="cv-completed-adds">+{counts.adds}</span>
        <span className="cv-completed-dels">−{counts.dels}</span>
      </button>

      {open && (
        <div className="cv-file-diff-code">
          {/* min-width: max-content → en uzun satır kadar genişler; kaydırma dıştaki kutuda olur. */}
          <div className="cv-file-diff-lines">
            {toDiffRows(file.lines).map((row, index) => (
              <div key={index} className={`cv-diff-row cv-diff-row-${row.kind}`}>
                {/* Hunk başlığında numara yerine "…" yazılır. */}
                <span className="cv-diff-no">{row.kind === 'hunk' ? '…' : row.oldNo}</span>
                <span className="cv-diff-no cv-diff-no-new">{row.kind === 'hunk' ? '…' : row.newNo}</span>
                <span className="cv-diff-sign">{SIGNS[row.kind]}</span>
                <span className="cv-diff-text">{row.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
