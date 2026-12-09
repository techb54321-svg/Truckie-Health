/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { appSettings } from './app.settings.ts'
import { themeCss } from './src/lib/theme-css.ts'

/**
 * Puts the app name and the colours from app.settings.ts into the page itself,
 * so the right colours are there before any code runs (no flash of wrong colour).
 */
function settingsIntoHtml(): Plugin {
  return {
    name: 'truckie-settings-into-html',
    transformIndexHtml: {
      // "pre" = before Vite tidies the page, so the placeholder is still there.
      order: 'pre',
      handler(html) {
        return html
          .replaceAll('%APP_NAME%', appSettings.name)
          .replaceAll('%APP_TAGLINE%', appSettings.tagline)
          .replaceAll('%THEME_COLOUR%', appSettings.colours.dark.background)
          .replace('/*%THEME_CSS%*/', themeCss(appSettings))
      },
    },
  }
}

export default defineConfig({
  // Relative paths: the app works at any web address without a rebuild
  // (a GitHub Pages sub-folder today, its own domain later).
  base: './',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@content': fileURLToPath(new URL('./health-content', import.meta.url)),
      '@settings': fileURLToPath(new URL('./app.settings.ts', import.meta.url)),
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    settingsIntoHtml(),
    VitePWA({
      // Ask before swapping in a new version, so the app never reloads mid-use.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: appSettings.name,
        short_name: appSettings.shortName,
        description: appSettings.tagline,
        lang: appSettings.defaultLocale,
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: appSettings.colours.dark.background,
        theme_color: appSettings.colours.dark.background,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Store the whole app on the phone so it opens with no signal.
        // That includes the map: its files (json) and the map engine's helper (mjs).
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2,webmanifest,json}'],
        // The map files are bigger than the usual 2 MB limit for one file.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}', 'health-content/**/*.test.ts'],
    exclude: ['tests/e2e/**', 'node_modules/**', 'dist/**'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
})
