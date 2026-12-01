import { useState } from 'react'
import AppHeader from '../../components/AppHeader'
import NightModeCard from './NightModeCard'
import './AssignPage.css'

type AssignPageProps = {
  /** Giriş yapan kullanıcının adı; üst bardaki avatarda gösterilir. */
  username: string
  /** Seçili projenin adı; üst bardaki konum satırında gösterilir. */
  projectName: string
  /** Üst bardaki proje adına tıklanınca çağrılır; proje anasayfasına dönülür. */
  onBackToProject: () => void
  /** "Çıkış yap" butonuna basılınca çağrılır. */
  onLogout: () => void
}

/**
 * Görevlendir sayfası: kullanıcı görevi yazar, CoDevO gece boyunca adım adım yürütür.
 * Değerler Görevlendir tasarımından (Gorevlendir.dc.html).
 */
export default function AssignPage({ username, projectName, onBackToProject, onLogout }: AssignPageProps) {
  // GEÇİCİ: Otonom gece modu sadece bu state'te; sayfadan çıkınca kaybolur, backend'e gitmez.
  // Tasarımdaki gibi açık başlar.
  const [nightMode, setNightMode] = useState(true)

  return (
    <div className="cv-assign-page">
      <AppHeader
        projectName={projectName}
        pageTitle="Görevlendir"
        onProjectClick={onBackToProject}
        username={username}
        onLogout={onLogout}
      />

      <main className="cv-assign-main">
        {/* Başlık satırı: ikon, başlık ve açıklama; sağda gece modu kartı. */}
        <div className="cv-assign-top">
          <span className="cv-assign-emblem" aria-hidden="true">
            {/* Nişangah (anasayfadaki Görevlendir ikonunun lacivert zemin için beyaz hâli) */}
            <svg width="32" height="32" viewBox="0 0 120 120">
              <circle className="cv-assign-emblem-main" cx="60" cy="60" r="27" fill="none" strokeWidth="8" />
              <circle className="cv-assign-emblem-soft" cx="60" cy="60" r="13" fill="none" strokeWidth="5" />
              <path className="cv-assign-emblem-main" d="M60 16V32M60 88V104M16 60H32M88 60H104" strokeWidth="7" />
              <circle className="cv-assign-emblem-accent" cx="60" cy="60" r="6" />
            </svg>
          </span>
          <div className="cv-assign-heading">
            <h1 className="cv-assign-title">Görevlendir</h1>
            <p className="cv-assign-subtitle">
              Görevi yazın; CoDevO gece boyunca codevo/&lt;zaman&gt; dalında adım adım yürütsün.
            </p>
          </div>
          <NightModeCard on={nightMode} onChange={setNightMode} />
        </div>
      </main>
    </div>
  )
}
