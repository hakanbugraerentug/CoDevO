import { formatStartAt, type Process, type ProcessSubTask } from './processesApi'
import './SubtaskPanel.css'

type SubtaskPanelProps = {
  /** "Hemen alt görevlere ayır" anahtarı açık mı? Henüz görev eklenmediyse başlık ve boş durum buna göre. */
  splitNow: boolean
  /** Bu sayfada kuyruğa eklenen son görev. null ise henüz görev eklenmedi. */
  process: Process | null
}

/** Zaman çizelgesindeki bir adım: alt görev ve başlangıç saati. */
type ScheduledStep = ProcessSubTask & { startTime: string }

/**
 * Editörün altındaki bölüm: kuyruğa eklenen son görevi gösterir.
 *   bölme açık   → "Alt görevler": ana görev şeridi; Claude bölerken bekleme satırı,
 *                  bitince adımların zaman çizelgesi
 *   bölme kapalı → "Kuyruktaki görev": görev tek parça kuyrukta, gece bölünecek
 * Henüz görev eklenmediyse ne olacağını anlatan bir boş durum görünür.
 *
 * Tasarımdan farkı: tasarımda adımlar görev yazılırken canlı oluşuyordu. Gerçek bölmeyi Claude
 * yaptığı için (her tuşta çalıştırılamaz) adımlar görev kuyruğa eklendikten sonra görünür.
 * Değerler Görevlendir tasarımından (Gorevlendir.dc.html).
 */
