import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import { existsSync } from 'node:fs'
import pkg from './package.json'
import help from './src/help.json'
import { metaDescription, needsOf } from './scripts/guide.mjs'

// A test build (SPINE_ANGLES_TEST_BUILD=1), for a host that serves the detector file in pieces beside the app, has no
// offline mode: no service worker and no web app manifest, so no install prompt. Both builds find the built-in detector
// through detector/index.json.
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
const testBuild = env.SPINE_ANGLES_TEST_BUILD === '1'

export default defineConfig({
  // Relative paths so the build works from any sub-path (e.g. GitHub Pages).
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    // The day of the build (UTC), as in llms.txt (scripts/make_guide.mjs), for the guide the app copies.
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
    // The help's items whose file is here (an item whose file is gone is left out of the copied guide).
    __GUIDE_PRESENT__: JSON.stringify(needsOf(help).filter((p) => existsSync(new URL(p, import.meta.url)))),
  },
  plugins: [
    VitePWA({
      disable: testBuild,
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'icon.svg'],
      manifest: {
        name: 'Spine Angles',
        short_name: 'Spine Angles',
        // the same plain words as the page's description (src/help.json, `describe`)
        description: metaDescription(help, (p) => existsSync(new URL(p, import.meta.url))),
        display: 'standalone',
        start_url: '.',
        scope: '.',
        background_color: '#0b0d10',
        theme_color: '#0b0d10',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Each release gets a new precache; caches from older releases are deleted.
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
        // The built-in detector (13 MB) is not part of the offline copy: the app downloads it once and keeps it itself.
        globIgnores: ['detector/**', 'ort/**', 'assets/cpu-worker-*.js'],
        // The guide for AI assistants (llms.txt, llms-full.txt) is not in the offline copy, and opening its address
        // gives the text, not the app.
        navigateFallbackDenylist: [/\/llms(-full)?\.txt(\?|$)/],
      },
    }),
  ],
  // The slower way's worker is a module of its own (fetched and kept with the runtime, only where it is needed).
  worker: { format: 'es' },
  test: { include: ['tests/**/*.test.ts'] },
})
