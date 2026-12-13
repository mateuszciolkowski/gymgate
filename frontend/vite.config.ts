import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'
import { readFileSync } from 'fs'
import { LEGAL_PATH_PATTERN } from './src/constants/legal'

const { version } = JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')) as { version: string }

// https://vite.dev/config/
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      manifest: {
        name: 'GymGate',
        short_name: 'GymGate',
        lang: 'pl',
        display: 'standalone',
        background_color: '#111827',
        theme_color: '#111827',
        start_url: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        // The map needs the internet anyway: do not download its library on install.
        globIgnores: ['**/GymMap-*', '**/maplibre-gl*'],
        navigateFallback: '/index.html',
        // Static legal pages are real files, not SPA routes (any URL form, query string included).
        navigateFallbackDenylist: [/^\/api\//, LEGAL_PATH_PATTERN],
        // Exercise photos (API host or CDN, so often opaque): served from the cache first so they show offline.
        // The app also fills this cache ahead of time (src/utils/photoPrefetch.ts, #143).
        runtimeCaching: [
          {
            urlPattern: ({ request, url, sameOrigin }) =>
              request.destination === 'image' && (!sameOrigin || url.pathname.startsWith('/uploads/')),
            handler: 'CacheFirst',
            options: {
              cacheName: 'exercise-photos',
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 90 },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      components: path.resolve(__dirname, './src/components'),
      hooks: path.resolve(__dirname, './src/hooks'),
      types: path.resolve(__dirname, './src/types')
    },
  },
  test: {
    globals: true,
    environment: 'node',
  },
})
