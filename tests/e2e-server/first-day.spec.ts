/**
 * A made-up driver's first day, in a real phone-sized browser, against a real local Supabase:
 * sign up, access code, consent, a ticked task, a check-in and today's tick on the one change
 * that all reach the server, the same account on a second phone, the AI coach function called
 * from the browser, download, and delete.
 *
 * The AI key on this local server is made up and its AI address is a dead end, so no AI
 * service is ever reached. The test checks that the request gets as far as that.
 */
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { devices, expect, test, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { backToToday, changeCard, checkinChip, checkinQuestion, closeStep, dayCount, goTo, keptRows, openCheckin, openDay, openTab, park, pointsFor, pointsOnToday, setUp, todayDrawn, todayHeading, todayTasks, words } from '../e2e/helpers.ts'

const SERVER = process.env.TRUCKIE_TEST_SUPABASE_URL!
const PUBLIC_KEY = process.env.TRUCKIE_TEST_SUPABASE_KEY!
const SECRET_KEY = process.env.TRUCKIE_TEST_SUPABASE_SECRET_KEY!
const quiet = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }

/** All made up for this run. */
const ACCESS_CODE = `BROWSER-TEST-${randomUUID().slice(0, 8).toUpperCase()}`
const EMAIL = `${randomUUID()}@example.test`
const PASSWORD = 'made-up-password-123'
const NAME = 'Test Driver'
/** With the three lights switched on, the day has one more tap in it: today's tick on the one change. */
const THREE_LIGHTS = appSettings.features.threeRisks
/** The points the day's taps earn: one small task, one check-in answer and, with the three lights, one tick on the one change. */
const POINTS = pointsFor('task') + pointsFor('checkin') + (THREE_LIGHTS ? pointsFor('habit') : 0)

let asDriver: SupabaseClient | null = null
let driverId = ''

/** What the server holds for this driver, read the way their own phone would (so the row locks apply). */
async function serverRows(table: string, columns: string): Promise<Record<string, unknown>[]> {
  if (!asDriver) {
    const client = createClient(SERVER, PUBLIC_KEY, quiet)
    const { data, error } = await client.auth.signInWithPassword({ email: EMAIL, password: PASSWORD })
    if (error || !data.user) throw new Error(`Could not sign in to read the server: ${error?.message ?? 'no account'}`)
    asDriver = client
    driverId = data.user.id
  }
  const { data, error } = await asDriver.from(table).select(columns)
  if (error) throw new Error(`Could not read ${table}: ${error.message}`)
  return (data ?? []) as unknown as Record<string, unknown>[]
}

/** Waits until the server holds exactly these rows (saving happens a moment after the tap). */
async function expectOnServer(table: string, columns: string, rows: Record<string, unknown>[]): Promise<void> {
  await expect.poll(() => serverRows(table, columns), { message: `rows in ${table} on the server`, timeout: 30_000 }).toEqual(rows)
}

/** Presses "Save now" on the settings screen. */
async function saveNow(page: Page): Promise<void> {
  await goTo(page, '/settings')
  await page.getByRole('button', { name: words('settings.syncNow') }).click()
}

/** How many rows the database holds for this account, counted with full access (no row locks in the way). */
async function rowsLeftInDatabase(): Promise<Record<string, number>> {
  const { default: pg } = await import('pg')
  const database = new pg.Client({ connectionString: process.env.TRUCKIE_TEST_DATABASE_URL })
  await database.connect()
  try {
    const left: Record<string, number> = {}
    const tables = await database.query<{ table_name: string }>(
      `select table_name from information_schema.columns where table_schema = 'public' and column_name = 'user_id' order by table_name`,
    )
    for (const { table_name } of tables.rows) {
      const count = await database.query<{ n: string }>(`select count(*) as n from public.${JSON.stringify(table_name)} where user_id = $1`, [driverId])
      left[table_name] = Number(count.rows[0]!.n)
    }
    const accounts = await database.query<{ n: string }>(`select count(*) as n from auth.users where id = $1 or email = $2`, [driverId, EMAIL])
    left['the sign-in account'] = Number(accounts.rows[0]!.n)
    return left
  } finally {
    await database.end()
  }
}

test.beforeAll(async () => {
  const server = createClient(SERVER, SECRET_KEY, quiet)
  const { error } = await server.rpc('admin_upsert_access_code', { p_code: ACCESS_CODE, p_kind: 'driver', p_label: 'browser test', p_max_uses: 5, p_expires_at: null })
  if (error) throw new Error(`Test setup: could not create the access code (${error.message})`)
})

