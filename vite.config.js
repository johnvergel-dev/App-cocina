import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig({
  // Relative URLs: the same build works at a domain root, under a sub-path
  // (GitHub Pages: /App-cocina/) and inside the Capacitor WebView.
  base: './',

  define: {
    __APP_VERSION__: JSON.stringify(version),
  },

  build: {
    target: 'es2020',           // No legacy polyfills → smaller output
    cssMinify: true,
    rollupOptions: {
      output: {
        // Keep vendor chunks stable so browser/SW cache survives rebuilds
        manualChunks(id) {
          if (id.includes('node_modules/dexie'))      return 'vendor-dexie'
          if (id.includes('node_modules/@zxing'))     return 'vendor-zxing'
          if (id.includes('node_modules/@capacitor')) return 'vendor-cap'
        },
      },
    },
  },

  plugins: [
    vue(),
    VitePWA({
      // Manual registration — main.js skips this inside Capacitor WebView
      registerType:    'prompt',
      injectRegister: null,

      workbox: {
        globPatterns:          ['**/*.{js,css,html,svg}'],
        globIgnores:           ['**/vendor-zxing*.js'],  // ZXing (410KB) loads lazily; no need to precache
        cleanupOutdatedCaches: true,
        skipWaiting:           true,
        clientsClaim:          true,
      },

      manifest: {
        name:             'Mi Cocina',
        short_name:       'Mi Cocina',
        description:      'Despensa, lista de compras, recetas y nutrición — sin cuenta y sin conexión',
        lang:             'es',
        theme_color:      '#16a34a',
        background_color: '#f9fafb',
        display:          'standalone',
        orientation:      'portrait',
        start_url:        './',
        scope:            './',
        categories:       ['food', 'lifestyle', 'productivity'],
        icons: [
          { src: 'icon.svg',        sizes: 'any',     type: 'image/svg+xml'                    },
          { src: 'pwa-192.png',      sizes: '192x192', type: 'image/png'                        },
          { src: 'pwa-512.png',      sizes: '512x512', type: 'image/png'                        },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'   },
        ],
        // Long-press shortcuts on the launcher icon
        shortcuts: [
          { name: 'Lista de compras', url: './#/compras' },
          { name: 'Despensa',         url: './#/despensa' },
          { name: 'Recetario',        url: './#/recetas' },
        ],
      },
    }),
  ],
})
