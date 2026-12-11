/**
 * The front door, in a real phone browser: what a driver meets the first time the app opens.
 *
 * The screen tests (tests/ui/front-door.test.tsx) hold every light and every line of advice
 * to the health-content folder. These check what only a real phone browser can show:
 *   - the way in is on the welcome screen without scrolling, even on a small phone
 *   - the 2-minute check runs from the first tap to the Today screen
 *   - nothing from it is kept on the phone until the driver taps Save, and then only what the screen said
 *   - on the first Today the next check has the one main button, on the first screen
 *   - it is still there after the app is closed and opened again, and gone after leaving the demo
 */
import { expect, test, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { agree, answerStartingCheck, dayCount, expectOnFirstScreen, goalName, goTo, gpReminder, keptRows, lightRow, lightsBox, mainButtons, nextCheckCard, nextStepCard, oneMore, openTab, park, pickWeek, reopen, setUp, SNORE_ROW_FIELDS, standRow, startAsNew, startProgram, storesOnPhone, todayHeading, todayTasks, welcomeMainButton, words, type GoalId } from './helpers.ts'

const f = appSettings.features
const door = content.frontDoor
const goal = (id: GoalId) => door.goals.find((g) => g.id === id)!
const program = (id: string) => content.programs.items.find((p) => p.id === id)!
/** The lights whose checks are still to come after the first check, as "Where you stand" names them: "Diabetes risk and Blood pressure". */
const restName = new Intl.ListFormat('en-AU', { style: 'long', type: 'conjunction' }).format(door.goals.filter((g) => g.id !== 'sleep').map((g) => g.name))
/** "1 of 3 done": the count beside "Your three checks" on Today. */
const checksDone = (done: number) => words('today.steps.count', { done, total: door.goals.length })

/** The line beside a goal's name on Body check. It says how the goal's light stands. */
function goalLight(page: Page, id: GoalId) {
  return page.getByRole('region', { name: goalName(id), exact: true }).getByRole('heading', { level: 2, name: goalName(id), exact: true }).locator('xpath=..')
}

/** With the three lights switched off: the check Today offers as its one other thing, under "Your next check". */
function nextCheck(page: Page, check: string) {
  return oneMore(page).filter({ hasText: door.starting.title }).getByRole('heading', { level: 3, name: check, exact: true })
}

/** What the visitor's answers have left on the phone. */
async function kept(page: Page): Promise<{ sleep: unknown[]; snore: unknown[] }> {
  const sleep = (await keptRows(page, 'bodyEntries')).filter((row) => row.measure === 'sleep' && !row.deleted).map((row) => row.value)
  const snore = (await keptRows(page, 'snoreChecks')).filter((row) => !row.deleted).map((row) => row.outcome)
  return { sleep, snore }
}

/** The program the app started, as the phone has it. */
async function programOnPhone(page: Page): Promise<unknown[]> {
  return (await keptRows(page, 'settings')).map((row) => row.programId)
}

/**
 * The first Today with the three lights, after a 5-hour sleep and one "yes" on the snore check:
 * the Sleep light is on, the other two checks are still to do, and the next one has the main button.
 */
async function firstTodayWithThreeLights(page: Page): Promise<void> {
  // Sleep has had its checks, so it is one of three done, and its light says so in words.
  await expect(lightsBox(page, false).getByText(checksDone(1), { exact: true })).toBeVisible()
  await expect(lightRow(page, 'sleep')).toContainText(words('body.light.red'))
  for (const id of ['diabetes', 'bp'] as const) await expect(lightRow(page, id)).toContainText(words('today.three.notChecked'))

  // The next check is opened up with the screen's ONE main button, and that button is on the first screen.
  const card = nextCheckCard(page, 'diabetes')
  await expect(card.getByText(goal('diabetes').check.text)).toBeVisible()
  await expect(card).toContainText(words('today.steps.minutes_other', { count: goal('diabetes').check.minutes }))
  await expect(mainButtons(page)).toHaveText([words('common.start')])
  await expect(card.locator('button.bg-brand')).toHaveCount(1)
  await expectOnFirstScreen(page, mainButtons(page).first(), 'the main button')

  // The snore answer said "see your GP". That is not urgent, so it waits as one row straight under the lights.
  if (f.snoreCheck && f.gpList) {
    const reminder = gpReminder(page)
    await expect(reminder).toContainText(content.followUp.topics.find((t) => t.id === 'snore')!.name)
    await expect(reminder.getByRole('button')).toHaveCount(1)
    const [lights, row, check] = await Promise.all([lightsBox(page, false).boundingBox(), reminder.boundingBox(), card.boundingBox()])
    expect(lights!.y + lights!.height).toBeLessThanOrEqual(row!.y)
    expect(row!.y + row!.height).toBeLessThanOrEqual(check!.y)
  }
  // No change is asked for while a first check is waiting, and the day's list is one tap away, not on this screen.
  await expect(todayTasks(page)).toHaveCount(0)

  // One check at a time. "Not now" puts off this one only: its light stays in the box, and the next check takes the card.
  await card.getByRole('button', { name: words('common.notNow'), exact: true }).click()
  await expect(nextCheckCard(page, 'diabetes')).toHaveCount(0)
  await expect(nextCheckCard(page, 'bp').getByText(goal('bp').check.text)).toBeVisible()
  // Not every driver can get to a blood pressure machine, and the card says what to do about that.
  await expect(nextCheckCard(page, 'bp').getByText(content.longHaul.service.noGear)).toBeVisible()
  await expect(lightRow(page, 'diabetes')).toContainText(words('today.three.notChecked'))
  await expect(mainButtons(page)).toHaveText([words('common.start')])
  await expectOnFirstScreen(page, mainButtons(page).first(), 'the main button on the blood pressure card')
}

/** The first Today with the three lights switched off: the day starts at step 1, with one other thing under it. Gives back the check on offer. */
async function firstTodayWithTheDayList(page: Page): Promise<string> {
  await expect(page.getByText(words('today.firstDay'), { exact: true })).toBeVisible()
  await expect(todayTasks(page)).toHaveCount(3)
  await expect(dayCount(page, 0)).toBeVisible()
  if (f.pitStop) {
    // Step 1 is opened up, on the screen without scrolling, and it holds the only main button.
    await expect(nextStepCard(page, 'checkin').getByRole('button', { name: words('common.start'), exact: true })).toBeInViewport({ ratio: 1 })
    await expect(mainButtons(page)).toHaveCount(1)
  }
  // One other thing is offered at a time. The snore answer said "see your GP", so that reminder comes first.
  if (f.snoreCheck && f.gpList) {
    await expect(oneMore(page).getByRole('button', { name: words('gp.open') })).toBeVisible()
    await expect(oneMore(page)).toHaveCount(1)
    await oneMore(page).getByRole('button', { name: words('common.notNow') }).click()
  }
  // Then one check at a time. The two just answered are done, so the next in line is on offer.
  const next = f.snoreCheck ? words('body.measure.diabetes') : content.snoreCheck.name
  await expect(nextCheck(page, next)).toBeVisible()
  await expect(oneMore(page)).toHaveCount(1)
  await expect(oneMore(page).getByRole('button', { name: words('common.notNow') })).toHaveCount(1)
  // Whatever is on offer, step 1 keeps the one main button.
  await expect(mainButtons(page)).toHaveCount(1)
  if (f.whereYouStand) {
    // The lights show what was just entered, in one quiet row.
    await expect(standRow(page)).toContainText(words('body.light.red'))
    await expect(standRow(page)).toContainText(words('body.light.none'))
    await expect(mainButtons(page)).toHaveCount(1)
  }
  return next
}

test.describe('The welcome screen', () => {
  test('says what the app is for, and the way in is on the screen without scrolling', async ({ page }) => {
    await page.goto('./')
    await park(page)
    await expect(page.getByRole('heading', { level: 1, name: appSettings.name })).toBeVisible()
    await expect(page.getByText(appSettings.tagline)).toBeVisible()
    await expect(page.getByText(words(f.threeRisks ? 'auth.welcomeTextThree' : 'auth.welcomeText'))).toBeVisible()
    // With the three lights, the app in three lines: three checks, three lights, one small change.
    if (f.threeRisks) for (const step of ['checks', 'lights', 'change']) await expect(page.getByText(words(`auth.how.three.${step}.title`), { exact: true })).toBeVisible()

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

    // "Where you stand": the Sleep light from those answers, the checks still to come, and a plain line that nothing is saved yet.
    const sleep = page.getByRole('region', { name: goalName('sleep'), exact: true })
    await expect(sleep.getByText(words('onboarding.check.aboutHours_other', { count: 5 }))).toBeVisible()
    await expect(sleep.getByText(door.report.oneSleep)).toBeVisible()
    const rest = page.getByRole('region', { name: restName, exact: true })
    await expect(rest.getByText(door.report.restLead)).toBeVisible()
    for (const other of door.goals.filter((g) => g.id !== 'sleep')) await expect(rest.getByText(other.check.text)).toBeVisible()
    await expect(page.getByText(door.report.saveNote)).toBeVisible()
    // It never names a condition as the driver's own.
    await expect(page.locator('main')).not.toContainText(/you have sleep apnoea/i)
    expect(await kept(page)).toEqual({ sleep: [], snore: [] })

    await page.getByRole('button', { name: words('onboarding.check.save'), exact: true }).click()

    if (!f.threeRisks) {
      // One program is suggested, with the others a tap away. A short last sleep suggests the sleep program.
      const choices = page.getByRole('radiogroup', { name: door.plan.title })
      await expect(choices.getByRole('radio')).toHaveCount(1)
      await expect(choices.getByRole('radio', { name: new RegExp(program('sleep-first').name) })).toBeChecked()
    }
    // With the three lights there is no program to pick: the app starts the one that fits, and set-up ends here.
    await startProgram(page)
    expect(await programOnPhone(page)).toEqual(['sleep-first'])

    // Today: the strip no longer says "fake data".
    await expect(page.getByText(words('common.demoStripFresh'), { exact: true })).toBeVisible()
    await expect(page.getByText(words('common.demoStrip'), { exact: true })).toHaveCount(0)
    const offered = f.threeRisks ? await firstTodayWithThreeLights(page).then(() => null) : await firstTodayWithTheDayList(page)

    // On the phone: one sleep, and one snore result that holds no answers, only which result it was.
    expect((await kept(page)).sleep).toEqual([5])
    const snoreRows = await keptRows(page, 'snoreChecks')
    expect(snoreRows).toHaveLength(f.snoreCheck ? 1 : 0)
    for (const row of snoreRows) expect(Object.keys(row).sort()).toEqual([...SNORE_ROW_FIELDS].sort())

    // Body check shows the same lights, one group for each.
    if (f.whereYouStand) {
      await openTab(page, 'body')
      await expect(goalLight(page, 'sleep')).toContainText(words('body.light.red'))
      for (const id of ['diabetes', 'bp'] as const) await expect(goalLight(page, id)).toContainText(words('body.light.none'))
      await openTab(page, 'today')
    }

    // Closing the app and opening it again loses none of it: not the answers, and not what was put off.
    await reopen(page)
    await expect(todayHeading(page)).toBeVisible()
    await expect(page.getByText(words('common.demoStripFresh'), { exact: true })).toBeVisible()
    if (offered === null) {
      await expect(nextCheckCard(page, 'bp')).toBeVisible()
      await expect(nextCheckCard(page, 'diabetes')).toHaveCount(0)
      await expect(lightRow(page, 'sleep')).toContainText(words('body.light.red'))
    } else await expect(nextCheck(page, offered)).toBeVisible()
    expect((await kept(page)).sleep).toEqual([5])
    if (f.whereYouStand) {
      await openTab(page, 'body')
      await expect(goalLight(page, 'sleep')).toContainText(words('body.light.red'))
    }
  })

  test('"Don\'t save" keeps nothing on the phone', async ({ page }) => {
    await startAsNew(page)
    await agree(page)
    await pickWeek(page, 'longhaul')
    await answerStartingCheck(page, { sleepHours: 4, snoreYesTo: content.snoreCheck.questions.map((q) => q.id) })
    await page.getByRole('button', { name: words('onboarding.check.dontSave') }).click()
    await startProgram(page)

    expect(await kept(page)).toEqual({ sleep: [], snore: [] })
    // The short sleep was not kept, so the first program does not lean on it.
    expect(await programOnPhone(page)).toEqual(['kickstart'])
    // Nothing was kept, so the first check in line is the one on offer.
    if (f.threeRisks) {
      await expect(nextCheckCard(page, 'sleep').getByText(goal('sleep').check.text)).toBeVisible()
      await expect(lightsBox(page, false).getByText(checksDone(0), { exact: true })).toBeVisible()
      for (const g of door.goals) await expect(lightRow(page, g.id)).toContainText(words('today.three.notChecked'))
      await expect(gpReminder(page)).toHaveCount(0)
    } else await expect(nextCheck(page, words('body.measure.sleep'))).toBeVisible()
    if (f.whereYouStand) {
      await openTab(page, 'body')
      await expect(goalLight(page, 'sleep')).toContainText(words('body.light.none'))
    }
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
