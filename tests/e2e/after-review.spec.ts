/**
 * The parts added after the evidence review, in a phone-sized browser: the snore check keeps
 * only its result, the GP list lays the visit out as numbered steps and remembers a visit after
 * the app is closed, Today offers one check at a time and remembers "Not now", and a reading
 * that needs a doctor puts a reminder where it cannot be missed.
 *
 * Where a reminder sits depends on the "threeRisks" switch in app.settings.ts, so those tests
 * come in two kinds: with the three lights, and with them switched off.
 */
import { expect, test, type Locator, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { agree, changeCard, enterDemo, expectOnFirstScreen, goTo, gpReminder, keptRows, lightRow, lightsBox, mainButtons, nextCheckCard, nextStepCard, oneMore, openTab, reopen, setUp, SNORE_ROW_FIELDS, startAsNew, todayDrawn, todayHeading, todayTasks, words, wordsPattern } from './helpers.ts'

const snore = content.snoreCheck
const gpList = content.followUp
const longHaul = content.longHaul
const f = appSettings.features

function safetyCard(action: string) {
  const id = (content.safety.actionCards as Record<string, string>)[action]
  return content.safety.cards.find((c) => c.id === id)!
}

/** With the three lights switched off: the heading of the one other thing Today is offering. */
const offered = (page: Page, title: string) => oneMore(page).getByRole('heading', { level: 3, name: title, exact: true })

/** The driver medical countdown on Today: "Driver medical due in 41 days". */
const medicalRow = (page: Page) => page.getByRole('button', { name: new RegExp(`^${words('medical.dueIn_other', { count: '\\d+' })}`) })

/** Adds a blood pressure reading on the blood pressure screen. */
async function addBloodPressure(page: Page, top: number, bottom: number): Promise<void> {
  await goTo(page, '/body/blood-pressure')
  await page.getByRole('button', { name: words('body.add.bp') }).click()
  const sheet = page.getByRole('dialog', { name: words('body.add.bp') })
  await sheet.getByLabel(words('body.systolicLong')).fill(String(top))
  await sheet.getByLabel(words('body.diastolicLong')).fill(String(bottom))
  await sheet.getByRole('button', { name: words('common.save') }).click()
  await expect(sheet).toHaveCount(0)
}

/** Checks that the first thing ends before the second starts, going down the screen. */
async function expectAbove(first: Locator, second: Locator): Promise<void> {
  const [a, b] = await Promise.all([first.boundingBox(), second.boundingBox()])
  expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y)
}

