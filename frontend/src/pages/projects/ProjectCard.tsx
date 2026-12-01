import type { CSSProperties } from 'react'
import type { Project } from './projects'
import './ProjectCard.css'

type ProjectCardProps = {
  project: Project
  /** Kartın listedeki sırası; kartlar bu sırayla, birbiri ardına belirir. */
  index: number
  /** "Projeye gir" butonuna basılınca çağrılır. */
  onOpen: () => void
}

/** Proje seçimi sayfasında bir projenin kartı: lacivert başlık ve alt satır. */
export default function ProjectCard({ project, index, onOpen }: ProjectCardProps) {
  // Her kart bir öncekinden 0.05 sn sonra belirir (tasarımdaki gecikme).
  const style: CSSProperties = { animationDelay: `${(index * 0.05).toFixed(2)}s` }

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
