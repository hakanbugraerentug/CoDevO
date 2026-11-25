import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // Geliştirme sırasında /api ile başlayan istekleri backend'e (FastAPI) yönlendir.
    // Böylece tarayıcı aynı adrese istek atar, backend'de CORS ayarı gerekmez.
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
})
