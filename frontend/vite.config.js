import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// Приложение для iOS и Android собирается отдельно (npm run build:app): ему нужен полный адрес сервера из .env.app
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  build: { outDir: mode === 'app' ? 'dist-app' : 'dist' },
}))
