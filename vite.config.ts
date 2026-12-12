import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'DisasterRelife — Flood-Safe Shelter Navigator',
        short_name: 'DisasterRelife',
        description:
          'Hazard-avoiding flood evacuation & live shelter capacity navigator for Hubballi',
        theme_color: '#0f172a',
        background_color: '#0b1120',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json}'],
        // Never bulk-cache OpenStreetMap tiles (usage policy forbids it).
        // Offline mode falls back to rendering the vector road graph directly.
        navigateFallback: '/index.html',
      },
    }),
  ],
})
