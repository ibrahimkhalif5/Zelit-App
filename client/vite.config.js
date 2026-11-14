import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import process from 'node:process'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: process.env.ZELIT_API_URL || 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
})