test.describe('After the evidence review', () => {
  test.skip(!f.snoreCheck || !f.gpList || !f.longHaul, 'These parts are switched off in app.settings.ts')

  test('the snore check keeps only its result, and puts snoring on the GP list', async ({ page }) => {
    // Someone who has not done the snore check yet. With the three lights the made-up driver has
    // every light checked, so this is a new driver who skipped the questions in set-up.
    test.skip(f.threeRisks && !f.demoFreshStart, 'Starting as a new driver is switched off in app.settings.ts')
    if (f.threeRisks) {
      await startAsNew(page)
      await agree(page)
      await setUp(page)
    } else await enterDemo(page)

    await openTab(page, 'body')
    await page.getByRole('button', { name: new RegExp(snore.name) }).click()
    await expect(page.getByRole('heading', { level: 1, name: snore.name })).toBeVisible()
    await page.getByRole('button', { name: words('snore.start') }).click()
    for (const question of snore.questions) {
      const group = page.getByRole('radiogroup', { name: question.text })
      await expect(group).toBeVisible()
      await group.getByRole('radio', { name: question.id === 'snore' ? snore.answers.yes : snore.answers.no, exact: true }).click()
    }

    const signs = snore.outcomes.find((o) => o.id === 'signs')!
    await expect(page.getByRole('heading', { level: 1, name: words('snore.resultTitle') })).toBeVisible()
    await expect(page.getByText(signs.title)).toBeVisible()
    await expect(page.getByRole('alert').filter({ hasText: safetyCard(signs.action).title })).toBeVisible()
    await expect(page.getByText(snore.notDiagnosis)).toBeVisible()
    // It never names a condition as the driver's own.
    await expect(page.locator('main')).not.toContainText(/you have sleep apnoea/i)
    expect(await keptRows(page, 'snoreChecks')).toEqual([])

    await page.getByRole('button', { name: words('snore.save') }).click()
    await expect(page.getByText(words('snore.savedNote'))).toBeVisible()
    const rows = await keptRows(page, 'snoreChecks')
    expect(rows).toHaveLength(1)
    expect(Object.keys(rows[0]!).sort()).toEqual([...SNORE_ROW_FIELDS].sort())
    expect(rows[0]!.outcome).toBe('signs')

    await page.getByRole('button', { name: words('gp.open') }).click()
    await expect(page.getByRole('heading', { level: 1, name: words('gp.title') })).toBeVisible()
    const topic = gpList.topics.find((t) => t.id === 'snore')!
    await expect(page.getByText(topic.ask)).toBeVisible()
    await expect(page.getByRole('button', { name: words('gp.booked') })).toBeVisible()

    // Closing the app and opening it again loses nothing.
    await reopen(page)
    await expect(page.getByText(topic.ask)).toBeVisible()
  })

  test('"I\'ve been" clears the GP list, and it is still clear after the app is closed', async ({ page }) => {
    await enterDemo(page)
    await goTo(page, '/gp-list')
    await expect(page.getByText(gpList.screen.booked, { exact: true })).toBeVisible()
    // The visit is laid out as four numbered steps. Step 1, booking, is done already.
    const steps = gpList.screen.steps
    await expect(page.getByRole('heading', { level: 2, name: steps.title })).toBeVisible()
    await expect(page.locator('main ol > li').getByRole('heading', { level: 3 })).toHaveText([steps.book, steps.numbers, gpList.screen.askTitle, steps.been])
    await expect(page.getByText(words('gp.bookedTag'), { exact: true })).toHaveCount(1)
    // So the one main button is the next thing to do: say when the visit has happened.
    await expect(mainButtons(page)).toHaveText([words('gp.seen')])
    const pointsBefore = (await keptRows(page, 'ledger')).length

    await page.getByRole('button', { name: words('gp.seen') }).click()
    await expect(page.getByText(gpList.screen.afterSeen)).toBeVisible()
    await expect(page.getByText(gpList.screen.empty)).toBeVisible()
    // Seeing a GP is not a game: no points for it.
    expect((await keptRows(page, 'ledger')).length).toBe(pointsBefore)

    await reopen(page)
    await expect(page.getByText(gpList.screen.empty)).toBeVisible()
    await expect(page.getByText(wordsPattern('gp.lastVisit'))).toBeVisible()
    await expect(page.getByText(words('gp.bookedTag'), { exact: true })).toHaveCount(0)
  })

  test('each coaching line is a button that rings the number shown', async ({ page }) => {
    test.skip(!f.phoneCoaching, 'Free phone coaching is switched off in app.settings.ts')
    await enterDemo(page)
    await goTo(page, '/phone-coaching')
    await expect(page.getByRole('heading', { level: 1, name: words('more.phoneCoaching.title') })).toBeVisible()
    for (const service of content.phoneCoaching.services) {
      const card = page.getByRole('listitem').filter({ hasText: service.place })
      await expect(card.getByRole('link', { name: words('about.call', { number: service.phone }) })).toHaveAttribute('href', `tel:${service.tel}`)
    }
  })
})

