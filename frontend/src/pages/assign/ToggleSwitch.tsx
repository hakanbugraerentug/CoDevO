import './ToggleSwitch.css'

type ToggleSwitchProps = {
  /** Anahtar açık mı? */
  checked: boolean
  /** Anahtara basılınca yeni değerle (checked'in tersi) çağrılır. */
  onChange: (checked: boolean) => void
  /** Anahtarın ne işe yaradığını yazan etiketin id'si; ekran okuyucu anahtarı bu adla okur. */
  labelledBy: string
  /** md: 44x24 (görev editöründeki satır), lg: 48x28 (gece modu kartı). Varsayılan md. */
  size?: 'md' | 'lg'
  /** Açıkken rayın rengi. brand: lacivert, accent: turuncu. Varsayılan brand. */
  tone?: 'brand' | 'accent'
}

/**
 * Aç/kapa anahtarı (switch). Değerler Görevlendir tasarımından (Gorevlendir.dc.html).
 *
 * Bir <button> olduğu için Tab ile odaklanır, Enter ve Space ile çalışır.
 * role="switch" + aria-checked → ekran okuyucu "anahtar, açık/kapalı" diye okur.
 * Görünüm de aria-checked'ten gelir (ToggleSwitch.css), ayrıca bir "açık" sınıfı yok.
 */
export default function ToggleSwitch({ checked, onChange, labelledBy, size = 'md', tone = 'brand' }: ToggleSwitchProps) {
  return (
    <button
      className={`cv-toggle-switch cv-toggle-switch-${size} cv-toggle-switch-${tone}`}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      onClick={() => onChange(!checked)}
    >
      <span className="cv-toggle-switch-knob" />
    </button>
  )
}
