import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages serves the repo at /fiber-till/
export default defineConfig({
  base: '/fiber-till/',
  plugins: [react()],
  server: {
    proxy: {
      // Local dev: forward /api/fiber-rpc to the thin proxy server
      // (server/proxy.mjs, `npm run server`). The proxy whitelists only
      // new_invoice / get_invoice and forwards to the local fnn node.
      '/api/fiber-rpc': 'http://127.0.0.1:8787',
    },
  },
})
