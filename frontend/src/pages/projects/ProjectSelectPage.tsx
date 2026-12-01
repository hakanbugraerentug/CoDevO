import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import AppHeader from '../../components/AppHeader'
import NewProjectWizard from '../new-project/NewProjectWizard'
import ProjectCard from './ProjectCard'
import { getNotificationCount, type Project, type ProjectRef } from './projects'
import { fetchProjects } from './projectsApi'
import './ProjectSelectPage.css'

/** Listede hangi projeler gösterilsin: hepsi ya da sadece bildirimi olanlar. */
type Filter = 'all' | 'notif'

type ProjectSelectPageProps = {
  /** Giriş yapan kullanıcının adı; üst bardaki avatarda gösterilir. */
  username: string
  /** "Çıkış yap" butonuna basılınca çağrılır. */
  onLogout: () => void
  /**
   * Bir proje seçilince o projeyle çağrılır: yeni proje anketi bitince oluşan proje
   * ya da kartında "Projeye gir"e basılan proje.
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
  // Backend'den gelen projeler. null iken henüz yüklenmedi.
  const [projects, setProjects] = useState<Project[] | null>(null)
  // İstek başarısız olduysa true.
  const [loadFailed, setLoadFailed] = useState(false)

  // Sayfa açılınca projeler bir kez istenir.
  // ignore: cevap gelmeden sayfa kapanırsa (ya da geliştirme modunda React efekti iki kez
  // çalıştırırsa) geç gelen cevap state'e yazılmasın diye.
  useEffect(() => {
    let ignore = false
    fetchProjects(username)
      .then((result) => {
        if (!ignore) {
          setProjects(result)
        }
      })
      .catch(() => {
        if (!ignore) {
          setLoadFailed(true)
        }
      })
    return () => {
      ignore = true
    }
  }, [username])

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

  // Liste henüz yüklenmediyse ya da yüklenemediyse boş liste gibi davranılır.
  const allProjects = projects ?? []
  const totalNotifications = allProjects.reduce((sum, project) => sum + getNotificationCount(project), 0)

  // Ekranda gösterilecek projeler (tasarımdaki sırayla):
  //   1. Bildirimi çok olan proje önce gelir; eşitlerde backend'in sırası (en son güncellenen önce) korunur.
  //      sort() diziyi yerinde değiştirdiği için state bozulmasın diye önce [...allProjects] ile kopyası alınır.
  //   2. "Bildirimli" filtresi seçiliyse bildirimi olmayanlar çıkarılır.
  //   3. Ada göre aranır. Türkçe küçük harf kullanılır ("İ" → "i").
  //      Arama kutusu boşken searchText "" olur; includes("") her zaman true döner, liste daralmaz.
  const searchText = query.trim().toLocaleLowerCase('tr')
  const visibleProjects = [...allProjects]
    .sort((a, b) => getNotificationCount(b) - getNotificationCount(a))
    .filter((project) => filter === 'all' || getNotificationCount(project) > 0)
    .filter((project) => project.name.toLocaleLowerCase('tr').includes(searchText))

  // Kartların yerine gösterilecek mesaj. null ise kartlar gösterilir.
  let message: string | null = null
  if (loadFailed) {
    message = 'Projeler yüklenemedi. Sunucuya ulaşılamıyor olabilir.'
  } else if (projects === null) {
    message = 'Projeler yükleniyor…'
  } else if (projects.length === 0) {
    message = 'Henüz projeniz yok. “Yeni proje” ile ilk projenizi oluşturun.'
  } else if (visibleProjects.length === 0) {
    message = filter === 'notif' && totalNotifications === 0 ? 'Bildirimi olan proje yok.' : 'Aramanızla eşleşen proje yok.'
  }

  return (
    <>
      {/* Anket açıkken sayfa "inert" olur: arkada kalan hiçbir şeye tıklanamaz, Tab ile gidilemez. */}
      <div className="cv-projects-page" inert={newProjectOrigin !== null}>
        <AppHeader
          notificationCount={totalNotifications}
          // Zil filtreyi aç/kapa yapar. Filtre butonları (Tümü / Bildirimli) henüz yok;
          // olmasaydı "Bildirimli"ye geçince "Tümü"ye dönmenin yolu kalmazdı.
          onNotificationsClick={() => setFilter(filter === 'all' ? 'notif' : 'all')}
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

          {/* role="status": mesaj değişince (ör. yükleniyor → yüklenemedi) ekran okuyucu yeni mesajı okur. */}
          {message !== null ? (
            <div className="cv-projects-empty" role="status">
              {message}
            </div>
          ) : (
            <div className="cv-projects-grid">
              {visibleProjects.map((project, index) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  index={index}
                  onOpen={() => onSelectProject(project)}
                />
              ))}
            </div>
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