export default function SubtaskPanel({ splitNow, process }: SubtaskPanelProps) {
  // Görev eklendiyse başlık o görevin seçimine göre; eklenmediyse anahtarın şu anki hâline göre.
  const showSplit = process === null ? splitNow : process.splitNow
  const schedule = process === null ? null : scheduleSteps(process)

  return (
    <section className="cv-subtask-panel" aria-labelledby="cv-subtask-panel-heading">
      {/* Lacivert başlık şeridi. İki durumdan sadece biri çizildiği için aynı id ikisinde de kullanılabilir. */}
      <div className="cv-subtask-panel-head">
        {showSplit ? (
          <>
            {/* Dallanma */}
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path
                className="cv-subtask-panel-head-stroke"
                d="M6 3v6a4 4 0 0 0 4 4h4M6 3v18M18 9v6"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle className="cv-subtask-panel-accent-fill" cx="18" cy="7" r="2.2" />
              <circle className="cv-subtask-panel-accent-fill" cx="18" cy="17" r="2.2" />
            </svg>
            <h2 id="cv-subtask-panel-heading" className="cv-subtask-panel-title">
              Alt görevler
            </h2>
            {schedule !== null && schedule.steps.length > 0 && (
              <span className="cv-subtask-panel-count">{schedule.steps.length} adım</span>
            )}
            <div className="cv-subtask-panel-spacer" />
            <span className="cv-subtask-panel-note cv-subtask-panel-note-mono">
              codevo/&lt;zaman&gt; · her adım ayrı commit
            </span>
          </>
        ) : (
          <>
            {/* Liste */}
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path
                className="cv-subtask-panel-head-stroke"
                d="M4 6h16M4 12h16M4 18h10"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <h2 id="cv-subtask-panel-heading" className="cv-subtask-panel-title">
              {process === null ? 'Kuyruğa girecek görev' : 'Kuyruktaki görev'}
            </h2>
            <div className="cv-subtask-panel-spacer" />
            <span className="cv-subtask-panel-note">Alt görevlere ayırma, çalışma saatinde yapılacak</span>
          </>
        )}
      </div>

      {/* Bölme açık eklenen görev: ana görev şeridi, altında bekleme satırı ya da adımlar. */}
      {process !== null && schedule !== null && process.splitNow && (
        <>
          <div className="cv-subtask-panel-main">
            <div className="cv-subtask-panel-main-strip">
              <span className="cv-subtask-panel-emblem cv-subtask-panel-emblem-sm" aria-hidden="true">
                {/* Halka ve turuncu merkez */}
                <svg width="16" height="16" viewBox="0 0 120 120">
                  <circle className="cv-subtask-panel-head-stroke" cx="60" cy="60" r="27" fill="none" strokeWidth="12" />
                  <circle className="cv-subtask-panel-accent-fill" cx="60" cy="60" r="9" />
                </svg>
              </span>
              {/* Uzun görev tek satırda kalır, sığmayan kısım "…" ile kesilir. */}
              <span className="cv-subtask-panel-main-task">{process.description}</span>
              <span className="cv-subtask-panel-main-time">
                {formatStartAt(process.startAt)}
                {schedule.steps.length > 0 && ` – ${schedule.endTime}`}
              </span>
            </div>
          </div>

          {/* role="status": durum değişince ekran okuyucu okur. */}
          {process.status === 'splitting' && (
            <div className="cv-subtask-panel-waiting" role="status">
              <span className="cv-subtask-panel-spinner" aria-hidden="true" />
              Claude görevi adımlara bölüyor…
            </div>
          )}

          {/* Bölme bitti ama adım yok: hemen bölme başarısız oldu, görev yine de kuyrukta. */}
          {process.status !== 'splitting' && schedule.steps.length === 0 && (
            <div className="cv-subtask-panel-waiting" role="status">
              <span>
                Görev şimdi bölünemedi; kuyrukta bekliyor, gece çalışmadan önce bölünecek.
                {process.splitError !== null && (
                  <span className="cv-subtask-panel-waiting-detail">{process.splitError}</span>
                )}
              </span>
            </div>
          )}

          {schedule.steps.length > 0 && (
            /*
              Liste uzarsa 380px'te kaydırılır. tabIndex={0}: klavyeyle odaklanıp ok tuşlarıyla kaydırılabilsin.
              role="region" + aria-label: ekran okuyucu bu kaydırılabilir alanı adıyla tanıtır.
            */
            <div className="cv-subtask-panel-scroll" tabIndex={0} role="region" aria-label="Alt görev listesi, kaydırılabilir">
              <ol className="cv-subtask-panel-steps">
                {schedule.steps.map((step, index) => (
                  // Her satır bir öncekinden 0.04 sn sonra belirir.
                  <li
                    key={step.number}
                    className="cv-subtask-panel-step"
                    style={{ animationDelay: `${(index * 0.04).toFixed(2)}s` }}
                  >
                    <span className="cv-subtask-panel-step-number">{step.number}</span>
                    <span className="cv-subtask-panel-step-title">{step.title}</span>
                    <span className="cv-subtask-panel-step-time">
                      {/* Saat */}
                      <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
                        <circle className="cv-subtask-panel-step-time-icon" cx="12" cy="12" r="9" fill="none" strokeWidth="2" />
                        <path
                          className="cv-subtask-panel-step-time-icon"
                          d="M12 7v5l3 2"
                          fill="none"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                      {step.startTime} · ~{step.minutes} dk
                    </span>
                    <span className="cv-subtask-panel-step-commit">commit {step.number}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </>
      )}

      {/* Bölme kapalı eklenen görev: tek parça olarak kuyrukta. */}
      {process !== null && !process.splitNow && (
        <div className="cv-subtask-panel-body">
          <div className="cv-subtask-panel-queue">
            <span className="cv-subtask-panel-emblem" aria-hidden="true">
              {/* Halka ve turuncu merkez */}
              <svg width="18" height="18" viewBox="0 0 120 120">
                <circle className="cv-subtask-panel-head-stroke" cx="60" cy="60" r="27" fill="none" strokeWidth="12" />
                <circle className="cv-subtask-panel-accent-fill" cx="60" cy="60" r="9" />
              </svg>
            </span>
            <span className="cv-subtask-panel-queue-task">{process.description}</span>
            <span className="cv-subtask-panel-queue-badge">Kuyrukta · {formatStartAt(process.startAt)}</span>
          </div>
        </div>
      )}

      {/* Henüz görev eklenmediyse: ne olacağını anlatan boş durum. */}
      {process === null && (
        <div className="cv-subtask-panel-empty">
          {/* Soluk dallanma */}
          <svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true">
            <path
              className="cv-subtask-panel-empty-stroke"
              d="M6 3v6a4 4 0 0 0 4 4h4M6 3v18M18 9v6"
              fill="none"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <circle className="cv-subtask-panel-empty-fill" cx="18" cy="7" r="2" />
            <circle className="cv-subtask-panel-empty-fill" cx="18" cy="17" r="2" />
          </svg>
          <span className="cv-subtask-panel-empty-text">
            {splitNow
              ? 'Görevi kuyruğa ekleyince Claude onu adımlara böler; adımlar burada görünecek.'
              : 'Görevi kuyruğa ekleyince burada görünecek; alt görevlere ayırma gece yapılacak.'}
          </span>
        </div>
      )}
    </section>
  )
}

/** Saati "SS:DD" olarak yazar (tarayıcının saat diliminde). */
function formatClock(date: Date): string {
  return date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
}

/**
 * Adımları görevin başlangıcından itibaren arka arkaya dizer: her adımın başlangıç saati
 * önceki adımların tahmini sürelerinin toplamıdır. Son adımın bitiş saatini de verir.
 */
function scheduleSteps(process: Process): { steps: ScheduledStep[]; endTime: string } {
  let cursor = process.startAt.getTime()
  const steps = process.subTasks.map((subTask) => {
    const startTime = formatClock(new Date(cursor))
    cursor += subTask.minutes * 60_000
    return { ...subTask, startTime }
  })
  return { steps, endTime: formatClock(new Date(cursor)) }
}
