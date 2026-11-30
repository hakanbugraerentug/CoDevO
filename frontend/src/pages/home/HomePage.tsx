import AppHeader from '../../components/AppHeader'
import ModuleMap from './ModuleMap'
import './HomePage.css'

type HomePageProps = {
  /** Giriş yapan kullanıcının adı; karşılama başlığında ve avatarda gösterilir. */
  username: string
  /** Proje seçimi sayfasında seçilen projenin adı; üst barda gösterilir. */
  projectName: string
  /** Üst bardaki proje adına tıklanınca çağrılır; proje listesine dönülür. */
  onBackToProjects: () => void
  /** "Çıkış yap" butonuna basılınca çağrılır. */
  onLogout: () => void
}

/**
 * Giriş sonrası açılan anasayfa: üstte bar, altında başlık bloğu ve modül haritası.
 */
export default function HomePage({ username, projectName, onBackToProjects, onLogout }: HomePageProps) {
  return (
    <div className="cv-home-page">
      <AppHeader
        projectName={projectName}
        onProjectClick={onBackToProjects}
        username={username}
        onLogout={onLogout}
      />
      <main className="cv-home-main">
        <div className="cv-home-heading">
          <span className="cv-home-overline">Anasayfa</span>
          <h1 className="cv-home-title">Hoş geldiniz, {username}</h1>
          <p className="cv-home-subtitle">Bir modül seçin; CoDevO projenizin bağlamıyla çalışmaya hazır.</p>
        </div>
        <ModuleMap />
      </main>
    </div>
  )
}