test.describe('Checks and GP reminders on Today, with the three lights', () => {
  test.skip(!f.threeRisks || !f.snoreCheck || !f.gpList || !f.longHaul, 'The three lights, or these parts, are switched off in app.settings.ts')

  test('offers one check at a time, remembers "Not now", and never hides a light that was put off', async ({ page }) => {
    test.skip(!f.demoFreshStart || !f.startingCheck, 'Starting as a new driver, or the starting check, is switched off in app.settings.ts')
    // A new driver who skipped every question in set-up: nothing is checked yet.
    await startAsNew(page)
    await agree(page)
    await setUp(page)
    await expect(lightsBox(page, false).getByText(words('today.steps.count', { done: 0, total: content.frontDoor.goals.length }), { exact: true })).toBeVisible()

    // One check is opened up, the first in line, and it holds the screen's one main button.
    const next = page.getByRole('region', { name: wordsPattern('today.three.nextCheck') })
    await expect(next).toHaveCount(1)
    await expect(nextCheckCard(page, 'sleep')).toBeVisible()
    await expect(mainButtons(page)).toHaveText([words('common.start')])

    // "Not now" puts off that one check, and the next one takes its place.
    await nextCheckCard(page, 'sleep').getByRole('button', { name: words('common.notNow'), exact: true }).click()
    await expect(nextCheckCard(page, 'diabetes')).toBeVisible()
    await expect(next).toHaveCount(1)
    await expect(mainButtons(page)).toHaveText([words('common.start')])
    // The check that was put off is not hidden: its row is still in the box, with no light yet.
    await expect(lightRow(page, 'sleep')).toContainText(words('today.three.notChecked'))

    // It does not come back when the app is closed and opened again.
    await reopen(page)
    await todayDrawn(page)
    await expect(nextCheckCard(page, 'diabetes')).toBeVisible()
    await expect(nextCheckCard(page, 'sleep')).toHaveCount(0)
    // And its row still opens the check, for a driver who is ready after all.
    await lightRow(page, 'sleep').click()
    await expect(page.getByRole('heading', { level: 1, name: words('body.measure.sleep'), exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: words('body.add.sleep') })).toBeVisible()
  })

  test('a change can be picked and ticked before any check is done, and the next check keeps the main button', async ({ page }) => {
    test.skip(!f.demoFreshStart || !f.startingCheck, 'Starting as a new driver, or the starting check, is switched off in app.settings.ts')
    await startAsNew(page)
    await agree(page)
    await setUp(page)
    // While a first check is waiting, the change is one quiet row. It opens the screen where one is picked.
    await changeCard(page).getByRole('button', { name: new RegExp(`^${words('change.pickRow')}`) }).click()
    await expect(page.getByRole('heading', { level: 1, name: content.oneChange.title, exact: true })).toBeVisible()
    const choices = page.getByRole('radiogroup', { name: words('change.chooseTitle') })
    // One is picked already, so starting takes one tap.
    await expect(choices.getByRole('radio', { checked: true })).toHaveCount(1)
    await page.getByRole('button', { name: words('change.start'), exact: true }).click()

    // Back on Today its tick is there, as a quiet button. The next check still has the one main button.
    await expect(todayHeading(page)).toBeVisible()
    await expect(mainButtons(page)).toHaveText([words('common.start')])
    await expect(nextCheckCard(page, 'sleep').locator('button.bg-brand')).toHaveCount(1)
    await changeCard(page).getByRole('button', { name: words('change.tick'), exact: true }).click()
    await expect(changeCard(page).getByText(words('change.ticked'), { exact: true })).toBeVisible()
    await expect(mainButtons(page)).toHaveText([words('common.start')])

    // One habit is switched on, with one tick for today, and it is all still there when the app is opened again.
    const switchedOn = (await keptRows(page, 'habits')).filter((row) => row.active === true)
    expect(switchedOn).toHaveLength(1)
    expect((await keptRows(page, 'habitLogs')).map((row) => [row.habitKey, row.done])).toEqual([[switchedOn[0]!.habitKey, true]])
    await reopen(page)
    await todayDrawn(page)
    await expect(changeCard(page).getByText(words('change.ticked'), { exact: true })).toBeVisible()
  })

  test('the driver medical countdown is a row of its own, with nothing to put it off', async ({ page }) => {
    await enterDemo(page)
    await todayDrawn(page)
    // The made-up driver's medical is coming up. Every light is checked and nothing is waiting, so no "Not now" is on the screen at all.
    await expect(medicalRow(page)).toBeVisible()
    await expect(page.getByRole('button', { name: words('common.notNow'), exact: true })).toHaveCount(0)
    // It is not the main button, and it is still there after the app is closed and opened again.
    await expect(mainButtons(page)).toHaveText([words('change.tick')])
    await reopen(page)
    await expect(todayHeading(page)).toBeVisible()
    await medicalRow(page).click()
    await expect(page.getByRole('heading', { level: 1, name: words('medical.title') })).toBeVisible()
  })

  test('a high reading puts "see your GP" straight under the lights, with the main button on the first screen', async ({ page }) => {
    await enterDemo(page)
    await addBloodPressure(page, 152, 94)

    await openTab(page, 'today')
    const reminder = gpReminder(page)
    await expect(reminder.getByRole('heading', { level: 3, name: safetyCard('gp').title, exact: true })).toBeVisible()
    await expect(reminder.getByText(gpList.topics.find((t) => t.id === 'bp')!.name)).toBeVisible()
    // Every first check is done, so the reminder holds the ONE main button: under the lights and above the change.
    await expect(mainButtons(page)).toHaveText([words('gp.open')])
    await expect(reminder.locator('button.bg-brand')).toHaveCount(1)
    await expectAbove(lightsBox(page), reminder)
    await expectAbove(reminder, changeCard(page))
    await expectOnFirstScreen(page, mainButtons(page).first(), 'the main button')
    // Today's tick is still on the screen, as a quiet button.
    await expect(changeCard(page).getByRole('button', { name: words('change.tick'), exact: true })).toBeVisible()

    await reminder.getByRole('button', { name: words('gp.open') }).click()
    await expect(page.getByRole('heading', { level: 1, name: words('gp.title') })).toBeVisible()
    await expect(page.getByText('152/94').first()).toBeVisible()
    // Something is not booked yet, so booking is the step with the main button.
    await expect(mainButtons(page)).toHaveText([words('gp.booked')])
  })

  test('"Not now" on a GP reminder gives today\'s tick the main button back, and takes nothing off the GP list', async ({ page }) => {
    await enterDemo(page)
    await addBloodPressure(page, 152, 94)
    await openTab(page, 'today')
    await gpReminder(page).getByRole('button', { name: words('common.notNow'), exact: true }).click()
    await expect(gpReminder(page)).toHaveCount(0)
    await expect(mainButtons(page)).toHaveText([words('change.tick')])

    // Put off, it stays put off when the app is closed and opened again.
    await reopen(page)
    await todayDrawn(page)
    await expect(mainButtons(page)).toHaveText([words('change.tick')])
    await expect(gpReminder(page)).toHaveCount(0)
    // The GP list itself still has it.
    await goTo(page, '/gp-list')
    await expect(page.getByText(gpList.topics.find((t) => t.id === 'bp')!.ask)).toBeVisible()
  })

  test('a very high reading puts "see a doctor today" above the lights, with the main button and no way to put it off', async ({ page }) => {
    await enterDemo(page)
    await addBloodPressure(page, 186, 112)

    await openTab(page, 'today')
    const reminder = gpReminder(page)
    await expect(reminder.getByRole('heading', { level: 3, name: safetyCard('urgent').title, exact: true })).toBeVisible()
    await expect(reminder.getByRole('button', { name: words('common.notNow') })).toHaveCount(0)
    // The one thing that comes before the lights.
    await expectAbove(reminder, lightsBox(page))
    await expect(mainButtons(page)).toHaveText([words('gp.open')])
    await expectOnFirstScreen(page, mainButtons(page).first(), 'the main button')
    // It is still there, and still cannot be put off, after the app is closed and opened again.
    await reopen(page)
    await todayDrawn(page)
    await expect(gpReminder(page).getByRole('heading', { level: 3, name: safetyCard('urgent').title, exact: true })).toBeVisible()
    await expect(gpReminder(page).getByRole('button', { name: words('common.notNow') })).toHaveCount(0)
  })
})

