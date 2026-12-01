import './Toast.css'

type ToastProps = {
  /** Gösterilecek kısa mesaj. */
  message: string
}

/**
 * Sağ altta beliren kısa bildirim (toast). Ne zaman kaybolacağına onu gösteren sayfa karar verir.
 * role="status": ekran okuyucu mesajı, o an okuduğu şeyi kesmeden okur.
 * Değerler Görevlendir tasarımından (Gorevlendir.dc.html).
 */
export default function Toast({ message }: ToastProps) {
  return (
    <div className="cv-toast" role="status">
      {/* Yeşil daire içinde onay işareti */}
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <circle className="cv-toast-check-circle" cx="12" cy="12" r="10" />
        <path
          className="cv-toast-check-mark"
          d="M7.5 12.3l3 3 6-6.3"
          fill="none"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {message}
    </div>
  )
}
