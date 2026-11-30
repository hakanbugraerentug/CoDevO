import { useState } from 'react'
import HomePage from './pages/home/HomePage'
import LoginPage from './pages/login/LoginPage'
import ProjectSelectPage from './pages/projects/ProjectSelectPage'
import type { ProjectRef } from './pages/projects/projects'

/**
 * Uygulamanın kökü. Hangi sayfanın görüneceğine karar verir:
 *   giriş yapılmamışsa → Giriş
 *   proje seçilmemişse → Proje Seçimi
 *   proje seçilmişse   → Anasayfa
 * Router yok; modül sayfaları eklenince router'a geçilecek.
 */
export default function App() {
  // Giriş yapan kullanıcının adı. null ise henüz giriş yapılmamıştır.
  const [username, setUsername] = useState<string | null>(null)
  // Proje seçimi sayfasında seçilen ya da yeni oluşturulan proje. null ise henüz proje seçilmemiştir.
  const [selectedProject, setSelectedProject] = useState<ProjectRef | null>(null)

  // Çıkışta seçili proje de sıfırlanır; sonraki girişte proje seçimi yeniden açılır.
  function handleLogout() {
    setUsername(null)
    setSelectedProject(null)
  }

  if (username === null) {
    return <LoginPage onLoggedIn={setUsername} />
  }

  if (selectedProject === null) {
    return <ProjectSelectPage username={username} onLogout={handleLogout} onSelectProject={setSelectedProject} />
  }

  return (
    <HomePage
      username={username}
      projectName={selectedProject.name}
      onBackToProjects={() => setSelectedProject(null)}
      onLogout={handleLogout}
    />
  )
}
