import './Emblem.css'

type EmblemProps = {
  /**
   * idle:   marka panelindeki sakin hâl (yavaş dönen yörünge ve tarama).
   * active: giriş sonrası geçiş ekranındaki hâl (hızlı dönüş, nabız, dalga).
   */
  mode: 'idle' | 'active'
  /** Piksel boyutu. Marka panelinde 180, geçiş ekranında 140. */
  size: number
}

/**
 * Büyük CoDevO amblemi. Lacivert zemin üzerinde kullanılmak için çizildi.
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
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="CoDevO amblemi">
      <defs>
        <linearGradient id={sweepId} x1="0" y1="0" x2="1" y2="0">
          <stop className="cv-emblem-sweep-stop" offset="0" stopOpacity="0" />
          <stop className="cv-emblem-sweep-stop" offset="1" stopOpacity={isActive ? 0.45 : 0.3} />
        </linearGradient>
      </defs>

      {/* Kesikli yörünge: her iki modda da yavaşça döner. */}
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

      {/* Radar taraması: idle modda yavaş, active modda hızlı döner. */}
      <g className={isActive ? 'cv-emblem-spin' : 'cv-emblem-sweep-idle'}>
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

      {/* Sağdaki halkadan dışarı yayılan dalga: sadece active modda. */}
      {isActive && (
        <g className="cv-emblem-ping">
          <circle className="cv-emblem-accent-stroke" cx="102" cy="60" r="8" fill="none" strokeWidth="1.5" />
        </g>
      )}

      {/* Sağdaki halka. */}
      <circle className="cv-emblem-accent-stroke" cx="102" cy="60" r="8" fill="none" strokeWidth="3" />
    </svg>
  )
}
