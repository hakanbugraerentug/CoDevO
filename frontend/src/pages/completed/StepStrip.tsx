import { Fragment } from 'react'
import type { TaskStep } from './completedTasks'
import { countStepLines } from './diffStats'
import type { PushStatus } from './push'
import './StepStrip.css'

/** Bir adım kartının genişliği (px). StepStrip.css'teki .cv-step-tab genişliğiyle aynı olmalı. */
const STEP_WIDTH = 236
/** Kartlar arasındaki bağlantı çizgisinin genişliği (px). StepStrip.css'teki .cv-step-strip-link ile aynı olmalı. */
const LINK_WIDTH = 20

/** Pushla sekmesinin her durumdaki yazıları. */
const PUSH_TAB_TEXT: Record<PushStatus, { label: string; sublabel: string }> = {
  idle: { label: 'Pushla', sublabel: 'Son aşama' },
  running: { label: 'Gönderiliyor…', sublabel: 'git push' },
  ok: { label: 'Push edildi', sublabel: 'origin’de' },
  err: { label: 'Push hatası', sublabel: 'Tekrar deneyin' },
}

type StepStripProps = {
  steps: TaskStep[]
  /** Seçili adımın sırası. steps.length ise son aşama (Pushla) seçilidir. */
  selectedIndex: number
  /** Görevin push durumu; en sondaki Pushla sekmesinin görünümü buna göre değişir. */
  pushStatus: PushStatus
  /** Bir adıma (ya da Pushla sekmesine) gidilmek istenince o sırayla çağrılır. */
  onSelect: (index: number) => void
}

/**
 * Sayfanın ikinci sırası: görevin adımları ve en sonda Pushla aşaması, yan yana kartlar hâlinde.
 * Kartlar tek bir şeritte (track) dizilir; şerit, seçili kartın ortası pencerenin ortasına gelecek
 * kadar sola kaydırılır. Böylece seçili adım hep ortada durur ve altındaki üçgen onu gösterir.
 * Değerler Bitmiş Görevler tasarımından (BitmisGorevler.dc.html).
 */
export default function StepStrip({ steps, selectedIndex, pushStatus, onSelect }: StepStripProps) {
  const lastIndex = steps.length // Pushla aşaması
  const atFirst = selectedIndex === 0
  const atLast = selectedIndex === lastIndex
  const pushSelected = selectedIndex === lastIndex
  const pushText = PUSH_TAB_TEXT[pushStatus]

  // Şerit pencerenin ortasından başlar (CSS: margin-left: 50%). i. kartın sol kenarı şeridin
  // başından i × (kart + bağlantı) uzakta; ortası buna yarım kart eklenerek bulunur.
  // Şerit bu kadar sola kaydırılınca seçili kartın ortası pencerenin ortasına gelir.
  const trackOffset = selectedIndex * (STEP_WIDTH + LINK_WIDTH) + STEP_WIDTH / 2

  return (
    <div className="cv-step-strip">
      <button
        className="cv-step-strip-arrow"
        type="button"
        aria-label="Önceki adım"
        disabled={atFirst}
        onClick={() => onSelect(selectedIndex - 1)}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M15 6l-6 6 6 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {/* Pencere: taşan kartları gizler, kenarlarda kartları soldurur. */}
      <div className="cv-step-strip-window">
        {/* Seçili kartı gösteren lacivert üçgen; pencerenin alt ortasında sabit. */}
        <span className="cv-step-strip-pointer" aria-hidden="true" />

        <div
          className="cv-step-strip-track"
          role="tablist"
          aria-label="Alt görevler"
          style={{ transform: `translateX(-${trackOffset}px)` }}
        >
          {steps.map((step, index) => {
            const failed = step.failure !== undefined
            const hasChanges = step.files.length > 0
            const counts = countStepLines(step)
            return (
              // Fragment: bağlantı çizgisi ve kart, aradaki fazladan bir kutu olmadan şeride dizilir.
              <Fragment key={index}>
                {index > 0 && (
                  <span
                    className={`cv-step-strip-link ${failed ? 'cv-step-strip-link-failed' : ''}`}
                    aria-hidden="true"
                  />
                )}
                <button
                  className={`cv-step-tab ${failed ? 'cv-step-tab-failed' : ''}`}
                  type="button"
                  role="tab"
                  aria-selected={index === selectedIndex}
                  onClick={() => onSelect(index)}
                >
                  <span className="cv-step-tab-number">
                    {failed ? (
                      <>
                        {/* Çarpı */}
                        <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            d="M6 6l12 12M18 6L6 18"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3.4"
                            strokeLinecap="round"
                          />
                        </svg>
                        <span className="cv-sr-only">Başarısız:</span>
                      </>
                    ) : (
                      index + 1
                    )}
                  </span>
                  <span className="cv-step-tab-text">
                    <span className="cv-step-tab-title">{step.title}</span>
                    <span className="cv-step-tab-sub">
                      <span className="cv-step-tab-hash">{step.hash}</span>
                      <span>· {step.files.length} dosya</span>
                      <span className="cv-step-tab-spacer" />
                      {hasChanges && (
                        <>
                          <span className="cv-completed-adds cv-step-tab-adds">+{counts.adds}</span>
                          <span className="cv-completed-dels cv-step-tab-dels">−{counts.dels}</span>
                        </>
                      )}
                    </span>
                  </span>
                </button>
              </Fragment>
            )
          })}

          {/* Son aşama: Pushla. Önündeki kesik çizgi ve kartın renkleri push durumuna göre değişir. */}
          <span className={`cv-step-strip-push-link cv-step-strip-push-link-${pushStatus}`} aria-hidden="true" />
          <button
            className={`cv-step-tab cv-push-tab cv-push-tab-${pushStatus}`}
            type="button"
            role="tab"
            aria-selected={pushSelected}
            onClick={() => onSelect(lastIndex)}
          >
            <span className="cv-push-tab-icon">
              <PushTabIcon status={pushStatus} />
            </span>
            <span className="cv-step-tab-text">
              <span className="cv-push-tab-label">{pushText.label}</span>
              <span className="cv-step-tab-sub">{pushText.sublabel}</span>
            </span>
          </button>
        </div>
      </div>

      <button
        className="cv-step-strip-arrow"
        type="button"
        aria-label="Sonraki adım"
        disabled={atLast}
        onClick={() => onSelect(selectedIndex + 1)}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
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
  )
}

/** Pushla sekmesinin ikonu: bekliyor → yukarı ok, gönderiliyor → dönen yay, gönderildi → tik, hata → çarpı. */
function PushTabIcon({ status }: { status: PushStatus }) {
  const paths: Record<PushStatus, string> = {
    idle: 'M12 19V5M5 12l7-7 7 7',
    running: 'M21 12a9 9 0 0 0-9-9',
    ok: 'M5 12.5l4.5 4.5L19 7.5',
    err: 'M6 6l12 12M18 6L6 18',
  }
  return (
    <svg
      className={status === 'running' ? 'cv-completed-spin' : undefined}
      width="13"
      height="13"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        d={paths[status]}
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
