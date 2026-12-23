import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// `npm run dev:local` serves the app against an in-process Postgres on port 54321.
const local = 'http://127.0.0.1:54321'

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: mode === 'localdb' ? { '/rest/v1': local, '/auth/v1': local } : undefined,
  },
}))
