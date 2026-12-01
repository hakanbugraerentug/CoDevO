import { NIGHT_HOURS, QUEUED_TASK_COUNT } from './nightLoad'
import type { SubtaskPlan } from './splitTask'
import './SubtaskPanel.css'

type SubtaskPanelProps = {
  /** Editördeki görev metni. */
  text: string
  /** "Hemen alt görevlere ayır" anahtarı açık mı? Bölümün başlığı ve içeriği buna göre değişir. */
  splitNow: boolean
  /** Seçili başlangıç saatinin sırası (NIGHT_HOURS içinde). */
  startSlot: number
  /** Görevin adımlara bölünmüş hâli (splitTask). Sadece anahtar açıkken gösterilir. */
  plan: SubtaskPlan
}

/**
 * Editörün altındaki bölüm: görev yazıldıkça ne olacağını gösterir.
 *   anahtar açık  → "Alt görevler": ana görev şeridi ve altında adımların zaman çizelgesi
 *   anahtar kapalı → "Kuyruğa girecek görev": görev tek parça kuyruğa girer
 * Metin boşken ikisinde de bir boş durum mesajı görünür.
 * Değerler Görevlendir tasarımından (Gorevlendir.dc.html).
 */
export default function SubtaskPanel({ text, splitNow, startSlot, plan }: SubtaskPanelProps) {
  // Baştaki ve sondaki boşluklar sayılmaz; sadece boşluktan oluşan metin boş sayılır.
  const task = text.trim()
  const startTime = NIGHT_HOURS[startSlot]

  return (
    <section className="cv-subtask-panel" aria-labelledby="cv-subtask-panel-heading">
      {/* Lacivert başlık şeridi. İki durumdan sadece biri çizildiği için aynı id ikisinde de kullanılabilir. */}
      <div className="cv-subtask-panel-head">
        {splitNow ? (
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
            <span className="cv-subtask-panel-count">{plan.steps.length} adım</span>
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
              Kuyruğa girecek görev
            </h2>
            <div className="cv-subtask-panel-spacer" />
            <span className="cv-subtask-panel-note">Alt görevlere ayırma, çalışma saatinde yapılacak</span>
          </>
        )}
      </div>

      {/* Anahtar açık ve görev yazılmışsa: ana görev şeridi ve adımların zaman çizelgesi. */}
      {splitNow && task !== '' && (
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
              <span className="cv-subtask-panel-main-task">{task}</span>
              <span className="cv-subtask-panel-main-time">
                {startTime} – {plan.endTime}
              </span>
            </div>
          </div>

          {/*
            Liste uzarsa 380px'te kaydırılır. tabIndex={0}: klavyeyle odaklanıp ok tuşlarıyla kaydırılabilsin.
            role="region" + aria-label: ekran okuyucu bu kaydırılabilir alanı adıyla tanıtır.
          */}
          <div className="cv-subtask-panel-scroll" tabIndex={0} role="region" aria-label="Alt görev listesi, kaydırılabilir">
            <ol className="cv-subtask-panel-steps">
              {plan.steps.map((step, index) => (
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
        </>
      )}

      {/* Anahtar kapalı ve görev yazılmışsa: görev tek parça olarak kuyruğa girer. */}
      {!splitNow && task !== '' && (
        <div className="cv-subtask-panel-body">
          <div className="cv-subtask-panel-queue">
            <span className="cv-subtask-panel-emblem" aria-hidden="true">
              {/* Halka ve turuncu merkez */}
              <svg width="18" height="18" viewBox="0 0 120 120">
                <circle className="cv-subtask-panel-head-stroke" cx="60" cy="60" r="27" fill="none" strokeWidth="12" />
                <circle className="cv-subtask-panel-accent-fill" cx="60" cy="60" r="9" />
              </svg>
            </span>
            <span className="cv-subtask-panel-queue-task">{task}</span>
            {/* Yeni görev, kuyrukta bekleyenlerden sonraki sıraya girer. */}
            <span className="cv-subtask-panel-queue-badge">
              Kuyruk #{QUEUED_TASK_COUNT + 1} · {startTime}
            </span>
          </div>
        </div>
      )}

      {/* Görev yazılmamışsa: ne olacağını anlatan boş durum. */}
      {task === '' && (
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
              ? 'Görevi yazdıkça alt görevler burada tek tek oluşacak.'
              : 'Görevi yazdıkça kuyruğa girecek görev burada görünecek.'}
          </span>
        </div>
      )}
    </section>
  )
}