test.describe('Checks and GP reminders on Today, with the three lights switched off', () => {
  test.skip(f.threeRisks || !f.snoreCheck || !f.gpList || !f.longHaul, 'The three lights are switched on, or these parts are switched off, in app.settings.ts')

  test.beforeEach(async ({ page }) => {
    await enterDemo(page)
  })

  test('Today offers one other thing at a time, and "Not now" is remembered', async ({ page }) => {
    // The made-up driver has one check left to do: the snore check.
    await expect(todayTasks(page)).toHaveCount(3)
    await expect(oneMore(page)).toHaveCount(1)
    await expect(offered(page, snore.name)).toBeVisible()
    await expect(oneMore(page).getByText(longHaul.yearly.snoreCheck.text)).toBeVisible()
    // The driver medical is coming up too. Its countdown is a row of its own, outside the one other thing.
    const medical = medicalRow(page)
    await expect(medical).toBeVisible()
    await expect(oneMore(page).getByRole('button', { name: new RegExp(`^${words('medical.dueIn_other', { count: '\\d+' })}`) })).toHaveCount(0)

    await oneMore(page).getByRole('button', { name: words('common.notNow') }).click()
    await expect(offered(page, snore.name)).toHaveCount(0)
    // Putting a check off does not put the countdown off.
    await expect(medical).toBeVisible()

    // The check does not come back when the app is closed and opened again. The countdown is still there.
    await reopen(page)
    await expect(todayHeading(page)).toBeVisible()
    await expect(todayTasks(page)).toHaveCount(3)
    await expect(offered(page, snore.name)).toHaveCount(0)
    expect(await oneMore(page).count()).toBeLessThanOrEqual(1)
    await expect(medical).toBeVisible()
    await medical.click()
    await expect(page.getByRole('heading', { level: 1, name: words('medical.title') })).toBeVisible()
  })

  test('a high reading puts a GP reminder on Today, under the day\'s steps, and the steps keep the main button', async ({ page }) => {
    test.skip(!f.pitStop, 'The guided stretch is switched off in app.settings.ts')
    await addBloodPressure(page, 152, 94)

    await openTab(page, 'today')
    const card = oneMore(page)
    await expect(card).toHaveCount(1)
    await expect(offered(page, safetyCard('gp').title)).toBeVisible()
    await expect(card.getByText(gpList.topics.find((t) => t.id === 'bp')!.name)).toBeVisible()
    // The reminder sits under the step that is opened up, and that step keeps the one main button.
    const step = nextStepCard(page, 'checkin')
    await expectAbove(step, card)
    await expect(mainButtons(page)).toHaveCount(1)
    await expect(step.locator('button.bg-brand')).toHaveCount(1)

    await card.getByRole('button', { name: words('gp.open') }).click()
    await expect(page.getByRole('heading', { level: 1, name: words('gp.title') })).toBeVisible()
    await expect(page.getByText('152/94').first()).toBeVisible()
    // Something is not booked yet, so booking is the step with the main button.
    await expect(mainButtons(page)).toHaveText([words('gp.booked')])
  })

  test('a very high reading puts "see a doctor today" above the day\'s steps, with no way to put it off', async ({ page }) => {
    test.skip(!f.pitStop, 'The guided stretch is switched off in app.settings.ts')
    await addBloodPressure(page, 186, 112)

    await openTab(page, 'today')
    const card = oneMore(page)
    await expect(offered(page, safetyCard('urgent').title)).toBeVisible()
    await expect(card.getByRole('button', { name: words('common.notNow') })).toHaveCount(0)
    await expectAbove(card, nextStepCard(page, 'checkin'))
  })
})
