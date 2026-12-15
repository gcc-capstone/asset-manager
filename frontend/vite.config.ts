import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // API_URL and API_KEY from .env.local. Without a VITE_ prefix they stay out of the browser bundle.
  const env = loadEnv(mode, import.meta.dirname, 'API_')

  return {
    devtools: {
      // Remove this `apply` property to enable devtools for build as well
      apply: 'serve',
    },
    plugins: [react()],
    server: {
      proxy: {
        // Forward /api/* to the backend API and add the API key. The defaults match a locally run API.
        '/api': {
          target: env.API_URL || 'http://localhost:8787',
          changeOrigin: true,
          rewrite: path => path.replace(/^\/api/, ''),
          headers: { Authorization: `Bearer ${env.API_KEY || 'test-local-key'}` },
        },
      },
    },
  }
})
