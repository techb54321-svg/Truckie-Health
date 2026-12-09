/**
 * Phone-browser tests.
 *
 * These open the finished app in a real browser (Chrome's engine), sized and set up like an
 * Android phone, and tap through it the way a driver would. Run them with:
 *
 *   npm run test:e2e
 *
 * The run builds its own copy of the app with no server address, so it is always the demo:
 * nothing in these tests can reach a real server or a real AI service.
 */
import { defineConfig, devices } from '@playwright/test'

const PORT = 4173
/** Where the test copy of the app is built. Not the copy that gets published. */
const SITE = 'dist-e2e'

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    ...devices['Pixel 7'],
    baseURL: `http://localhost:${PORT}/`,
    locale: 'en-AU',
    timezoneId: 'Australia/Sydney',
    trace: 'off',
  },
  webServer: {
    command: `npx vite build --outDir ${SITE} --logLevel warn && npx vite preview --outDir ${SITE} --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    // Blank on purpose: with no server address the app is "demo only".
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '', VITE_SUPABASE_ANON_KEY: '' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
