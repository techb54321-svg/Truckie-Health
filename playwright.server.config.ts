/**
 * Phone-browser test against a REAL local Supabase.
 *
 * The ordinary phone-browser tests (playwright.config.ts) only ever use the demo. This one
 * builds the app pointed at a throwaway Supabase running on the same machine, and signs up
 * a made-up driver through the real sign-in, the real web address and the real database.
 * It runs on GitHub in the "Server check" job (see .github/workflows/ci.yml).
 *
 * To run it yourself, start a local Supabase with `supabase start`, then set:
 *   TRUCKIE_TEST_SUPABASE_URL          the "Project URL" it prints
 *   TRUCKIE_TEST_SUPABASE_KEY          the publishable key
 *   TRUCKIE_TEST_SUPABASE_SECRET_KEY   the secret key (used only to create a test access code)
 * and run: npx playwright test --config playwright.server.config.ts
 */
import { defineConfig, devices } from '@playwright/test'

const url = process.env.TRUCKIE_TEST_SUPABASE_URL
const key = process.env.TRUCKIE_TEST_SUPABASE_KEY
if (!url || !key || !process.env.TRUCKIE_TEST_SUPABASE_SECRET_KEY) {
  throw new Error('This test needs a local Supabase. See the top of playwright.server.config.ts.')
}
if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) {
  throw new Error('Refusing to run against a server that is not on this machine. This test creates and deletes accounts.')
}

const PORT = 4174
const SITE = 'dist-e2e-server'

export default defineConfig({
  testDir: 'tests/e2e-server',
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  timeout: 120_000,
  expect: { timeout: 20_000 },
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
    env: { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key, VITE_SUPABASE_ANON_KEY: '' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
