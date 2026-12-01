import type { ReactNode } from 'react'
import Logo from './Logo'
import './AppHeader.css'

type AppHeaderProps = {
  /**
   * Logonun yanında gösterilen proje adı; tıklanınca bir üst seviyeye dönülür.
   * Verilmezse ad ve ayırıcı çizgi gösterilmez.
   */
  projectName?: string
  /**
   * Proje adının yanında gösterilen sayfa başlığı ("MyChess / Görevlendir").
   * Verilmezse sadece proje adı gösterilir (anasayfadaki gibi).
   */
  pageTitle?: string
  /** Proje adına tıklanınca çağrılır (bir üst seviyeye dönmek için). */
  onProjectClick?: () => void
  /**
   * Sağ tarafta, zilden ve avatardan önce gösterilen sayfaya özel içerik
   * (ör. Bitmiş Görevler'deki "2 tamamlandı · 1 başarısız" hapları). Verilmezse hiçbir şey çizilmez.
   */
  extra?: ReactNode
  /** Zildeki rozette gösterilen bildirim sayısı. Verilmezse zil gösterilmez. */
  notificationCount?: number
  /** Zile tıklanınca çağrılır. */
  onNotificationsClick?: () => void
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

/**
 * Uygulamanın üst barı: solda logo ve (varsa) proje adı,
 * sağda (varsa) bildirim zili, avatar ve çıkış butonu.
 */
export default function AppHeader({
  projectName,
  pageTitle,
  onProjectClick,
  extra,
  notificationCount,
  onNotificationsClick,
  username,
  onLogout,
}: AppHeaderProps) {
  return (
    <header className="cv-app-header">
      <Logo />

      {/*
        "!== undefined" ile kontrol ediliyor, çünkü "&&" kullanılsaydı
        bildirim sayısı 0 olduğunda zil yerine ekrana "0" yazılırdı.
      */}
      {projectName !== undefined && (
        <>
          <div className="cv-app-header-divider" />
          {/*
            Konum (breadcrumb): "Proje adı / Sayfa". Proje adı bir üst seviyeye götürür:
            anasayfada proje listesine, modül sayfasında proje anasayfasına.
          */}
          <nav className="cv-app-header-breadcrumb" aria-label="Konum">
            <button
              className="cv-app-header-project"
              type="button"
              title={pageTitle === undefined ? 'Proje listesine dön' : 'Proje anasayfasına dön'}
              onClick={onProjectClick}
            >
              {projectName}
            </button>
            {pageTitle !== undefined && (
              <>
                <span className="cv-app-header-breadcrumb-separator" aria-hidden="true">
                  /
                </span>
                {/* aria-current="page": ekran okuyucu bunun şu anki sayfa olduğunu söyler. */}
                <span className="cv-app-header-page" aria-current="page">
                  {pageTitle}
                </span>
              </>
            )}
          </nav>
        </>
      )}

      {/* Boşluk: sonraki öğeleri sağa iter. */}
      <div className="cv-app-header-spacer" />

      {extra}

      {notificationCount !== undefined && (
        // aria-label, ekran okuyucuya rozetteki sayı yerine tam cümleyi okutur.
        <button
          className="cv-app-header-bell"
          type="button"
          aria-label={`Bildirimler: ${notificationCount} yeni`}
          onClick={onNotificationsClick}
        >
          <svg className="cv-app-header-bell-icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M6 10a6 6 0 0 1 12 0c0 5 2 7 2 7H4s2-2 2-7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M10 20a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
          <span className="cv-app-header-bell-badge">{notificationCount}</span>
        </button>
      )}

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
