import type { CSSProperties } from 'react'
import ModuleIcon from '../home/ModuleIcon'
import { MODULES } from '../home/modules'
import IntegrationIcon from './IntegrationIcon'
import type { IntegrationStatus, Project } from './projects'
import './ProjectCard.css'

/** Entegrasyonlar, kartta bu sırayla gösterilir (tasarımdaki sıra). */
const INTEGRATIONS = [
  { id: 'codebeamer', name: 'CodeBeamer' },
  { id: 'tfs', name: 'TFS' },
] as const

/** Durumların ekran okuyucuda ve ipucunda okunan karşılıkları. */
const STATUS_LABELS: Record<IntegrationStatus, string> = {
  ok: 'bağlı',
  off: 'bağlı değil',
  err: 'bağlantı hatası',
}

type ProjectCardProps = {
  project: Project
  /** Kartın listedeki sırası; kartlar bu sırayla, birbiri ardına belirir. */
  index: number
  /** "Projeye gir" butonuna basılınca çağrılır. */
  onOpen: () => void
}

/** Proje seçimi sayfasında bir projenin kartı: lacivert başlık, modüller, entegrasyonlar ve alt satır. */
export default function ProjectCard({ project, index, onOpen }: ProjectCardProps) {
  // Her kart bir öncekinden 0.05 sn sonra belirir (tasarımdaki gecikme).
  const style: CSSProperties = { animationDelay: `${(index * 0.05).toFixed(2)}s` }
  const activeCount = MODULES.filter((module) => project.modules[module.id].enabled).length

  return (
    <article className="cv-project-card" style={style}>
      <div className="cv-project-card-head">
        {/* Baş harfler sadece görsel; ekran okuyucu hemen yanındaki adı okur. */}
        <span className="cv-project-card-initials" aria-hidden="true">
          {project.initials}
        </span>
        <div className="cv-project-card-title">
          <h2 className="cv-project-card-name">{project.name}</h2>
          <div className="cv-project-card-repo">
            {/* Git dalı ikonu */}
            <svg className="cv-project-card-repo-icon" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="6" cy="5" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <circle cx="6" cy="19" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <circle cx="18" cy="8" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M6 7.5v9M18 10.5c0 4-6 3-11 6" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
            <span className="cv-project-card-repo-name">{project.repo}</span>
          </div>
        </div>
      </div>

      {/* ---- Modüller: açık olanlar beyaz kutuda, kapalı olanlar kesik çizgili ve gri ---- */}
      <div className="cv-project-card-section">
        <div className="cv-project-card-section-head">
          <span className="cv-project-card-overline">Modüller</span>
          <span className="cv-project-card-module-count">
            {activeCount}/{MODULES.length}
          </span>
        </div>
        <div className="cv-project-card-modules">
          {MODULES.map((module) => {
            const enabled = project.modules[module.id].enabled
            const label = `${module.title} · ${enabled ? 'etkin' : 'kapalı'}`
            return (
              <div
                key={module.id}
                className={enabled ? 'cv-project-module' : 'cv-project-module cv-project-module-off'}
                title={label}
              >
                <ModuleIcon id={module.id} size={22} />
                <span className="cv-sr-only">{label}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* ---- Entegrasyonlar: ikonun köşesindeki rozet bağlantı durumunu gösterir ---- */}
      <div className="cv-project-card-section">
        <span className="cv-project-card-overline">Entegrasyonlar</span>
        <div className="cv-project-card-integrations">
          {INTEGRATIONS.map((integration) => {
            const status = project.integrations[integration.id]
            const label = `${integration.name}: ${STATUS_LABELS[status]}`
            return (
              <div
                key={integration.id}
                className={`cv-project-integration cv-project-integration-${status}`}
                title={label}
              >
                <span className="cv-project-integration-tile">
                  <IntegrationIcon id={integration.id} />
                  {/* Durum rozeti: bağlı → ✓, bağlı değil → –, hata → ! */}
                  <svg className="cv-project-integration-badge" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                    <circle className="cv-project-integration-badge-circle" cx="8" cy="8" r="7" strokeWidth="2" />
                    {status === 'ok' && (
                      <path
                        d="M4.8 8.2L7 10.3L11.2 5.8"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {status === 'off' && (
                      <path d="M5.2 8H10.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    )}
                    {status === 'err' && (
                      <>
                        <path d="M8 4.6V8.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        <circle cx="8" cy="11" r="1" fill="currentColor" />
                      </>
                    )}
                  </svg>
                </span>
                {/* Görünen ad ekran okuyucudan gizli; o, durumu da içeren sr-only metni okur. */}
                <span className="cv-project-integration-name" aria-hidden="true">
                  {integration.name}
                </span>
                <span className="cv-sr-only">{label}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="cv-project-card-foot">
        <span className="cv-project-card-updated">
          <svg className="cv-project-card-updated-icon" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M12 7v5l3 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          {project.lastUpdated}
        </span>
        {/* Her kartta aynı yazı olduğu için ekran okuyucuya hangi proje olduğu da söylenir. */}
        <button
          className="cv-project-card-open"
          type="button"
          aria-label={`${project.name} projesine gir`}
          onClick={onOpen}
        >
          Projeye gir
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M5 12h14M13 6l6 6-6 6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </article>
  )
}