test('a new driver signs up, saves to the server, sees it on a second phone, then deletes everything', async ({ page, browser, baseURL }) => {
  await test.step('sign up with an email and password', async () => {
    await page.goto('./')
    await park(page)
    await page.getByRole('button', { name: words('auth.createAccount') }).click()
    await page.getByLabel(words('auth.name')).fill(NAME)
    await page.getByLabel(words('auth.email')).fill(EMAIL)
    await page.getByLabel(words('auth.password')).fill(PASSWORD)
    await page.getByRole('button', { name: words('auth.createAccount') }).click()
    await expect(page.getByRole('heading', { name: words('auth.codeTitle') })).toBeVisible()
  })

  await test.step('a wrong access code is refused, the right one lets them in', async () => {
    await page.getByLabel(words('auth.codeLabel')).fill('NOT-THE-CODE-123')
    await page.getByRole('button', { name: words('common.continue') }).click()
    await expect(page.getByRole('alert')).toHaveText(words('auth.codeWrong'))
    await page.getByLabel(words('auth.codeLabel')).fill(ACCESS_CODE)
    await page.getByRole('button', { name: words('common.continue') }).click()
    await expect(page.getByRole('heading', { name: words('onboarding.consent.title') })).toBeVisible()
  })

  await test.step('nothing is kept until they agree', async () => {
    expect(await serverRows('consents', 'kind, granted')).toEqual([])
    const agreeButton = page.getByRole('button', { name: words('onboarding.consent.continue') })
    await expect(agreeButton).toBeDisabled()
    await page.getByRole('switch', { name: words('onboarding.consent.adult') }).click()
    await page.getByRole('switch', { name: words('onboarding.consent.agree') }).click()
    await agreeButton.click()
    // The rest of set-up: night shifts, the starting check skipped, and the program that fits
    // (with the three lights the app starts it without asking).
    // (The ordinary phone-browser tests cover the starting check's answers. Skipped, it adds no points here.)
    await setUp(page, { roster: 'night' })
    await expect(todayHeading(page)).toBeVisible()
    await expect(page.getByText(words('today.greeting', { name: NAME }))).toBeVisible()
  })

  await test.step('a ticked task, a check-in and today\'s tick on the one change reach the server, with their points', async () => {
    // The day's list is one tap from Today when the three lights are switched on.
    await openDay(page)
    await todayTasks(page).first().click()
    await expect(todayTasks(page).first()).toHaveAttribute('aria-pressed', 'true')
    await expect(dayCount(page, 1)).toBeVisible()
    // The small things are listed in the order of a shift, so the first one on the screen is not
    // always the first of the program's three. The phone knows which one it was.
    const ticked = (await keptRows(page, 'taskDone')).filter((row) => row.done === true)
    expect(ticked).toHaveLength(1)
    const slot = ticked[0]!.slot
    // The check-in is step 1 of the day, and shows one question at a time, so the helpers
    // open it and tap the area first. They are the same helpers the ordinary phone-browser tests
    // use, so a change to the check-in is caught there too.
    const mind = content.checkins.items.find((i) => i.area === 'mind')!
    const mindName = content.areas.items.find((a) => a.id === 'mind')!.name
    await openCheckin(page)
    const question = await checkinQuestion(page, mindName, mind.question)
    await question.getByRole('button').nth(2).click()
    await expect(checkinChip(page, mindName)).toHaveAccessibleName(words('today.checkin.chip', { area: mindName, answer: mind.options[3] }))
    await closeStep(page)
    await backToToday(page)
    await expect.poll(() => pointsOnToday(page)).toBe(pointsFor('task') + pointsFor('checkin'))

    // With the three lights: pick the one change the app suggests, and tick it for today.
    let change: unknown = null
    if (THREE_LIGHTS) {
      await todayDrawn(page)
      await changeCard(page).getByRole('button', { name: new RegExp(`^${words('change.pickRow')}`) }).click()
      await expect(page.getByRole('radiogroup', { name: words('change.chooseTitle') })).toBeVisible()
      await page.getByRole('button', { name: words('change.start'), exact: true }).click()
      await expect(todayHeading(page)).toBeVisible()
      await changeCard(page).getByRole('button', { name: words('change.tick'), exact: true }).click()
      await expect(changeCard(page).getByText(words('change.ticked'), { exact: true })).toBeVisible()
      const switchedOn = (await keptRows(page, 'habits')).filter((row) => row.active === true)
      expect(switchedOn).toHaveLength(1)
      change = switchedOn[0]!.habitKey
      await expect.poll(() => pointsOnToday(page)).toBe(POINTS)
    }
    await saveNow(page)

    await expectOnServer('profiles', 'display_name', [{ display_name: NAME }])
    await expectOnServer('consents', 'kind, granted', [{ kind: 'core', granted: true }])
    await expectOnServer('task_done', 'slot, done', [{ slot, done: true }])
    await expectOnServer('checkins', 'area, value', [{ area: 'mind', value: 3 }])
    // The one change is kept as one habit, switched on, with one tick for today.
    await expectOnServer('habits', 'habit_key, active', THREE_LIGHTS ? [{ habit_key: change, active: true }] : [])
    await expectOnServer('habit_logs', 'habit_key, done', THREE_LIGHTS ? [{ habit_key: change, done: true }] : [])
    // The server works the points out for itself, and gets the same answer as the phone.
    await expect
      .poll(async () => (await serverRows('points_ledger', 'points')).reduce((sum, row) => sum + Number(row.points), 0), { timeout: 30_000 })
      .toBe(POINTS)
    await expect(page.getByText(words('settings.syncDone')).first()).toBeVisible()
  })

  await test.step('the same account on a second phone shows the same day', async () => {
    const second = await browser.newContext({ ...devices['Pixel 7'], locale: 'en-AU', timezoneId: 'Australia/Sydney', baseURL })
    const phone = await second.newPage()
    await phone.goto('./')
    await park(phone)
    await phone.getByRole('button', { name: words('auth.signIn') }).click()
    await phone.getByLabel(words('auth.email')).fill(EMAIL)
    await phone.getByLabel(words('auth.password')).fill(PASSWORD)
    await phone.getByRole('button', { name: words('auth.signIn') }).click()
    // No access code and no set-up questions the second time: it all comes down from the server.
    await expect(todayHeading(phone)).toBeVisible()
    await expect.poll(() => pointsOnToday(phone)).toBe(POINTS)
    if (THREE_LIGHTS) await expect(changeCard(phone).getByText(words('change.ticked'), { exact: true })).toBeVisible()
    await openDay(phone)
    await expect(todayTasks(phone).first()).toHaveAttribute('aria-pressed', 'true')
    await second.close()
  })

  await test.step('the browser is allowed to call the AI coach function, and the server checks consent first', async () => {
    const ai = content.aiCoach
    await openTab(page, 'coach')
    await page.getByRole('button', { name: words('coach.ai.turnOn') }).click()
    await expect(page.getByLabel(words('coach.ai.inputLabel'))).toBeVisible()
    await saveNow(page)
    await expect.poll(() => serverRows('consents', 'kind, granted'), { timeout: 30_000 }).toContainEqual({ kind: 'ai_basic', granted: true })

    await openTab(page, 'coach')
    const answered = page.waitForResponse((r) => r.url().includes('/functions/v1/ai-coach') && r.request().method() === 'POST')
    await page.getByLabel(words('coach.ai.inputLabel')).fill('What is a good snack for a night shift?')
    await page.getByRole('button', { name: words('coach.send') }).click()
    const response = await answered
    // 502 = the function ran, found the driver's consent, and could not reach the (made-up) AI address.
    // A browser that was not allowed to call it would never get an answer to read at all.
    expect(response.status()).toBe(502)
    expect(await response.json()).toEqual({ error: 'ai_unavailable' })
    expect(response.request().url()).toContain('forceFunctionRegion=ap-southeast-2')
    await expect(page.getByRole('alert').filter({ hasText: ai.errorMessage })).toBeVisible()
    // Nothing from the failed try is kept in the chat on the server.
    expect(await serverRows('ai_messages', 'role')).toEqual([])
  })

  await test.step('"Download my information" includes the copy held on the server', async () => {
    await goTo(page, '/settings/privacy')
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: words('privacy.download') }).click()])
    const saved = JSON.parse(readFileSync(await download.path(), 'utf8')) as { app: string; serverCopyNote: string; serverCopy: { account?: { email?: string } } | null }
    expect(saved.app).toBe(appSettings.name)
    expect(saved.serverCopyNote).toBe(words('privacy.exportServerIncluded'))
    expect(saved.serverCopy?.account?.email).toBe(EMAIL)
  })

  await test.step('"Delete my account" removes the account and everything in it', async () => {
    await page.getByRole('button', { name: words('privacy.delete') }).click()
    await page.getByRole('button', { name: words('privacy.deleteYes') }).click()
    await expect(page.getByRole('button', { name: words('auth.tryDemo') })).toBeVisible()

    // The account is gone: signing in again does not work.
    await page.getByRole('button', { name: words('auth.signIn') }).click()
    await page.getByLabel(words('auth.email')).fill(EMAIL)
    await page.getByLabel(words('auth.password')).fill(PASSWORD)
    await page.getByRole('button', { name: words('auth.signIn') }).click()
    await expect(page.getByRole('alert')).toHaveText(words('auth.errors.invalid_credentials'))

    // And nothing is left behind: not the sign-in account, and not one row in any table.
    const left = await rowsLeftInDatabase()
    expect(Object.keys(left).length).toBeGreaterThan(10)
    expect(Object.entries(left).filter(([, rows]) => rows > 0)).toEqual([])
  })
})
