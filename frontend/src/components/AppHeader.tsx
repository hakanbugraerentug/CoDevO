import Logo from './Logo'
import './AppHeader.css'

type AppHeaderProps = {
  /** Logonun yanında gösterilen proje adı. */
  projectName: string
  /** Giriş yapan kullanıcının adı; avatardaki baş harfler bundan üretilir. */
  username: string
  /** "Çıkış yap" butonuna basılınca çağrılır. */
  onLogout: () => void
}

/**
 * Kullanıcı adından avatar için baş harf üretir.
 * Ad noktadan bölünür, ilk iki parçanın ilk harfleri alınır:
 *   "ad.soyad" → "AS",  "hakan" → "H"
 * Türkçe büyük harf kuralı kullanılır ("i" → "İ").
 */
function getInitials(username: string): string {
  return username
    .split('.')
    .filter((part) => part.length > 0)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toLocaleUpperCase('tr')
}

/** Uygulamanın üst barı: solda logo ve proje adı, sağda avatar ve çıkış butonu. */
export default function AppHeader({ projectName, username, onLogout }: AppHeaderProps) {
  return (
    <header className="cv-app-header">
      <Logo />
      <div className="cv-app-header-divider" />
      <span className="cv-app-header-project">{projectName}</span>

      {/* Boşluk: sonraki öğeleri sağa iter. */}
      <div className="cv-app-header-spacer" />

      {/* Sadece görsel; ekran okuyucu atlar (tasarımdaki gibi aria-hidden). */}
      <span className="cv-app-header-avatar" aria-hidden="true">
        {getInitials(username)}
      </span>
      <button className="cv-app-header-logout" type="button" onClick={onLogout}>
        Çıkış yap
      </button>
    </header>
  )
}
