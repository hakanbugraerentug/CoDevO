import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('index.html içinde #root elementi bulunamadı')
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
