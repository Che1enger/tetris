import { readFileSync } from 'node:fs'
import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Версия в профиле и в магазинах берётся из package.json
process.env.VITE_APP_VERSION = JSON.parse(readFileSync(new URL('package.json', import.meta.url))).version

// https://vite.dev/config/
// Приложение для iOS и Android собирается отдельно (npm run build:app): ему нужен полный адрес сервера из .env.app
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  build: { outDir: mode === 'app' ? 'dist-app' : 'dist' },
}))
