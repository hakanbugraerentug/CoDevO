import { REMOTE_URL, type CompletedTask, type TaskStep } from './completedTasks'
import { countStepLines } from './diffStats'
import type { PushState, PushStatus } from './push'
import './PushStage.css'

type PushStageProps = {
  task: CompletedTask
  push: PushState
  /** Her adımın açılıp açılmadığı (incelendi mi?); task.steps ile aynı sırada. */
  visitedSteps: boolean[]
  /** "İncele" butonuna basılınca o adımın sırasıyla çağrılır. */
  onReviewStep: (stepIndex: number) => void
  /** "Pushla" ya da "Tekrar dene" basılınca çağrılır; onay penceresini açar. */
  onOpenConfirm: () => void
}

/** İnceleme listesinde bir adımın rozeti. */
function getReviewBadge(step: TaskStep, visited: boolean): { text: string; tone: string } {
  if (step.failure !== undefined) {
    return { text: '✕ Başarısız', tone: 'failed' }
  }
  if (step.files.length === 0) {
    return { text: 'Değişiklik yok', tone: 'none' }
  }
  return visited ? { text: '✓ İncelendi', tone: 'seen' } : { text: '! İncelenmedi', tone: 'unseen' }
}

/** Push log kutusunun başlığı ve alt yazısı (bekliyorken kutu hiç çizilmez). */
function getPushHeading(push: PushState, branch: string): { title: string; sub: string } {
  switch (push.status) {
    case 'running':
      return { title: 'Gönderiliyor…', sub: `${branch} → origin` }
    case 'ok':
      return { title: 'Push edildi', sub: `origin/${branch} · ${push.finishedAt ?? ''} · codevo` }
    case 'err':
      return { title: 'Push başarısız', sub: 'Uzak depo değişiklikleri reddetti. Ayrıntılar aşağıda.' }
    case 'idle':
      return { title: '', sub: '' }
  }
}

/**
 * Son aşama: görevin dalını uzak depoya göndermek. Gönderilecek commit'lerin özeti, hangilerinin
 * incelendiği, Pushla butonu ve push başladıktan sonra git çıktısı burada görünür.
 * Değerler Bitmiş Görevler tasarımından (BitmisGorevler.dc.html).
 */
