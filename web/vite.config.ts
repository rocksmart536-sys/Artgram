import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// En dev, /api est redirigé vers le serveur Express (npm run dev:server, port 3000 par défaut)
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': process.env.VITE_API_TARGET || 'http://localhost:3000' } },
})
