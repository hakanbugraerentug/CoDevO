import { useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router'
import AssignPage from './pages/assign/AssignPage'
import CompletedTasksPage from './pages/completed/CompletedTasksPage'
import HomePage from './pages/home/HomePage'
import LoginPage from './pages/login/LoginPage'
import ProjectSelectPage from './pages/projects/ProjectSelectPage'
import type { ProjectRef } from './pages/projects/projects'

/**
 * Uygulamanın kökü. Adres çubuğundaki yola göre sayfayı seçer (react-router):
 *   /login                → Giriş
 *   /projects             → Proje Seçimi   (giriş yoksa → /login)
 *   /projects/:projectId  → Anasayfa       (giriş yoksa → /login, proje seçilmediyse → /projects)
 *   /projects/:projectId/assign → Görevlendir (koruması anasayfayla aynı)
 *   /projects/:projectId/completed → Bitmiş Görevler (koruması anasayfayla aynı)
 *   diğer her yol         → /projects
 *
 * Giriş bilgisi ve seçili proje sadece bellekte (state) duruyor. Sayfa yenilenince ya da adres
 * elle değiştirilince sıfırlanır ve girişe yönlendirilir. Bu yüzden URL'deki :projectId ayrıca
 * seçili projeyle karşılaştırılmıyor: uygulama içinden gidilince ikisi hep aynı.
 */
export default function App() {
  // Giriş yapan kullanıcının adı. null ise henüz giriş yapılmamıştır.
  const [username, setUsername] = useState<string | null>(null)
  // Son seçilen ya da yeni oluşturulan proje. null ise henüz proje seçilmemiştir.
  // Proje listesine dönünce silinmez; böylece tarayıcının ileri tuşu anasayfaya geri götürebilir.
  const [selectedProject, setSelectedProject] = useState<ProjectRef | null>(null)
  // Koddan yol değiştirmek için (ör. giriş bitince proje listesine geçmek).
  const navigate = useNavigate()

  // replace: giriş sayfası geçmişe yazılmaz; proje listesinde geri tuşu girişe dönmez.
  function handleLoggedIn(name: string) {
    setUsername(name)
    navigate('/projects', { replace: true })
  }

  function handleSelectProject(project: ProjectRef) {
    setSelectedProject(project)
    navigate(`/projects/${project.id}`)
  }

  // Çıkışta seçili proje de sıfırlanır; sonraki girişte proje seçimi yeniden açılır.
  function handleLogout() {
    setUsername(null)
    setSelectedProject(null)
    navigate('/login', { replace: true })
  }

  // <Navigate replace /> çizildiği anda başka bir yola yönlendirir; korumalı sayfalarda kullanılır.
  return (
    <Routes>
      <Route path="/login" element={<LoginPage onLoggedIn={handleLoggedIn} />} />

      <Route
        path="/projects"
        element={
          username === null ? (
            <Navigate to="/login" replace />
          ) : (
            <ProjectSelectPage username={username} onLogout={handleLogout} onSelectProject={handleSelectProject} />
          )
        }
      />

      <Route
        path="/projects/:projectId"
        element={
          username === null ? (
            <Navigate to="/login" replace />
          ) : selectedProject === null ? (
            <Navigate to="/projects" replace />
          ) : (
            <HomePage
              username={username}
              projectName={selectedProject.name}
              onBackToProjects={() => navigate('/projects')}
              onLogout={handleLogout}
            />
          )
        }
      />

      <Route
        path="/projects/:projectId/assign"
        element={
          username === null ? (
            <Navigate to="/login" replace />
          ) : selectedProject === null ? (
            <Navigate to="/projects" replace />
          ) : (
            <AssignPage
              username={username}
              projectId={selectedProject.id}
              projectName={selectedProject.name}
              onBackToProject={() => navigate(`/projects/${selectedProject.id}`)}
              onLogout={handleLogout}
            />
          )
        }
      />

      <Route
        path="/projects/:projectId/completed"
        element={
          username === null ? (
            <Navigate to="/login" replace />
          ) : selectedProject === null ? (
            <Navigate to="/projects" replace />
          ) : (
            <CompletedTasksPage
              username={username}
              projectId={selectedProject.id}
              projectName={selectedProject.name}
              onBackToProject={() => navigate(`/projects/${selectedProject.id}`)}
              onLogout={handleLogout}
            />
          )
        }
      />

      {/* "/" ve bilinmeyen her yol proje listesine gider (giriş yoksa oradan da girişe). */}
      <Route path="*" element={<Navigate to="/projects" replace />} />
    </Routes>
  )
}
