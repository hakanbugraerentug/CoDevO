import { useEffect, useState } from 'react'
import BrandPanel from './BrandPanel'
import LoginForm from './LoginForm'
import WelcomeTransition from './WelcomeTransition'
import './LoginPage.css'

/**
 * Sayfanın aşamaları:
 *   idle    → form bekleniyor
 *   leaving → giriş yapıldı, kart kayboluyor ve geçiş ekranı açılıyor
 */
type Phase = 'idle' | 'leaving'

/** Geçiş ekranının açık kalacağı süre (ms). Giriş tasarımındaki (Login.dc.html) değer. */
const TRANSITION_MS = 2400

type LoginPageProps = {
  /** Geçiş ekranı bitince, giriş yapan kullanıcının adıyla çağrılır. */
  onLoggedIn: (username: string) => void
}

/**
 * Giriş sayfası: solda form, sağda lacivert marka paneli.
 * Dar ekranlarda (iki sütun sığmayınca) panel formun altına iner.
 */
export default function LoginPage({ onLoggedIn }: LoginPageProps) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [username, setUsername] = useState('')

  // Geçiş ekranı açılınca süre dolduğunda proje seçimine geçilir.
  // Sayfa bu sürede kapanırsa dönen fonksiyon zamanlayıcıyı iptal eder.
  useEffect(() => {
    if (phase !== 'leaving') {
      return
    }
    const timer = setTimeout(() => onLoggedIn(username), TRANSITION_MS)
    return () => clearTimeout(timer)
  }, [phase, username, onLoggedIn])

  function handleLogin(submittedUsername: string) {
    setUsername(submittedUsername)
    setPhase('leaving')
  }

  return (
    <div className="cv-login-page">
      <main className="cv-login-main">
        <LoginForm leaving={phase === 'leaving'} onSubmit={handleLogin} />
      </main>
      <BrandPanel />
      {phase === 'leaving' && <WelcomeTransition name={username} />}
    </div>
  )
}
