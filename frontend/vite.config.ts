import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'
import { readFileSync } from 'fs'
import { execSync } from 'child_process'
import { LEGAL_PATH_PATTERN } from './src/constants/legal'

const { version } = JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')) as { version: string }

/** Short commit of this build: Vercel gives it in the environment, locally git does; "dev" when neither is there. */
const commit = (() => {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7)
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'dev'
  }
})()
const buildDate = new Date().toLocaleDateString('pl-PL', {
  timeZone: 'Europe/Warsaw',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

// https://vite.dev/config/
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(`${version} (${commit})`),
    __APP_BUILD_DATE__: JSON.stringify(buildDate),
  },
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
        globPatterns: ['**/*.{js,css,html,png,webp,svg,woff2}'],
        // The map needs the internet anyway: do not download its library on install.
        globIgnores: ['**/GymMap-*', '**/PinMap-*', '**/mapStyle-*', '**/maplibre-gl*'],
        // The build fails on a bigger file, so a library under a new name does not slip into the install again.
        maximumFileSizeToCacheInBytes: 1_000_000,
        navigateFallback: '/index.html',
        // Static legal pages are real files, not SPA routes (any URL form, query string included).
        navigateFallbackDenylist: [/^\/api\//, LEGAL_PATH_PATTERN],
        // Exercise photos: served from the cache first so they show offline. The backend answers CORS for /uploads
        // and the <img> asks with crossOrigin, so only readable successes (200) are stored, never opaque errors.
        // The app also fills this cache ahead of time (src/utils/photoPrefetch.ts, #143).
        runtimeCaching: [
          {
            urlPattern: ({ request, url, sameOrigin }) =>
              request.destination === 'image' && (!sameOrigin || url.pathname.startsWith('/uploads/')),
            handler: 'CacheFirst',
            options: {
              cacheName: 'exercise-photos',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 90, purgeOnQuotaError: true },
            },
          },
        ],
      },
    }),
  ],
  // Only the app's own page: the process viewer (processes/) has its own config and its alias breaks the scan here.
  optimizeDeps: { entries: ['index.html'] },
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
