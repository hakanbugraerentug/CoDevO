import './WizardField.css'

type WizardFieldProps = {
  /** Giriş kutusunun id'si; etiket ve açıklama buna bağlanır. Sayfada tekil olmalı. */
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  /** url: mobilde adres klavyesi açılır. password: yazılanlar gizlenir. */
  type?: 'text' | 'url' | 'password'
  placeholder?: string
  /** Kutunun altında gösterilen küçük açıklama. */
  hint?: string
  /** true ise alan ekrana gelince odaklanır. */
  autoFocus?: boolean
  autoComplete?: string
}

/** Yeni proje anketindeki etiketli giriş alanı. Lacivert zemin için. */
export default function WizardField({
  id,
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  hint,
  autoFocus = false,
  autoComplete,
}: WizardFieldProps) {
  const hintId = `${id}-hint`

  return (
    <div className="cv-np-field">
      <label className="cv-np-field-label" htmlFor={id}>
        {label}
      </label>
      {/* aria-describedby: ekran okuyucu alana gelince altındaki açıklamayı da okur. */}
      <input
        id={id}
        className="cv-np-field-input"
        type={type}
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoComplete={autoComplete}
        aria-describedby={hint ? hintId : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && (
        <span id={hintId} className="cv-np-field-hint">
          {hint}
        </span>
      )}
    </div>
  )
}
