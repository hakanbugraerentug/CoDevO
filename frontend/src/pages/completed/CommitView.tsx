import { AGENT_EMAIL, type CompletedTask } from './completedTasks'
import { countFileLines, countStepLines } from './diffStats'
import FileDiff from './FileDiff'
import './CommitView.css'

type CommitViewProps = {
  task: CompletedTask
  /** Gösterilen adımın sırası (task.steps içinde). */
  stepIndex: number
  /** Adımdaki dosyaların kodu açık mı? step.files ile aynı sırada. */
  openFiles: boolean[]
  /** Bir dosyanın başlığına tıklanınca o dosyanın sırasıyla çağrılır. */
  onToggleFile: (fileIndex: number) => void
  /** "Tümünü daralt / genişlet" butonu: true → hepsini aç, false → hepsini kapat. */
  onSetAllFilesOpen: (open: boolean) => void
  onPrev: () => void
  onNext: () => void
}

/** Dosya kutusunun id'si; görev, adım ve dosya sırasından üretilir, böylece sayfada tektir. */
function getFileAnchorId(taskId: string, stepIndex: number, fileIndex: number): string {
  return `cv-file-${taskId}-${stepIndex}-${fileIndex}`
}

/**
 * Bir adımın (commit'in) ayrıntısı: başlık ve önceki/sonraki butonları, commit bilgisi,
 * değişen dosyaların çipleri ve her dosyanın diff'i. Başarısız adımda test çıktısı,
 * kod değiştirmeyen adımda bir boş durum mesajı gösterilir.
 * Değerler Bitmiş Görevler tasarımından (BitmisGorevler.dc.html).
 */
export default function CommitView({
  task,
  stepIndex,
  openFiles,
  onToggleFile,
  onSetAllFilesOpen,
  onPrev,
  onNext,
}: CommitViewProps) {
  const step = task.steps[stepIndex]
  const counts = countStepLines(step)
  const hasFiles = step.files.length > 0
  const isLastStep = stepIndex === task.steps.length - 1
  // En az bir dosya açıksa buton "daralt" der ve hepsini kapatır; hepsi kapalıysa "genişlet" der.
  const anyFileOpen = openFiles.some((open) => open)

  return (
    <>
      <div className="cv-commit-top">
        {/* Başlık satırı */}
        <div className="cv-commit-title-row">
          <div className="cv-commit-heading">
            <span className="cv-commit-overline">
              Adım {stepIndex + 1} / {task.steps.length}
            </span>
            {/* Kartın (section) adı bu başlıktan okunur; Pushla aşamasındaki başlık da aynı id'yi kullanır. */}
            <h1 id="cv-completed-heading" className="cv-commit-title">
              {step.title}
            </h1>
          </div>
          <div className="cv-commit-nav">
            <button className="cv-commit-nav-button" type="button" disabled={stepIndex === 0} onClick={onPrev}>
              <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M15 6l-6 6 6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Önceki
            </button>
            {/* Son adımdan sonra Pushla aşaması gelir. */}
            <button className="cv-commit-nav-button" type="button" onClick={onNext}>
              {isLastStep ? 'Pushla aşaması' : 'Sonraki'}
              <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M9 6l6 6-6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Commit bilgisi */}
        <div className="cv-commit-info">
          <div className="cv-commit-agent">
            {/* CoDevO logosunun lacivert daire üstündeki beyaz hâli */}
            <span className="cv-commit-agent-avatar" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 120 120">
                <path
                  d="M 90.64 34.29 A 40 40 0 1 0 90.64 85.71"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="12"
                  strokeLinecap="square"
                />
                <circle className="cv-commit-agent-accent-fill" cx="60" cy="60" r="9" />
                <circle className="cv-commit-agent-accent-stroke" cx="102" cy="60" r="10" fill="none" strokeWidth="6" />
              </svg>
            </span>
            <span className="cv-commit-agent-text">
              <span className="cv-commit-agent-name">
                codevo
                <span className="cv-commit-agent-badge">Ajan</span>
              </span>
              <span className="cv-commit-agent-email">{AGENT_EMAIL}</span>
            </span>
          </div>

          <div className="cv-commit-meta">
            <span>
              <span className="cv-commit-label">Committer</span> <b>codevo</b> ·{' '}
              <span className="cv-commit-label">Author</span> <b>codevo</b>
            </span>
            <span>
              <span className="cv-commit-label">Tarih</span> {step.date}
            </span>
          </div>

          <div className="cv-commit-meta">
            <span>
              <span className="cv-commit-label">commit</span> <span className="cv-commit-hash">{step.hash}</span>
            </span>
            <span>
              <span className="cv-commit-label">Görevi veren</span> {task.requester}
            </span>
          </div>

          <span className="cv-commit-spacer" />

          <span className="cv-commit-totals">
            <span>{step.files.length} dosya</span>
            <span className="cv-completed-adds">+{counts.adds}</span>
            <span className="cv-completed-dels">−{counts.dels}</span>
          </span>
        </div>

        {/* Değişen dosyaların çipleri: tıklanınca o dosyanın kutusuna kaydırılır (#id bağlantısı). */}
        {hasFiles && (
          <div className="cv-commit-files">
            <span className="cv-commit-overline cv-commit-files-label">Bu commit’te değişen dosyalar</span>
            {step.files.map((file, fileIndex) => {
              const fileCounts = countFileLines(file)
              return (
                <a
                  key={file.path}
                  className="cv-commit-file-chip"
                  href={`#${getFileAnchorId(task.id, stepIndex, fileIndex)}`}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M6 3h8l4 4v14H6z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="cv-commit-file-chip-path">{file.path}</span>
                  <span className="cv-completed-adds">+{fileCounts.adds}</span>
                  <span className="cv-completed-dels">−{fileCounts.dels}</span>
                </a>
              )
            })}
            <span className="cv-commit-spacer" />
            <button className="cv-commit-toggle-all" type="button" onClick={() => onSetAllFilesOpen(!anyFileOpen)}>
              {anyFileOpen ? 'Tümünü daralt' : 'Tümünü genişlet'}
            </button>
          </div>
        )}
      </div>

      {/* Başarısız adım: hata başlığı ve test çıktısı. */}
      {step.failure !== undefined && (
        <div className="cv-commit-failure" role="alert">
          <span className="cv-commit-failure-title">
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="currentColor" />
              <path d="M8 8l8 8M16 8l-8 8" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            {step.failure.title}
          </span>
          <pre className="cv-commit-failure-log">{step.failure.log}</pre>
        </div>
      )}

      {/* Kod değiştirmeyen (ve başarısız olmayan) adım. */}
      {!hasFiles && step.failure === undefined && (
        <div className="cv-commit-empty">
          {/* Büyüteç */}
          <svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M16.5 16.5L21 21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span>Bu adımda kod değişikliği yok; ajan yalnızca kodu inceledi.</span>
        </div>
      )}

      {hasFiles && (
        <div className="cv-commit-diffs">
          {step.files.map((file, fileIndex) => {
            const anchorId = getFileAnchorId(task.id, stepIndex, fileIndex)
            // key'de görev ve adım da var: adım değişince kutular yeniden oluşur ve giriş animasyonu oynar.
            return (
              <FileDiff
                key={anchorId}
                file={file}
                number={fileIndex + 1}
                anchorId={anchorId}
                open={openFiles[fileIndex]}
                onToggle={() => onToggleFile(fileIndex)}
              />
            )
          })}
        </div>
      )}
    </>
  )
}
