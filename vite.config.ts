import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

const deployBase = process.env.GITHUB_ACTIONS ? '/huangdi-neijing-reader/' : '/'

export default defineConfig({
  plugins: [react(), VitePWA({
    registerType: 'autoUpdate',
    devOptions: { enabled: true },
    manifest: { name: '经典诵读', short_name: '经典诵读', lang: 'zh-CN', display: 'standalone', start_url: './', scope: './', theme_color: '#faf7ef', background_color: '#faf7ef', icons: [{ src: './favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }, { src: './apple-touch-icon.png', sizes: '180x180', type: 'image/png', purpose: 'any maskable' }] },
    workbox: { globPatterns: ['**/*.{js,css,html,svg,png,ico,webp,woff2}'], globIgnores: ['**/books/**/illustrations/**'], navigateFallback: `${deployBase}index.html`, runtimeCaching: [{ urlPattern: ({ url }) => /\/books\/.*\.json$/.test(url.pathname), handler: 'StaleWhileRevalidate', options: { cacheName: 'publication-json', expiration: { maxEntries: 32, maxAgeSeconds: 2592000 } } }] },
  })],
  base: deployBase,
  test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'], css: true },
})
