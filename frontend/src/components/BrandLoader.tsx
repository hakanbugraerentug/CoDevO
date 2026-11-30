import Emblem from './Emblem'
import './BrandLoader.css'

type BrandLoaderProps = {
  /** Amblemin altındaki büyük yazı. Örn. "Hoş geldiniz, ad.soyad" */
  title: string
  /** Yükleme çubuğunun altındaki küçük, büyük harfli yazı. Örn. "Projeler hazırlanıyor" */
  caption: string
}

/**
 * Lacivert zemin için yükleme içeriği: dönen amblem, başlık, yükleme çubuğu ve alt yazı.
 * Kendi zemini yok; lacivert bir katmanın içine konur
 * (giriş sonrası geçiş ekranı, yeni proje oluşturulurken bekleme ekranı).
 */
export default function BrandLoader({ title, caption }: BrandLoaderProps) {
  return (
    <div className="cv-loader">
      <Emblem mode="active" size={140} />

      {/* role="status": ekran okuyucu başlığı okur. */}
      <div className="cv-loader-title" role="status">
        {title}
      </div>

      <div className="cv-loader-progress">
        <div className="cv-loader-progress-bar" />
      </div>

      <div className="cv-loader-caption">{caption}</div>
    </div>
  )
}
