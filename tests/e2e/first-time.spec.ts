/**
 * The front door, in a real phone browser: what a driver meets the first time the app opens.
 *
 * The screen tests (tests/ui/front-door.test.tsx) hold every light and every line of advice
 * to the health-content folder. These check what only a real phone browser can show:
 *   - the way in is on the welcome screen without scrolling, even on a small phone
 *   - the 2-minute check runs from the first tap to the Today screen
 *   - nothing from it is kept on the phone until the driver taps Save, and then only what the screen said
 *   - it is still there after the app is closed and opened again, and gone after leaving the demo
 */
import { expect, test, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { agree, answerStartingCheck, goTo, keptRows, park, pickWeek, reopen, setUp, SNORE_ROW_FIELDS, startAsNew, storesOnPhone, todayHeading, todayTasks, welcomeMainButton, words } from './helpers.ts'

const f = appSettings.features
const door = content.frontDoor
const goalName = (id: 'sleep' | 'heart') => door.goals.find((g) => g.id === id)!.name
const program = (id: string) => content.programs.items.find((p) => p.id === id)!
/** The starting checks on offer. One that is switched off in app.settings.ts is left out. */
const startingChecks = door.starting.order.filter((id) => id !== 'snore' || f.snoreCheck)
const LIGHT_WORDS = new RegExp(['green', 'amber', 'red', 'none'].map((light) => words(`body.light.${light}`)).join('|'))

/** One of the two tiles under "Where you stand" on Today: a button that starts with the goal's name and says how its light stands. */
function tile(page: Page, id: 'sleep' | 'heart') {
  return page.getByRole('button', { name: new RegExp(`^${goalName(id)}`) }).filter({ hasText: LIGHT_WORDS })
}

/** What the visitor's answers have left on the phone. */
async function kept(page: Page): Promise<{ sleep: unknown[]; snore: unknown[] }> {
  const sleep = (await keptRows(page, 'bodyEntries')).filter((row) => row.measure === 'sleep' && !row.deleted).map((row) => row.value)
  const snore = (await keptRows(page, 'snoreChecks')).filter((row) => !row.deleted).map((row) => row.outcome)
  return { sleep, snore }
}

test.describe('The welcome screen', () => {
  test('says what the app is for, and the way in is on the screen without scrolling', async ({ page }) => {
    await page.goto('./')
    await park(page)
    await expect(page.getByRole('heading', { level: 1, name: appSettings.name })).toBeVisible()
    await expect(page.getByText(appSettings.tagline)).toBeVisible()
    await expect(page.getByText(words('auth.welcomeText'))).toBeVisible()

    const wayIn = page.getByRole('button', { name: welcomeMainButton() })
    const madeUpDriver = page.getByRole('button', { name: words('auth.tryDemo') })
    await expect(wayIn).toBeInViewport({ ratio: 1 })
    await expect(madeUpDriver).toBeInViewport({ ratio: 1 })
    // Still true on a small phone: the buttons stay put and the words above them scroll.
    await page.setViewportSize({ width: 360, height: 600 })
    await expect(wayIn).toBeInViewport({ ratio: 1 })
    await expect(madeUpDriver).toBeInViewport({ ratio: 1 })

    // The demo has no accounts, so it does not offer any.
    await expect(page.getByRole('button', { name: words('auth.createAccount') })).toHaveCount(0)
    await expect(page.getByRole('button', { name: words('auth.signIn') })).toHaveCount(0)
    // The strip does not say "fake data" above a button that asks for the visitor's own answers.
    if (appSettings.demoBuild) await expect(page.getByText(words(f.demoFreshStart ? 'common.demoStripWelcome' : 'common.demoStrip'), { exact: true })).toBeVisible()
  })
})

test.describe('The 2-minute check, as a visitor to the demo', () => {
  test.skip(!f.demoFreshStart || !f.startingCheck, 'Starting as a new driver, or the starting check, is switched off in app.settings.ts')

  test('goes from the first tap to Today, and keeps nothing until the driver taps Save', async ({ page }) => {
    await startAsNew(page)
    // Before anything is asked: this is a demo, and what is entered stays on this phone.
    await expect(page.getByText(words('auth.demoFreshWarning'))).toBeVisible()
    await expect(page.getByText(words('privacy.whereDemo'))).toBeVisible()
    await expect(page.getByRole('button', { name: words('onboarding.consent.continue') })).toBeDisabled()
    await agree(page)

    // Day shifts, a 5-hour sleep, and "yes" to the first snore question only.
    await pickWeek(page, 'day')
    await answerStartingCheck(page, { sleepHours: 5, snoreYesTo: [content.snoreCheck.questions[0].id] })

    // "Where you stand": one part for each goal, and a plain line that nothing is saved yet.
    const sleep = page.getByRole('region', { name: goalName('sleep') })
    await expect(sleep.getByText(words('onboarding.check.aboutHours_other', { count: 5 }))).toBeVisible()
    await expect(sleep.getByText(door.report.oneSleep)).toBeVisible()
    await expect(page.getByRole('region', { name: goalName('heart') }).getByText(door.report.heartLead)).toBeVisible()
    await expect(page.getByText(door.report.saveNote)).toBeVisible()
    // It never names a condition as the driver's own.
    await expect(page.locator('main')).not.toContainText(/you have sleep apnoea/i)
    expect(await kept(page)).toEqual({ sleep: [], snore: [] })

    await page.getByRole('button', { name: words('onboarding.check.save'), exact: true }).click()

    // One program is suggested, with the others a tap away. A short last sleep suggests the sleep program.
    const choices = page.getByRole('radiogroup', { name: door.plan.title })
    await expect(choices.getByRole('radio')).toHaveCount(1)
    await expect(choices.getByRole('radio', { name: new RegExp(program('sleep-first').name) })).toBeChecked()
    await page.getByRole('button', { name: words('onboarding.program.start'), exact: true }).click()
    await expect(todayHeading(page)).toBeVisible()

    // Today: the strip no longer says "fake data", and the two lights show what was just entered.
    await expect(page.getByText(words('common.demoStripFresh'), { exact: true })).toBeVisible()
    await expect(page.getByText(words('common.demoStrip'), { exact: true })).toHaveCount(0)
    if (f.whereYouStand) {
      await expect(tile(page, 'sleep')).toContainText(words('body.light.red'))
      await expect(tile(page, 'heart')).toContainText(words('body.light.none'))
    }
    // One starting check is asked for at a time. The ones just answered are counted as done.
    const done = f.snoreCheck ? 2 : 1
    const starting = page.getByRole('region', { name: door.starting.title })
    await expect(starting.getByText(words('today.starting.count', { done, total: startingChecks.length }), { exact: true })).toBeVisible()
    await expect(starting.getByRole('button', { name: words('common.notNow') })).toHaveCount(1)
    await expect(todayTasks(page)).toHaveCount(3)
    if (f.pitStop) await expect(page.getByRole('button', { name: words('today.pitStop.start') })).toBeVisible()

    // On the phone: one sleep, and one snore result that holds no answers, only which result it was.
    expect((await kept(page)).sleep).toEqual([5])
    const snoreRows = await keptRows(page, 'snoreChecks')
    expect(snoreRows).toHaveLength(f.snoreCheck ? 1 : 0)
    for (const row of snoreRows) expect(Object.keys(row).sort()).toEqual([...SNORE_ROW_FIELDS].sort())

    // Closing the app and opening it again loses none of it.
    await reopen(page)
    await expect(todayHeading(page)).toBeVisible()
    await expect(page.getByText(words('common.demoStripFresh'), { exact: true })).toBeVisible()
    await expect(starting.getByText(words('today.starting.count', { done, total: startingChecks.length }), { exact: true })).toBeVisible()
    if (f.whereYouStand) await expect(tile(page, 'sleep')).toContainText(words('body.light.red'))
    expect((await kept(page)).sleep).toEqual([5])
  })

  test('"Don\'t save" keeps nothing on the phone', async ({ page }) => {
    await startAsNew(page)
    await agree(page)
    await pickWeek(page, 'longhaul')
    await answerStartingCheck(page, { sleepHours: 4, snoreYesTo: content.snoreCheck.questions.map((q) => q.id) })
    await page.getByRole('button', { name: words('onboarding.check.dontSave') }).click()
    await page.getByRole('button', { name: words('onboarding.program.start'), exact: true }).click()
    await expect(todayHeading(page)).toBeVisible()

    expect(await kept(page)).toEqual({ sleep: [], snore: [] })
    const starting = page.getByRole('region', { name: door.starting.title })
    await expect(starting.getByText(words('today.starting.count', { done: 0, total: startingChecks.length }), { exact: true })).toBeVisible()
    if (f.whereYouStand) await expect(tile(page, 'sleep')).toContainText(words('body.light.none'))
  })

  test('leaving the demo wipes what the visitor entered', async ({ page }) => {
    await startAsNew(page)
    await agree(page)
    await setUp(page, { roster: 'night', sleepHours: 6, snoreYesTo: [] })
    expect((await kept(page)).sleep).toEqual([6])

    await goTo(page, '/settings')
    await expect(page.getByText(words('settings.demoFreshText'))).toBeVisible()
    await page.getByRole('button', { name: words('settings.demoLeave') }).click()
    await expect(page.getByRole('button', { name: welcomeMainButton() })).toBeVisible()
    expect((await storesOnPhone(page)).filter((name) => name.startsWith('truckie-'))).toEqual([])

    // The back button does not bring it back.
    await page.goBack()
    await expect(page.getByRole('button', { name: welcomeMainButton() })).toBeVisible()
    await expect(todayHeading(page)).toHaveCount(0)
  })
})
