import { useState } from 'react'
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

/**
 * Giriş sayfası: solda form, sağda lacivert marka paneli.
 * Dar ekranlarda (iki sütun sığmayınca) panel formun altına iner.
 */
export default function LoginPage() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [username, setUsername] = useState('')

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
