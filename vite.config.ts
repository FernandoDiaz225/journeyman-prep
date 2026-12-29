import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { parseBank } from './src/bank/schema.ts'

/** Stops the build if any question file breaks the format. */
function validateQuestionBank(): Plugin {
  return {
    name: 'validate-question-bank',
    buildStart() {
      const files = [1, 2, 3, 4, 5, 6, 7].map((n) => {
        const path = `src/questions/level-${n}.json`
        this.addWatchFile(path)
        return JSON.parse(readFileSync(path, 'utf8')) as unknown
      })
      const bank = parseBank(files)
      const verified = bank.filter((q) => q.status === 'verified').length
      console.log(`Question bank OK: ${bank.length} questions, ${verified} verified`)
    },
  }
}

export default defineConfig(({ mode }) => ({
  build: { target: 'es2022' },
  // "npm run dev" serves the app only. Run "npm run dev:api" beside it to try sync.
  server: { proxy: { '/api': 'http://localhost:8787' } },
  plugins: [
    react(),
    validateQuestionBank(),
    VitePWA({
      // "preview" mode packs the app into one HTML file for quick phone checks, without offline support.
      disable: mode === 'preview',
      registerType: 'prompt',
      includeAssets: ['apple-touch-icon.png', 'favicon.svg'],
      workbox: { importScripts: ['sw-heal.js'], globIgnores: ['sw-heal.js'], navigateFallbackDenylist: [/^\/api\//], globPatterns: ['**/*.{js,css,html,woff2,svg,png}'] },
      manifest: {
        name: 'Journeyman Prep', short_name: 'Journeyman',
        description: 'Practice for the journeyman electrician exam on the 2017 NEC.',
        display: 'standalone', orientation: 'portrait', start_url: '/', scope: '/',
        background_color: '#ffd21f', theme_color: '#ffffff',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
    ...(mode === 'preview' ? [viteSingleFile()] : []),
  ],
}))
