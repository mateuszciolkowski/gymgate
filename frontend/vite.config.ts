import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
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
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        // Exercise videos: served from the favourite-plan cache when present (filled only by utils/videoCacheSync.ts),
        // otherwise streamed from the network without being stored. Range requests make iOS Safari able to play cached files.
        runtimeCaching: [
          {
            // A function, not a regex: the API is cross-origin and Workbox ignores cross-origin regex matches not starting at index 0.
            // generateSW stringifies it into sw.js, so it must not reference imports.
            urlPattern: ({ url }) => url.pathname.startsWith('/uploads/exercise-videos/') && url.pathname.endsWith('.mp4'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'gg-exercise-videos',
              rangeRequests: true,
              plugins: [{ cacheWillUpdate: async () => null }],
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
