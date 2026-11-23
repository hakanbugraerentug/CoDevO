import type { CSSProperties } from 'react'
import ModuleIcon from './ModuleIcon'
import type { HomeModule } from './modules'
import './ModuleCard.css'

type ModuleCardProps = {
  module: HomeModule
  /** Kartın listedeki sırası; kartlar bu sırayla, birbiri ardına belirir. */
  index: number
  /**
   * Fare kartın üzerine gelince ya da kart klavyeyle odaklanınca true,
   * fare ayrılınca ya da odak gidince false ile çağrılır. Harita bununla kartın dalını vurgular.
   */
  onActiveChange: (active: boolean) => void
}

/** Modül haritasında bir modülün kartı: ikon, başlık ve alt başlık. */
export default function ModuleCard({ module, index, onActiveChange }: ModuleCardProps) {
  // Konum veriden, gecikme sıradan geliyor; bu yüzden sınıf yerine inline style.
  // İlk kart 0.45 sn sonra, her sonraki kart 0.05 sn daha geç belirir.
  const style: CSSProperties = {
    left: `${module.x}%`,
    top: `${module.y}%`,
    animationDelay: `${(0.45 + index * 0.05).toFixed(2)}s`,
  }

  return (
    // Modül sayfaları henüz yok; href="#" geçici, router gelince gerçek adrese bağlanacak.
    <a
      className="cv-module-card"
      href="#"
      style={style}
      onMouseEnter={() => onActiveChange(true)}
      onMouseLeave={() => onActiveChange(false)}
      onFocus={() => onActiveChange(true)}
      onBlur={() => onActiveChange(false)}
    >
      <span className="cv-module-card-icon">
        <ModuleIcon id={module.id} />
      </span>
      <span className="cv-module-card-text">
        <span className="cv-module-card-title">{module.title}</span>
        <span className="cv-module-card-subtitle">{module.subtitle}</span>
      </span>
    </a>
  )
}
