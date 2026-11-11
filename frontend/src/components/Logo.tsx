import './Logo.css'

type LogoProps = {
  /** Amblemin piksel boyutu. Giriş ekranında 28, topbar'da 32. */
  size?: number
}

/**
 * Küçük CoDevO logosu: amblem + "CoDevO" yazısı.
 *
 * Yayın ve yazının rengi üst elemandan gelir (currentColor):
 * lacivert panelde beyaz, beyaz topbar'da lacivert görünür.
 * Turuncu parçalar her zaman --brand-accent'tir.
 */
export default function Logo({ size = 28 }: LogoProps) {
  return (
    <div className="cv-logo">
      <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
        <path
          className="cv-logo-arc"
          d="M 90.64 34.29 A 40 40 0 1 0 90.64 85.71"
          fill="none"
          strokeWidth="12"
          strokeLinecap="square"
        />
        <circle className="cv-logo-dot" cx="60" cy="60" r="9" />
        <circle className="cv-logo-ring" cx="102" cy="60" r="10" fill="none" strokeWidth="6" />
      </svg>
      <span className="cv-logo-text">
        Co<span className="cv-logo-text-accent">Dev</span>O
      </span>
    </div>
  )
}
