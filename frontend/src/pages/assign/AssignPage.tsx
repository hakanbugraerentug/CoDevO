import AppHeader from '../../components/AppHeader'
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
  return (
    <div className="cv-assign-page">
      <AppHeader
        projectName={projectName}
        pageTitle="Görevlendir"
        onProjectClick={onBackToProject}
        username={username}
        onLogout={onLogout}
      />
      <main className="cv-assign-main" />
    </div>
  )
}