export default function PushStage({ task, push, visitedSteps, onReviewStep, onOpenConfirm }: PushStageProps) {
  // Commit sayısı = kod değiştiren adımlar. İnceleme de yalnızca bunlar için istenir.
  const commitIndexes = task.steps.flatMap((step, index) => (step.files.length > 0 ? [index] : []))
  const reviewedCount = commitIndexes.filter((index) => visitedSteps[index]).length
  const reviewTotal = commitIndexes.length
  const allReviewed = reviewedCount === reviewTotal
  const reviewPercent = reviewTotal === 0 ? 100 : Math.round((reviewedCount / reviewTotal) * 100)
  const heading = getPushHeading(push, task.branch)

  return (
    <div className="cv-push-stage">
      {/* Başlık */}
      <div className="cv-push-stage-top">
        <span className="cv-push-stage-emblem" aria-hidden="true">
          {/* Yukarı ok ve çizgi: depoya gönder */}
          <svg width="24" height="24" viewBox="0 0 24 24">
            <path
              className="cv-push-stage-accent-stroke"
              d="M12 16V4M6 10l6-6 6 6"
              fill="none"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path className="cv-push-stage-brand-stroke" d="M4 20h16" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        </span>
        <div className="cv-push-stage-heading">
          <span className="cv-push-stage-overline">Son aşama</span>
          {/* Kartın (section) adı bu başlıktan okunur; commit görünümündeki başlık da aynı id'yi kullanır. */}
          <h1 id="cv-completed-heading" className="cv-push-stage-title">
            Pushla
          </h1>
          <span className="cv-push-stage-subtitle">
            {reviewTotal} commit uzak depodaki aynı isimli dala gönderilecek. Ana dala dokunulmaz.
          </span>
        </div>
      </div>

      {/* Dal → origin/dal ve uzak depo adresi */}
      <div className="cv-push-stage-route">
        <span className="cv-push-stage-mono">{task.branch}</span>
        <svg width="20" height="12" viewBox="0 0 32 12" aria-hidden="true">
          <path
            className="cv-push-stage-accent-stroke"
            d="M0 6h28M23 1l5 5-5 5"
            fill="none"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="cv-push-stage-mono">origin/{task.branch}</span>
        <span className="cv-push-stage-spacer" />
        <span className="cv-push-stage-remote-label">Uzak depo</span>
        <span className="cv-push-stage-remote">{REMOTE_URL}</span>
      </div>

      {task.status === 'fail' && (
        <div className="cv-push-stage-warning" role="alert">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="10" fill="currentColor" />
            <path d="M12 7v6" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="12" cy="16.5" r="1.3" fill="#ffffff" />
          </svg>
          <span>
            <b>Bu görevde testler başarısız oldu.</b> Push etmeden önce başarısız adımı ve test çıktısını
            gözden geçirin.
          </span>
        </div>
      )}

      {/* İnceleme durumu: çubuk ve adım listesi */}
      <div className="cv-push-stage-review">
        <div className={`cv-push-stage-review-head ${allReviewed ? 'cv-push-stage-review-done' : ''}`}>
          <span className="cv-push-stage-overline">İnceleme durumu</span>
          <span className="cv-push-stage-progress">
            <span className="cv-push-stage-progress-fill" style={{ width: `${reviewPercent}%` }} />
          </span>
          <span className="cv-push-stage-review-count">
            {reviewedCount}/{reviewTotal} commit incelendi
          </span>
        </div>

        <div className="cv-push-stage-review-list">
          {task.steps.map((step, index) => {
            const counts = countStepLines(step)
            const badge = getReviewBadge(step, visitedSteps[index])
            return (
              <div key={index} className="cv-push-stage-review-row">
                <span className="cv-push-stage-review-hash">{step.hash}</span>
                <span className="cv-push-stage-review-title">
                  {index + 1}. {step.title}
                </span>
                <span className="cv-completed-adds">+{counts.adds}</span>
                <span className="cv-completed-dels">−{counts.dels}</span>
                <span className={`cv-push-stage-badge cv-push-stage-badge-${badge.tone}`}>{badge.text}</span>
                {badge.tone === 'unseen' && (
                  <button className="cv-push-stage-review-button" type="button" onClick={() => onReviewStep(index)}>
                    İncele
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {push.status === 'idle' && (
        <div className="cv-push-stage-action">
          <button className="cv-push-stage-push-button" type="button" aria-haspopup="dialog" onClick={onOpenConfirm}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M12 16V4M6 10l6-6 6 6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path className="cv-push-stage-accent-stroke" d="M4 20h16" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            Pushla
          </button>
          <span className="cv-push-stage-action-note">
            Göndermeden önce kod değişikliklerini okuduğunuzu onaylamanız istenecek.
          </span>
        </div>
      )}

      {/* Push başladıysa: durum başlığı ve satır satır akan git çıktısı. */}
      {push.status !== 'idle' && (
        <div className={`cv-push-log cv-push-log-${push.status}`} role="status">
          <div className="cv-push-log-head">
            <span className="cv-push-log-icon">
              <PushLogIcon status={push.status} />
            </span>
            <span className="cv-push-log-heading">
              <span className="cv-push-log-title">{heading.title}</span>
              <span className="cv-push-log-sub">{heading.sub}</span>
            </span>
            {push.status === 'err' && (
              <button className="cv-push-log-retry" type="button" onClick={onOpenConfirm}>
                Tekrar dene
              </button>
            )}
          </div>
          <div className="cv-push-log-body">
            {push.lines.map((line, index) => (
              <div key={index} className={`cv-push-log-line cv-push-log-line-${line.tone}`}>
                {line.text}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/** Log kutusunun başlığındaki ikon: gönderilirken dönen halka, sonra tik ya da çarpı. */
function PushLogIcon({ status }: { status: PushStatus }) {
  if (status === 'running') {
    return (
      <svg className="cv-completed-spin" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="3" />
        <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    )
  }
  const path = status === 'ok' ? 'M5 12.5l4.5 4.5L19 7.5' : 'M6 6l12 12M18 6L6 18'
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
