import AppHeader from '../../components/AppHeader'
import ModuleMap from './ModuleMap'
import './HomePage.css'

/** Proje adı şimdilik sabit; endpoint bağlanınca backend'den gelecek. */
const PROJECT_NAME = '[PROJE ADI]'

type HomePageProps = {
  /** Giriş yapan kullanıcının adı; karşılama başlığında ve avatarda gösterilir. */
  username: string
  /** "Çıkış yap" butonuna basılınca çağrılır. */
  onLogout: () => void
}

/**
 * Giriş sonrası açılan anasayfa: üstte bar, altında başlık bloğu ve modül haritası.
 */
export default function HomePage({ username, onLogout }: HomePageProps) {
  return (
    <div className="cv-home-page">
      <AppHeader projectName={PROJECT_NAME} username={username} onLogout={onLogout} />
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
