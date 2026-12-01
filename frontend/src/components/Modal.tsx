import { useEffect, useRef, type MouseEvent, type ReactNode, type SyntheticEvent } from 'react'
import './Modal.css'

type ModalProps = {
  /** Pencerenin başlığının id'si; ekran okuyucu pencereyi bu adla tanıtır. */
  labelledBy: string
  /** Esc'ye ya da bulanık arka plana basılınca çağrılır. Pencereyi kapatmak (çizmemek) sayfanın işi. */
  onClose: () => void
  /**
   * sm: en fazla 520px, satırlar arası 16px. md: en fazla 760px, 16px. lg: en fazla 1080px, 20px.
   * Varsayılan md.
   */
  size?: 'sm' | 'md' | 'lg'
  children: ReactNode
}

/**
 * Ortak modal pencere. Değerler Görevlendir tasarımından (Gorevlendir.dc.html).
 *
 * Tarayıcının yerleşik <dialog> öğesini "modal" olarak açar (showModal). Bunun bize kazandırdıkları:
 *   - pencere her şeyin üstünde çizilir, arkadaki sayfa tıklanamaz ve Tab ile gezilemez,
 *   - açılınca odak pencerenin içindeki ilk butona geçer,
 *   - Esc'ye basınca tarayıcı "cancel" olayı gönderir.
 * Kendimiz yaptıklarımız: arka plana tıklayınca kapatma ve kapanınca odağı açan butona geri verme.
 *
 * Pencere çizildiği sürece açıktır; kapatmak için sayfa onu çizmeyi bırakır.
 */
export default function Modal({ labelledBy, onClose, size = 'md', children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  // Fareye arka planda basılıp basılmadığı. Pencerenin içinde basıp dışarıda bırakmak (ör. metin seçerken)
  // de arka plana "tıklama" sayılır; pencere o durumda kapanmasın diye basıldığı yer de kontrol edilir.
  const pressedOnBackdrop = useRef(false)
  // Pencereyi açan eleman (çoğunlukla bir buton); kapanınca odak ona döner.
  const openerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }
    // Geliştirme modunda React bu efekti iki kez çalıştırır. İkinci seferde pencere zaten açıktır:
    // yeniden açılmaz (hata verir) ve açan eleman yeniden okunmaz (odak artık pencerenin içindedir;
    // okunsaydı kapanınca odak, kaybolan bir butona verilmeye çalışılırdı).
    if (!dialog.open) {
      openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      dialog.showModal()
    }
    return () => {
      openerRef.current?.focus()
    }
  }, [])

  // Esc: tarayıcı pencereyi kendisi kapatmasın; kapatma kararı sayfada (onClose) kalsın.
  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault()
    onClose()
  }

  // <dialog> ekranı kaplayan saydam katmandır, kutu onun içindedir. Tıklamanın hedefi
  // <dialog>'un kendisiyse kutunun dışına, yani arka plana tıklanmıştır.
  function handleMouseDown(event: MouseEvent<HTMLDialogElement>) {
    pressedOnBackdrop.current = event.target === event.currentTarget
  }

  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    if (pressedOnBackdrop.current && event.target === event.currentTarget) {
      onClose()
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="cv-modal"
      aria-labelledby={labelledBy}
      onCancel={handleCancel}
      // Tarayıcı Esc'yi engellememize izin vermeyip pencereyi yine de kapatırsa "close" olayı gelir;
      // o zaman da sayfaya haber verilir ki ekran ile state ayrışmasın.
      onClose={onClose}
      onMouseDown={handleMouseDown}
      onClick={handleClick}
    >
      <div className={`cv-modal-box cv-modal-box-${size}`}>{children}</div>
    </dialog>
  )
}

type ModalCloseButtonProps = {
  onClick: () => void
}

/** Pencerenin başlık satırındaki "X" (kapat) butonu. */
export function ModalCloseButton({ onClick }: ModalCloseButtonProps) {
  return (
    <button className="cv-modal-close" type="button" aria-label="Kapat" onClick={onClick}>
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </button>
  )
}
