import { useRef, useState, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import AppHeader from '../../components/AppHeader'
import NewProjectWizard from '../new-project/NewProjectWizard'
import { PROJECTS, getNotificationCount, type ProjectRef } from './projects'
import './ProjectSelectPage.css'

/** Listede hangi projeler gösterilsin: hepsi ya da sadece bildirimi olanlar. */
type Filter = 'all' | 'notif'

type ProjectSelectPageProps = {
  /** Giriş yapan kullanıcının adı; üst bardaki avatarda gösterilir. */
  username: string
  /** "Çıkış yap" butonuna basılınca çağrılır. */
  onLogout: () => void
  /**
   * Bir proje seçilince o projeyle çağrılır: yeni proje anketi bitince oluşan proje,
   * ileride de kartlardaki "Projeye gir" butonu.
   */
  onSelectProject: (project: ProjectRef) => void
}

/**
 * Girişten sonra açılan proje seçimi sayfası:
 * üstte bar, altında başlık, arama, "Yeni proje" butonu ve proje listesi.
 * "Yeni proje"ye basınca yeni proje anketi (NewProjectWizard) sayfanın üstünde açılır.
 */
export default function ProjectSelectPage({ username, onLogout, onSelectProject }: ProjectSelectPageProps) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  // "Yeni proje" butonunun ekrandaki orta noktası. null değilse anket açıktır.
  const [newProjectOrigin, setNewProjectOrigin] = useState<{ x: number; y: number } | null>(null)
  const newProjectButtonRef = useRef<HTMLButtonElement>(null)

  // Anketin lacivert dairesi butonun ortasından büyüsün diye butonun konumu ölçülür.
  function openNewProject(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    setNewProjectOrigin({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
  }

  function closeNewProject() {
    // Anket kapanınca odak, onu açan butona döner. Ama buton, sayfa "inert"ten çıkana kadar odak alamaz.
    // flushSync, state değişikliğini beklemeden hemen ekrana uygular; böylece sonraki satırda odaklanabiliriz.
    flushSync(() => setNewProjectOrigin(null))
    newProjectButtonRef.current?.focus()
  }

  const totalNotifications = PROJECTS.reduce((sum, project) => sum + getNotificationCount(project), 0)

  // Ekranda gösterilecek projeler (tasarımdaki sırayla):
  //   1. Bildirimi çok olan proje önce gelir. sort() diziyi yerinde değiştirdiği için
  //      PROJECTS bozulmasın diye önce [...PROJECTS] ile kopyası alınır.
  //   2. "Bildirimli" filtresi seçiliyse bildirimi olmayanlar çıkarılır.
  //   3. Ada göre aranır. Türkçe küçük harf kullanılır ("İ" → "i").
  //      Arama kutusu boşken searchText "" olur; includes("") her zaman true döner, liste daralmaz.
  const searchText = query.trim().toLocaleLowerCase('tr')
  const visibleProjects = [...PROJECTS]
    .sort((a, b) => getNotificationCount(b) - getNotificationCount(a))
    .filter((project) => filter === 'all' || getNotificationCount(project) > 0)
    .filter((project) => project.name.toLocaleLowerCase('tr').includes(searchText))

  return (
    <>
      {/* Anket açıkken sayfa "inert" olur: arkada kalan hiçbir şeye tıklanamaz, Tab ile gidilemez. */}
      <div className="cv-projects-page" inert={newProjectOrigin !== null}>
        <AppHeader
          notificationCount={totalNotifications}
          onNotificationsClick={() => setFilter('notif')}
          username={username}
          onLogout={onLogout}
        />

        <main className="cv-projects-main">
          <div className="cv-projects-top">
            <div className="cv-projects-heading">
              <span className="cv-projects-overline">Projeler</span>
              <h1 className="cv-projects-title">Proje seçin</h1>
            </div>

            <div className="cv-projects-actions">
              <div className="cv-projects-search">
                <svg className="cv-projects-search-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M16.5 16.5L21 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                {/* Etiket ekranda görünmez, sadece ekran okuyucu okur (tasarımdaki gibi). */}
                <label htmlFor="cv-projects-search-input" className="cv-sr-only">
                  Projelerde ara
                </label>
                <input
                  id="cv-projects-search-input"
                  className="cv-projects-search-input"
                  type="search"
                  placeholder="Proje ara…"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>

              <button ref={newProjectButtonRef} className="cv-projects-new" type="button" onClick={openNewProject}>
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
                Yeni proje
              </button>
            </div>
          </div>

          {visibleProjects.length === 0 && (
            <div className="cv-projects-empty">Aramanızla eşleşen proje yok.</div>
          )}
        </main>
      </div>

      {newProjectOrigin !== null && (
        <NewProjectWizard
          origin={newProjectOrigin}
          username={username}
          onClose={closeNewProject}
          // Proje oluşunca seçilmiş sayılır; App anasayfayı açar.
          onCreated={onSelectProject}
        />
      )}
    </>
  )
}
