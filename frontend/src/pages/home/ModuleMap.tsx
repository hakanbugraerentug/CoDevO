import Emblem from '../../components/Emblem'
import ModuleCard from './ModuleCard'
import { MODULES } from './modules'
import './ModuleMap.css'

/** Arka plandaki kesikli halkaların yarıçapları (1600x900'lük çizim alanında). */
const RING_RADII = [200, 330, 460]

/**
 * Anasayfadaki modül haritası: ortada CoDevO amblemi, çevresinde modüller.
 * Şimdilik sahne, halkalar, merkez ve kartlar var; dallar sonraki adımda eklenecek.
 */
export default function ModuleMap() {
  return (
    <div className="cv-map">
      {/*
        Çizim alanı 1600x900 (sahnenin 16/9 oranı). preserveAspectRatio="none" ile
        SVG sahnenin tamamını kaplar; sahne genişleyip daralsa da koordinatlar aynı kalır.
      */}
      <svg className="cv-map-lines" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
        {RING_RADII.map((radius) => (
          <circle
            key={radius}
            className="cv-map-ring"
            cx="800"
            cy="450"
            r={radius}
            fill="none"
            strokeWidth="2"
            strokeDasharray="4 10"
          />
        ))}
      </svg>

      <div className="cv-map-center">
        <Emblem mode="home" size={112} />
        <span className="cv-map-center-name">
          Co<span className="cv-map-center-accent">Dev</span>O
        </span>
      </div>

      {MODULES.map((module, index) => (
        <ModuleCard key={module.id} module={module} index={index} />
      ))}
    </div>
  )
}
