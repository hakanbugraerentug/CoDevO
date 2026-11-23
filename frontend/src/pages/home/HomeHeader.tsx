import Logo from '../../components/Logo'
import './HomeHeader.css'

type HomeHeaderProps = {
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

/** Anasayfanın üst barı: solda logo ve proje adı, sağda avatar ve çıkış butonu. */
export default function HomeHeader({ projectName, username, onLogout }: HomeHeaderProps) {
  return (
    <header className="cv-home-header">
      <Logo />
      <div className="cv-home-header-divider" />
      <span className="cv-home-header-project">{projectName}</span>

      {/* Boşluk: sonraki öğeleri sağa iter. */}
      <div className="cv-home-header-spacer" />

      {/* Sadece görsel; ekran okuyucu atlar (tasarımdaki gibi aria-hidden). */}
      <span className="cv-home-header-avatar" aria-hidden="true">
        {getInitials(username)}
      </span>
      <button className="cv-home-header-logout" type="button" onClick={onLogout}>
        Çıkış yap
      </button>
    </header>
  )
}
