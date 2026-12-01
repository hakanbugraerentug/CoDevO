import { useState } from 'react'
import Modal, { ModalCloseButton } from '../../components/Modal'
import type { CompletedTask } from './completedTasks'
import { countTaskLines } from './diffStats'
import './PushConfirmDialog.css'

type PushConfirmDialogProps = {
  task: CompletedTask
  /** Henüz açılmamış (incelenmemiş) commit'lerin adım sıraları; uyarıda listelenir. */
  unreviewedSteps: number[]
  /** Onay kutusu işaretliyken "Evet, pushla"ya basılınca çağrılır. */
  onConfirm: () => void
  /** "Vazgeç, önce inceleyeyim"e basılınca çağrılır. */
  onReviewFirst: () => void
  /** X'e, Esc'ye ya da arka plana basılınca çağrılır. */
  onClose: () => void
}

/**
 * Push'tan önce açılan onay penceresi. Kullanıcı değişiklikleri okuduğunu onaylamadan
 * (kutuyu işaretlemeden) push başlatılamaz; incelenmemiş commit'ler ayrıca uyarı olarak listelenir.
 * Pencere her açılışta yeniden çizildiği için onay kutusu hep boş başlar.
 * Değerler Bitmiş Görevler tasarımından (BitmisGorevler.dc.html).
 */
export default function PushConfirmDialog({
  task,
  unreviewedSteps,
  onConfirm,
  onReviewFirst,
  onClose,
}: PushConfirmDialogProps) {
  // "Tüm kod değişikliklerini okudum…" kutusu işaretli mi?
  const [acknowledged, setAcknowledged] = useState(false)
  const counts = countTaskLines(task)
  const commitCount = task.steps.filter((step) => step.files.length > 0).length

  return (
    <Modal labelledBy="cv-push-confirm-title" onClose={onClose} size="sm">
      <div className="cv-push-confirm-head">
        <span className="cv-push-confirm-icon" aria-hidden="true">
          {/* Uyarı üçgeni; rengini currentColor'dan alır. */}
          <svg width="24" height="24" viewBox="0 0 24 24">
            <path d="M12 3L2 20h20z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            <path d="M12 10v4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="12" cy="17" r="1.2" fill="currentColor" />
          </svg>
        </span>
        <div className="cv-push-confirm-heading">
          <h2 id="cv-push-confirm-title" className="cv-push-confirm-title">
            Değişiklikleri iyice anladınız mı?
          </h2>
          <p className="cv-push-confirm-text">
            Lütfen kod değişikliklerini okumadan pushlamayın. Push edilen commit’ler uzak depoda ekibin
            göreceği hale gelir ve buradan geri alınamaz.
          </p>
        </div>
        <ModalCloseButton onClick={onClose} />
      </div>

      {/* Ne gönderilecek? */}
      <div className="cv-push-confirm-summary">
        <span>
          <span className="cv-push-confirm-label">Dal</span> <b className="cv-push-confirm-mono">{task.branch}</b> →{' '}
          <b className="cv-push-confirm-mono">origin</b>
        </span>
        <span>
          <span className="cv-push-confirm-label">Gönderilecek</span> <b>{commitCount} commit</b> ·{' '}
          <span className="cv-completed-adds">+{counts.adds}</span>{' '}
          <span className="cv-completed-dels">−{counts.dels}</span>
        </span>
      </div>

      {unreviewedSteps.length > 0 && (
        <div className="cv-push-confirm-unreviewed">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="10" fill="currentColor" />
            <path d="M12 7v6" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="12" cy="16.5" r="1.3" fill="#ffffff" />
          </svg>
          <span>
            <b>{unreviewedSteps.length} commit’i henüz açmadınız:</b>{' '}
            {unreviewedSteps.map((index) => `${index + 1}. ${task.steps[index].title}`).join(' · ')}
          </span>
        </div>
      )}

      {/* Onay kutusu; işaretlenince kutu lacivert çerçeve alır. */}
      <label className={`cv-push-confirm-ack ${acknowledged ? 'cv-push-confirm-ack-checked' : ''}`}>
        <input
          className="cv-push-confirm-checkbox"
          type="checkbox"
          checked={acknowledged}
          onChange={(event) => setAcknowledged(event.target.checked)}
        />
        <span>
          Tüm kod değişikliklerini okudum, anladım ve <b>{task.branch}</b> dalının uzak depoya gönderilmesini
          onaylıyorum.
        </span>
      </label>

      <div className="cv-push-confirm-actions">
        <button className="cv-push-confirm-secondary" type="button" onClick={onReviewFirst}>
          Vazgeç, önce inceleyeyim
        </button>
        <button className="cv-push-confirm-primary" type="button" disabled={!acknowledged} onClick={onConfirm}>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 16V4M6 10l6-6 6 6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Evet, pushla
        </button>
      </div>
    </Modal>
  )
}
