import { useState } from 'react'
import HomePage from './pages/home/HomePage'
import LoginPage from './pages/login/LoginPage'

/**
 * Uygulamanın kökü. Hangi sayfanın görüneceğine giriş durumuna göre karar verir.
 * Router yok; modül sayfaları eklenince router'a geçilecek.
 */
export default function App() {
  // Giriş yapan kullanıcının adı. null ise henüz giriş yapılmamıştır.
  const [username, setUsername] = useState<string | null>(null)

  if (username === null) {
    return <LoginPage onLoggedIn={setUsername} />
  }

  return <HomePage username={username} onLogout={() => setUsername(null)} />
}
