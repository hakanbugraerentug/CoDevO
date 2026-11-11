import BrandPanel from './BrandPanel'
import './LoginPage.css'

/**
 * Giriş sayfası: solda form, sağda lacivert marka paneli.
 * Dar ekranlarda (iki sütun sığmayınca) panel formun altına iner.
 */
export default function LoginPage() {
  return (
    <div className="cv-login-page">
      <main className="cv-login-main">{/* 5. adımda giriş formu buraya gelecek. */}</main>
      <BrandPanel />
    </div>
  )
}
