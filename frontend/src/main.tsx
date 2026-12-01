import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './styles/tokens.css'
import './styles/global.css'
import App from './App'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('index.html içinde #root elementi bulunamadı')
}

createRoot(rootElement).render(
  <StrictMode>
    {/* BrowserRouter adres çubuğunu dinler; App içindeki <Routes> yola göre sayfayı seçer. */}
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
