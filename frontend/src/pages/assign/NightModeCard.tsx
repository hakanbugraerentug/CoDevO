import ToggleSwitch from './ToggleSwitch'
import './NightModeCard.css'

type NightModeCardProps = {
  /** Otonom gece modu açık mı? */
  on: boolean
  /** Anahtara basılınca yeni değerle çağrılır. */
  onChange: (on: boolean) => void
}

/**
 * "Otonom gece modu" kartı. Açıkken lacivert zeminde, nabız atan yeşil noktayla görünür;
 * kapalıyken beyazdır. Değerler Görevlendir tasarımından (Gorevlendir.dc.html).
 */
export default function NightModeCard({ on, onChange }: NightModeCardProps) {
  return (
    <div className={on ? 'cv-night-mode cv-night-mode-on' : 'cv-night-mode'}>
      <span className="cv-night-mode-icon">
        {/* Ay ve yıldız; rengi kutunun "color"ından gelir. */}
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M17 3v3M15.5 4.5h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </span>

      <div className="cv-night-mode-text">
        {/* Sayfada tek bir gece modu kartı olduğu için sabit id yeterli. Anahtar adını buradan alır. */}
        <span id="cv-night-mode-label" className="cv-night-mode-title">
          Otonom gece modu
        </span>
        <span className="cv-night-mode-status">
          {on && <span className="cv-night-mode-live" aria-hidden="true" />}
          {on
            ? 'Açık · görev vermeseniz de her gece en uygun görevi seçip çalışırım'
            : 'Kapalı · sadece sizin verdiğiniz görevler çalışır'}
        </span>
      </div>

      <ToggleSwitch checked={on} onChange={onChange} labelledBy="cv-night-mode-label" size="lg" tone="accent" />
    </div>
  )
}
