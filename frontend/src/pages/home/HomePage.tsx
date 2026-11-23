import './HomePage.css'

type HomePageProps = {
  /** Giriş yapan kullanıcının adı; karşılama başlığında gösterilir. */
  username: string
}

/**
 * Giriş sonrası açılan anasayfa.
 * Şimdilik sadece başlık bloğu var; üst bar ve modül haritası sonraki adımlarda eklenecek.
 */
export default function HomePage({ username }: HomePageProps) {
  return (
    <div className="cv-home-page">
      <main className="cv-home-main">
        <div className="cv-home-heading">
          <span className="cv-home-overline">Anasayfa</span>
          <h1 className="cv-home-title">Hoş geldiniz, {username}</h1>
          <p className="cv-home-subtitle">Bir modül seçin; CoDevO projenizin bağlamıyla çalışmaya hazır.</p>
        </div>
      </main>
    </div>
  )
}
