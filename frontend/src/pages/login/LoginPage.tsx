import BrandPanel from './BrandPanel'
import LoginForm from './LoginForm'
import './LoginPage.css'

/**
 * Giriş sayfası: solda form, sağda lacivert marka paneli.
 * Dar ekranlarda (iki sütun sığmayınca) panel formun altına iner.
 */
export default function LoginPage() {
  function handleLogin(username: string) {
    // GEÇİCİ: 6. adımda burası geçiş animasyonunu başlatacak.
    console.log('Giriş denemesi:', username)
  }

  return (
    <div className="cv-login-page">
      <main className="cv-login-main">
        <LoginForm onSubmit={handleLogin} />
      </main>
      <BrandPanel />
    </div>
  )
}
