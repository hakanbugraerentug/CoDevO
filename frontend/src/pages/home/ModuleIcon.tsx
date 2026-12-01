import type { ReactNode } from 'react'
import type { ModuleId } from './modules'
import './ModuleIcon.css'

/*
 * Her modülün ikon şekilleri. Çizimler 120x120'lik koordinat sisteminde,
 * çizgi kalınlıkları anasayfa tasarımındaki 30px'lik ikonlardan (Anasayfa.dc.html).
 *
 * Renkler sınıflardan gelir (ModuleIcon.css):
 *   cv-mi-main          → lacivert çizgi
 *   cv-mi-soft          → açık lacivert çizgi
 *   cv-mi-accent        → turuncu dolgu
 *   cv-mi-accent-stroke → turuncu çizgi
 *
 * Record<ModuleId, ...> tipi sayesinde bir modülün ikonu unutulursa TypeScript hata verir.
 */
const ICON_SHAPES: Record<ModuleId, ReactNode> = {
  // Nişangah
  gorevlendir: (
    <>
      <circle className="cv-mi-main" cx="60" cy="60" r="27" strokeWidth="8" />
      <circle className="cv-mi-soft" cx="60" cy="60" r="13" strokeWidth="5" />
      <path className="cv-mi-main" d="M60 18V32M60 88V102M18 60H32M88 60H102" strokeWidth="7" />
      <circle className="cv-mi-accent" cx="60" cy="60" r="6" />
    </>
  ),

  // Daire içinde onay işareti
  'bitmis-gorevler': (
    <>
      <circle className="cv-mi-soft" cx="60" cy="60" r="36" strokeWidth="6" />
      <path className="cv-mi-main" d="M42 61 L55 74 L80 47" strokeWidth="10" strokeLinecap="square" />
      <circle className="cv-mi-accent" cx="90" cy="30" r="8" />
    </>
  ),

  // Üst üste iki belge
  dokumanlar: (
    <>
      <path className="cv-mi-soft" d="M48 22 H86 V84" strokeWidth="6" />
      <path className="cv-mi-main" d="M32 34 H64 L76 46 V98 H32 Z" strokeWidth="8" />
      <path className="cv-mi-soft" d="M42 58H66M42 70H66M42 82H54" strokeWidth="6" />
      <circle className="cv-mi-accent" cx="66" cy="84" r="6" />
    </>
  ),

  // Ağaç şeması: bir üst, iki alt kutu
  mimari: (
    <>
      <rect className="cv-mi-main" x="44" y="20" width="32" height="22" strokeWidth="8" />
      <rect className="cv-mi-main" x="20" y="78" width="32" height="22" strokeWidth="8" />
      <rect className="cv-mi-main" x="68" y="78" width="32" height="22" strokeWidth="8" />
      <path className="cv-mi-soft" d="M60 42V60M36 60H84M36 60V78M84 60V78" strokeWidth="6" />
      <circle className="cv-mi-accent" cx="60" cy="60" r="7" />
    </>
  ),

  // Pergel
  dizayn: (
    <>
      <path className="cv-mi-soft" d="M40 74 A30 30 0 0 0 80 74" strokeWidth="6" />
      <path className="cv-mi-main" d="M60 34 L40 94 M60 34 L80 94" strokeWidth="9" strokeLinecap="square" />
      <path className="cv-mi-main" d="M60 16V28" strokeWidth="6" />
      <circle className="cv-mi-accent" cx="60" cy="34" r="8" />
    </>
  ),

  // Deney şişesi
  testler: (
    <>
      <path className="cv-mi-main" d="M42 26H78" strokeWidth="7" strokeLinecap="square" />
      <path className="cv-mi-main" d="M51 28V54L34 90H86L69 54V28" strokeWidth="8" />
      <path className="cv-mi-soft" d="M42 74H78" strokeWidth="6" />
      <circle className="cv-mi-accent" cx="60" cy="82" r="5" />
    </>
  ),

  // Yukarı ok
  'canliya-alma': (
    <>
      <path className="cv-mi-main" d="M60 86V42" strokeWidth="10" strokeLinecap="square" />
      <path className="cv-mi-main" d="M38 60L60 38L82 60" strokeWidth="10" strokeLinecap="square" />
      <path className="cv-mi-soft" d="M32 98H88" strokeWidth="6" />
      <circle className="cv-mi-accent-stroke" cx="60" cy="20" r="8" strokeWidth="5" />
    </>
  ),

  // Kalkan ve kilit deliği
  guvenlik: (
    <>
      <path
        className="cv-mi-main"
        d="M60 22L88 34V58C88 78 76 90 60 98C44 90 32 78 32 58V34Z"
        strokeWidth="8"
      />
      <path className="cv-mi-soft" d="M60 36L76 43V58C76 70 69 78 60 83" strokeWidth="5" />
      <circle className="cv-mi-accent" cx="60" cy="54" r="8" />
      <path className="cv-mi-accent-stroke" d="M60 58V72" strokeWidth="6" />
    </>
  ),

  // Çizgi grafik
  analiz: (
    <>
      <path className="cv-mi-soft" d="M28 26V92H94" strokeWidth="6" strokeLinecap="square" />
      <path className="cv-mi-main" d="M38 80L54 60L68 70L84 44" strokeWidth="9" strokeLinecap="square" />
      <circle className="cv-mi-accent-stroke" cx="86" cy="40" r="9" strokeWidth="5" />
    </>
  ),
}

type ModuleIconProps = {
  id: ModuleId
  /** İkonun piksel boyutu. Anasayfa kartında ve ankette 30, proje kartında 22. */
  size?: number
}

/** Modül ikonu. Sadece görsel; ekran okuyucu atlar. */
export default function ModuleIcon({ id, size = 30 }: ModuleIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      {ICON_SHAPES[id]}
    </svg>
  )
}
