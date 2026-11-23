import './Emblem.css'

/**
 * idle:   marka panelindeki sakin hâl (yavaş dönen yörünge ve tarama). Lacivert zemin.
 * active: giriş sonrası geçiş ekranındaki hâl (hızlı dönüş, nabız, dalga). Lacivert zemin.
 * home:   anasayfanın ortasındaki hâl (yavaş yörünge, orta hızda tarama, dalga). Beyaz zemin.
 */
type EmblemMode = 'idle' | 'active' | 'home'

type EmblemProps = {
  mode: EmblemMode
  /** Piksel boyutu. Marka panelinde 180, geçiş ekranında 140, anasayfada 112. */
  size: number
}

/** Radar taramasının sınıfı; dönüş hızı moda göre değişir (süreler Emblem.css'te). */
const SWEEP_CLASS: Record<EmblemMode, string> = {
  idle: 'cv-emblem-sweep-idle', // 5 sn
  active: 'cv-emblem-spin', // 2.4 sn
  home: 'cv-emblem-sweep-home', // 4 sn
}

/**
 * Büyük CoDevO amblemi. idle ve active modlar lacivert, home modu beyaz zemin için.
 *
 * Çizim 120x120'lik bir koordinat sisteminde, merkez (60, 60).
 * Dış yayın rengi üst elemandan gelir (currentColor), diğer renkler Emblem.css'te.
 */
export default function Emblem({ mode, size }: EmblemProps) {
  const isActive = mode === 'active'

  // Gradyanın id'si sayfada tekil olmalı. Sayfada her moddan en fazla
  // bir amblem bulunduğu için id'yi mod adından üretiyoruz.
  const sweepId = `cv-emblem-sweep-${mode}`

  return (
    <svg
      className={mode === 'home' ? 'cv-emblem-home' : undefined}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label="CoDevO amblemi"
    >
      <defs>
        <linearGradient id={sweepId} x1="0" y1="0" x2="1" y2="0">
          <stop className="cv-emblem-sweep-stop" offset="0" stopOpacity="0" />
          <stop className="cv-emblem-sweep-stop" offset="1" stopOpacity={isActive ? 0.45 : 0.3} />
        </linearGradient>
      </defs>

      {/* Kesikli yörünge: her modda yavaşça döner. */}
      <g className="cv-emblem-spin-slow">
        <circle
          className="cv-emblem-orbit"
          cx="60"
          cy="60"
          r="52"
          fill="none"
          strokeWidth="1"
          strokeDasharray="2 5"
        />
      </g>

      {/* Radar taraması: hızı moda göre değişir (SWEEP_CLASS). */}
      <g className={SWEEP_CLASS[mode]}>
        <path d="M 60 60 L 60 14 A 46 46 0 0 1 99.84 37 Z" fill={`url(#${sweepId})`} />
      </g>

      {/* Dış yay ("C" harfi). */}
      <path
        className="cv-emblem-outer"
        d="M 90.64 34.29 A 40 40 0 1 0 90.64 85.71"
        fill="none"
        strokeWidth="9"
        strokeLinecap="square"
      />

      {/* İç yay: sadece active modda ters yönde döner. */}
      <g className={isActive ? 'cv-emblem-spin-rev' : undefined}>
        <path
          className="cv-emblem-inner"
          d="M 79.92 43.29 A 26 26 0 1 0 79.92 76.71"
          fill="none"
          strokeWidth="4"
          strokeLinecap="square"
        />
      </g>

      {/* Merkezden sağdaki halkaya uzanan çizgi. */}
      <line className="cv-emblem-accent-stroke" x1="60" y1="60" x2="96" y2="60" strokeWidth="2" />

      {/* Merkez nokta: active modda nabız gibi büyüyüp küçülür. */}
      <g className={isActive ? 'cv-emblem-pulse' : undefined}>
        <circle className="cv-emblem-accent-fill" cx="60" cy="60" r="5" />
      </g>

      {/* Sağdaki halkadan dışarı yayılan dalga: active ve home modda. */}
      {mode !== 'idle' && (
        <g className="cv-emblem-ping">
          <circle className="cv-emblem-accent-stroke" cx="102" cy="60" r="8" fill="none" strokeWidth="1.5" />
        </g>
      )}

      {/* Sağdaki halka. */}
      <circle className="cv-emblem-accent-stroke" cx="102" cy="60" r="8" fill="none" strokeWidth="3" />
    </svg>
  )
}
