import type { CSSProperties } from 'react'
import { Link } from 'react-router'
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

  // Üzerine gelme / odak olayları, kart link de olsa düz <a> da olsa aynı.
  // {...activeHandlers} bu dört fonksiyonu tek tek prop olarak verir.
  const activeHandlers = {
    onMouseEnter: () => onActiveChange(true),
    onMouseLeave: () => onActiveChange(false),
    onFocus: () => onActiveChange(true),
    onBlur: () => onActiveChange(false),
  }

  const content = (
    <>
      <span className="cv-module-card-icon">
        <ModuleIcon id={module.id} />
      </span>
      <span className="cv-module-card-text">
        <span className="cv-module-card-title">{module.title}</span>
        <span className="cv-module-card-subtitle">{module.subtitle}</span>
      </span>
    </>
  )

  // Sayfası olan modül (şimdilik Görevlendir ve Bitmiş Görevler) kendi adresine gider.
  // <Link> sayfayı yeniden yüklemeden adres değiştirir; ekranda yine bir <a> olarak çizilir.
  // to="assign" göreli bir yol: bulunulan /projects/<id> adresinin sonuna eklenir.
  if (module.path !== undefined) {
    return (
      <Link className="cv-module-card" to={module.path} style={style} {...activeHandlers}>
        {content}
      </Link>
    )
  }

  // Diğer modüllerin sayfası henüz yok; href="#" geçici.
  return (
    <a className="cv-module-card" href="#" style={style} {...activeHandlers}>
      {content}
    </a>
  )
}
