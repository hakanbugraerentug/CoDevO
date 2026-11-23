import { useState } from 'react'
import Emblem from '../../components/Emblem'
import ModuleCard from './ModuleCard'
import { MODULES, type ModuleId } from './modules'
import './ModuleMap.css'

/*
 * SVG çizim alanı 1600x900 (sahnenin 16/9 oranı).
 * Kartların yüzde konumları bu alana çevrilirken 16 ve 9 ile çarpılır (100% → 1600 / 900).
 */
const CENTER_X = 800
const CENTER_Y = 450

/** Arka plandaki kesikli halkaların yarıçapları. */
const RING_RADII = [200, 330, 460]

/**
 * Merkezden bir kartın merkezine (x, y) giden kübik Bezier eğrisi (tasarımdaki formül).
 *   1. kontrol noktası: merkez hizasında, yolun %55'i kadar ileride → eğri merkezden yatay çıkar.
 *   2. kontrol noktası: kart hizasında, kartın %25 gerisinde → eğri karta yataya yakın girer.
 */
function branchPath(x: number, y: number): string {
  const dx = x - CENTER_X
  return `M ${CENTER_X} ${CENTER_Y} C ${CENTER_X + dx * 0.55} ${CENTER_Y}, ${x - dx * 0.25} ${y}, ${x} ${y}`
}

/** Anasayfadaki modül haritası: ortada CoDevO amblemi, çevresinde dallarla bağlı modüller. */
export default function ModuleMap() {
  // Üzerine gelinen ya da odaklanılan kartın id'si; dalı turuncu vurgulanır. Yoksa null.
  const [activeId, setActiveId] = useState<ModuleId | null>(null)

  return (
    <div className="cv-map">
      {/*
        preserveAspectRatio="none" ile SVG sahnenin tamamını kaplar;
        sahne genişleyip daralsa da koordinatlar aynı kalır.
      */}
      <svg className="cv-map-lines" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
        {RING_RADII.map((radius) => (
          <circle
            key={radius}
            className="cv-map-ring"
            cx={CENTER_X}
            cy={CENTER_Y}
            r={radius}
            fill="none"
            strokeWidth="2"
            strokeDasharray="4 10"
          />
        ))}

        {MODULES.map((module, index) => {
          const x = module.x * 16
          const y = module.y * 9
          const isActive = module.id === activeId
          return (
            <g key={module.id}>
              {/*
                pathLength={1}: eğrinin uzunluğu ne olursa olsun 1 kabul edilir.
                Böylece çizilme animasyonu (ModuleMap.css) her dal için aynı değerlerle çalışır.
              */}
              <path
                className={isActive ? 'cv-map-branch cv-map-branch-active' : 'cv-map-branch'}
                d={branchPath(x, y)}
                pathLength={1}
                fill="none"
                strokeLinecap="round"
                style={{ animationDelay: `${(0.1 + index * 0.05).toFixed(2)}s` }}
              />
              {/* Dalın ucundaki nokta; kartın altında kalır. */}
              <circle
                className={isActive ? 'cv-map-branch-dot cv-map-branch-dot-active' : 'cv-map-branch-dot'}
                cx={x}
                cy={y}
                r="6"
              />
            </g>
          )
        })}
      </svg>

      <div className="cv-map-center">
        <Emblem mode="home" size={112} />
        <span className="cv-map-center-name">
          Co<span className="cv-map-center-accent">Dev</span>O
        </span>
      </div>

      {MODULES.map((module, index) => (
        <ModuleCard
          key={module.id}
          module={module}
          index={index}
          onActiveChange={(active) => setActiveId(active ? module.id : null)}
        />
      ))}
    </div>
  )
}
