import { useState } from 'react'
import Modal, { ModalCloseButton } from '../../components/Modal'
import { CALMEST_SLOT, LOAD_LEVEL_LABELS, NIGHT_HOURS, NIGHT_LOAD, QUEUED_TASK_COUNT, getLoadLevel } from './nightLoad'
import './NightLoadDialog.css'

/** Grafikte %100 doluluğun piksel yüksekliği (tasarımdaki değer). Sütun yüksekliği = doluluk × 1.6. */
const CHART_HEIGHT = 160

type NightLoadDialogProps = {
  /** Pencere açılırken seçili olan başlangıç saatinin sırası (NIGHT_HOURS içinde). */
  initialSlot: number
  /** Yeni görevin seçilen saate ekleyeceği doluluk puanı (getTaskLoadPoints). */
  taskLoadPoints: number
  /** "… saatini kullan"a basılınca, seçilen saatin sırasıyla çağrılır. */
  onConfirm: (slot: number) => void
  /** Vazgeç, X, Esc ya da arka plana tıklayınca çağrılır; seçim uygulanmaz. */
  onClose: () => void
}

/**
 * "Bu gecenin yoğunluğu" penceresi: her saatin doluluğunu sütun grafiğiyle gösterir,
 * bir sütuna tıklayarak başlangıç saati seçilir.
 *
 * Tasarımdan farkı: tasarımda sütuna tıklamak saati hemen değiştiriyor, "Vazgeç" geri almıyordu.
 * Burada seçim pencerenin içinde taslak olarak tutulur; ancak "… saatini kullan"a basınca uygulanır.
 * Değerler Görevlendir tasarımından (Gorevlendir.dc.html).
 */
export default function NightLoadDialog({ initialSlot, taskLoadPoints, onConfirm, onClose }: NightLoadDialogProps) {
  // Pencerede seçili saat (taslak). Pencere kapanınca kaybolur.
  const [selectedSlot, setSelectedSlot] = useState(initialSlot)
  const selectedTime = NIGHT_HOURS[selectedSlot]

  return (
    <Modal labelledBy="cv-night-load-heading" onClose={onClose}>
      <div className="cv-night-load-head">
        {/* Ay */}
        <svg className="cv-night-load-head-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
        <div className="cv-night-load-heading">
          <h2 id="cv-night-load-heading" className="cv-night-load-title">
            Bu gecenin yoğunluğu
          </h2>
          <span className="cv-night-load-subtitle">20:00 – 05:00 · ajan kapasitesi kullanımı</span>
        </div>
        <span className="cv-night-load-queue">{QUEUED_TASK_COUNT} görev kuyrukta</span>
        <ModalCloseButton onClick={onClose} />
      </div>

      <div className="cv-night-load-chart">
        {/* Dikey eksen yazıları; sadece görsel (her sütunun kendi etiketi zaten yüzdesini söylüyor). */}
        <div className="cv-night-load-axis" aria-hidden="true">
          <span>%100</span>
          <span>%50</span>
          <span>%0</span>
        </div>

        <div className="cv-night-load-bars" role="group" aria-label="Başlangıç saati seçimi">
          {NIGHT_LOAD.map((load, slot) => {
            const hour = NIGHT_HOURS[slot]
            const level = getLoadLevel(load)
            const selected = slot === selectedSlot
            // Seçili saatin sütununa yeni görevin ekleyeceği doluluk eklenir; toplam %100'ü geçmez.
            const added = selected ? Math.min(taskLoadPoints, 100 - load) : 0
            const label = `${hour} · %${load} dolu · ${LOAD_LEVEL_LABELS[level]}${selected ? ' · seçili başlangıç' : ''}`

            return (
              <button
                key={hour}
                className={selected ? 'cv-night-load-bar cv-night-load-bar-selected' : 'cv-night-load-bar'}
                type="button"
                aria-pressed={selected}
                aria-label={label}
                title={label}
                onClick={() => setSelectedSlot(slot)}
              >
                {/* Sütun alttan yukarı doğru büyür: önce yüzde yazısı, varsa çizgili ek, en altta doluluk. */}
                <span className="cv-night-load-bar-stack">
                  <span className="cv-night-load-bar-percent">%{load + added}</span>
                  {added > 0 && (
                    <span
                      className="cv-night-load-bar-added"
                      style={{ height: `${Math.round((added * CHART_HEIGHT) / 100)}px` }}
                    />
                  )}
                  <span
                    className={`cv-night-load-bar-fill cv-night-load-bar-fill-${level}${added > 0 ? ' cv-night-load-bar-fill-under' : ''}`}
                    style={{ height: `${Math.round((load * CHART_HEIGHT) / 100)}px` }}
                  />
                </span>
                {/* "01:00" → "01" */}
                <span className="cv-night-load-bar-hour">{hour.slice(0, 2)}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Renk açıklaması */}
      <div className="cv-night-load-legend">
        <span className="cv-night-load-legend-item">
          <span className="cv-night-load-swatch cv-night-load-bar-fill-calm" />
          {LOAD_LEVEL_LABELS.calm}
        </span>
        <span className="cv-night-load-legend-item">
          <span className="cv-night-load-swatch cv-night-load-bar-fill-medium" />
          {LOAD_LEVEL_LABELS.medium}
        </span>
        <span className="cv-night-load-legend-item">
          <span className="cv-night-load-swatch cv-night-load-bar-fill-busy" />
          {LOAD_LEVEL_LABELS.busy}
        </span>
        <span className="cv-night-load-legend-item">
          <span className="cv-night-load-swatch cv-night-load-swatch-task" />
          Bu görev
        </span>
      </div>

      <div className="cv-night-load-info">
        {/* Saat */}
        <svg className="cv-night-load-info-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M12 7v5l3 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span>
          Başlangıç <strong>{selectedTime}</strong> · en sakin saat {NIGHT_HOURS[CALMEST_SLOT]}. Saati değiştirmek için bir
          sütuna tıklayın.
        </span>
      </div>

      <div className="cv-night-load-actions">
        <button className="cv-night-load-cancel" type="button" onClick={onClose}>
          Vazgeç
        </button>
        <button className="cv-night-load-confirm" type="button" onClick={() => onConfirm(selectedSlot)}>
          {selectedTime} saatini kullan
        </button>
      </div>
    </Modal>
  )
}
