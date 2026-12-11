/**
 * The demo, the way someone trying the app on their phone would use it:
 * the Today screen with its three lights and one change, the day's numbered list one tap
 * away, one-tap check-ins, points, and getting your information out or wiped.
 */
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { backToToday, changeCard, checkinChip, checkinQuestion, closeStep, dayCount, dayCountWords, enterDemo, expectOnFirstScreen, goTo, keptRows, lightRow, lightsBox, mainButtons, moreForToday, nextCheckCard, openCheckin, openDay, park, parkedCheck, pointsFor, pointsOnToday, reopen, storesOnPhone, todayDrawn, todayHeading, todayTasks, untickedTasks, welcomeMainButton, words } from './helpers.ts'

const f = appSettings.features
const areaName = (area: string) => content.areas.items.find((a) => a.id === area)!.name

test.describe('The demo driver', () => {
  test.beforeEach(async ({ page }) => {
    await enterDemo(page)
  })

  test('Today is three lights and one small change, with one main button on the first screen', async ({ page }) => {
    test.skip(!f.threeRisks, 'The three lights are switched off in app.settings.ts')
    // Three lights at the top, one row each. The made-up driver has done all three checks.
    const box = lightsBox(page)
    await expect(box).toBeVisible()
    await expect(box.getByRole('button')).toHaveCount(content.frontDoor.goals.length)
    const aLight = new RegExp((['green', 'amber', 'red'] as const).map((light) => words(`body.light.${light}`)).join('|'))
    for (const goal of content.frontDoor.goals) {
      await expect(lightRow(page, goal.id)).toContainText(aLight)
      await expect(nextCheckCard(page, goal.id)).toHaveCount(0)
    }

    // The one change: one of the habits in the health-content folder, with its week so far.
    const change = changeCard(page)
    const name = await change.getByRole('heading', { level: 3 }).innerText()
    const offered = new Set<string>()
    for (const light of content.oneChange.lights) for (const option of light.options) offered.add(option.habit)
    expect(content.habits.items.filter((h) => offered.has(h.key)).map((h) => h.name)).toContain(name)
    await expect(change.getByRole('list', { name: words('change.weekLabel') }).getByRole('listitem')).toHaveCount(content.oneChange.weekDays)

    // Today's tick is the ONE main button, and it is on the first screen, clear of the tabs along the bottom.
    await expect(mainButtons(page)).toHaveText([words('change.tick')])
    await expectOnFirstScreen(page, mainButtons(page).first(), 'the main button')

    // The day's numbered list is not on this screen. One row leads to it, and carries its count.
    await expect(page.getByRole('heading', { level: 2, name: words('today.steps.title') })).toHaveCount(0)
    await expect(todayTasks(page)).toHaveCount(0)
    await expect(moreForToday(page)).toContainText(dayCountWords(1))
    // No calorie counting anywhere on the screen a driver sees every day.
    await expect(page.locator('main')).not.toContainText(/calorie|kilojoule/i)
    // Every screen in a demo says it is a demo.
    await expect(page.getByText(words('common.demoStrip'))).toBeVisible()
  })

  test('one tap ticks the one change and adds points once, and the tick is still there when the app is opened again', async ({ page }) => {
    test.skip(!f.threeRisks, 'The three lights are switched off in app.settings.ts')
    const before = await pointsOnToday(page)
    const awardsBefore = (await keptRows(page, 'ledger')).length
    const change = changeCard(page)
    const ticked = change.getByText(words('change.ticked'), { exact: true })

    await change.getByRole('button', { name: words('change.tick'), exact: true }).click()
    await expect(ticked).toBeVisible()
    await expect.poll(() => pointsOnToday(page)).toBe(before + pointsFor('habit'))
    // That is all the screen asks for: it says so, and no main button is left.
    await expect(page.getByText(words('today.three.done'), { exact: true })).toBeVisible()
    await expect(mainButtons(page)).toHaveCount(0)

    // "Undo" takes the tick off. The points stay: they are for taking part.
    await change.getByRole('button', { name: words('change.undo'), exact: true }).click()
    await expect(mainButtons(page)).toHaveText([words('change.tick')])
    await expect(ticked).toHaveCount(0)
    expect(await pointsOnToday(page)).toBe(before + pointsFor('habit'))

    // Ticking it again pays nothing more: one lot of points for one day of one habit.
    await change.getByRole('button', { name: words('change.tick'), exact: true }).click()
    await expect(ticked).toBeVisible()
    expect(await pointsOnToday(page)).toBe(before + pointsFor('habit'))
    expect((await keptRows(page, 'ledger')).length).toBe(awardsBefore + 1)

    await reopen(page)
    await expect(todayHeading(page)).toBeVisible()
    await expect(changeCard(page).getByText(words('change.ticked'), { exact: true })).toBeVisible()
    await expect.poll(() => pointsOnToday(page)).toBe(before + pointsFor('habit'))
    expect((await keptRows(page, 'ledger')).length).toBe(awardsBefore + 1)
  })

  test('the day\'s steps are one numbered list with three small tasks, and a one-tap check-in for each health area', async ({ page }) => {
    // With the three lights the list is one tap from Today. With them off it is on Today itself.
    await openDay(page)
    await expect(todayTasks(page)).toHaveCount(3)
    // One list, one count, and never more than one main button.
    await expect(page.getByRole('heading', { level: 2, name: words('today.steps.title') })).toBeVisible()
    await expect(dayCount(page, 1)).toBeVisible()
    await expect(mainButtons(page)).toHaveCount(1)
    // No calorie counting anywhere on it.
    await expect(page.locator('main')).not.toContainText(/calorie|kilojoule/i)
    // Every screen in a demo says it is a demo.
    await expect(page.getByText(words('common.demoStrip'))).toBeVisible()

    // The check-in is step 1.
    await openCheckin(page)
    const areas = content.areas.items.map((a) => a.id)
    expect(areas).toHaveLength(5)
    // One question shows at a time, to keep the screen short. Each area has its own, a tap away.
    await expect(page.getByRole('group')).toHaveCount(1)
    for (const item of content.checkins.items) {
      const question = await checkinQuestion(page, areaName(item.area), item.question)
      await expect(question.getByRole('button')).toHaveCount(3)
    }
    expect(content.checkins.items.map((i) => i.area).sort()).toEqual([...areas].sort())
    await expect(page.locator('main')).not.toContainText(/calorie|kilojoule/i)
  })

  test('one tap ticks a task and adds points, and it is all still there when the app is opened again', async ({ page }) => {
    const before = await pointsOnToday(page)
    expect(before).toBeGreaterThan(0)
    // The demo driver has ticked one of the three already.
    await openDay(page)
    const [place] = await untickedTasks(page)
    const task = todayTasks(page).nth(place!)
    await expect(task).toHaveAttribute('aria-pressed', 'false')

    await task.click()
    await expect(task).toHaveAttribute('aria-pressed', 'true')
    await expect(dayCount(page, 2)).toBeVisible()
    await backToToday(page)
    await expect.poll(() => pointsOnToday(page)).toBe(before + pointsFor('task'))
    // The row that leads to the list carries the new count.
    if (f.threeRisks) await expect(moreForToday(page)).toContainText(dayCountWords(2))

    await reopen(page)
    await expect(todayHeading(page)).toBeVisible()
    await expect.poll(() => pointsOnToday(page)).toBe(before + pointsFor('task'))
    await openDay(page)
    await expect(todayTasks(page).nth(place!)).toHaveAttribute('aria-pressed', 'true')
    await expect(dayCount(page, 2)).toBeVisible()
  })

  test('un-ticking a task does not take the points away, and ticking it again does not pay twice', async ({ page }) => {
    const before = await pointsOnToday(page)
    await openDay(page)
    const [one, other] = await untickedTasks(page)
    const task = todayTasks(page).nth(one!)
    await task.click()
    await expect(task).toHaveAttribute('aria-pressed', 'true')
    await task.click()
    await expect(task).toHaveAttribute('aria-pressed', 'false')
    // Un-ticked, and the points from the tick are still there.
    await backToToday(page)
    await expect.poll(() => pointsOnToday(page)).toBe(before + pointsFor('task'))

    await openDay(page)
    await todayTasks(page).nth(one!).click()
    await expect(todayTasks(page).nth(one!)).toHaveAttribute('aria-pressed', 'true')
    // Ticking a different task adds exactly one more lot of points, so the first was not paid twice.
    await todayTasks(page).nth(other!).click()
    await expect(todayTasks(page).nth(other!)).toHaveAttribute('aria-pressed', 'true')
    await backToToday(page)
    await expect.poll(() => pointsOnToday(page)).toBe(before + 2 * pointsFor('task'))
  })

  test('a check-in takes one tap', async ({ page }) => {
    const move = content.checkins.items.find((i) => i.area === 'move')!
    const before = await pointsOnToday(page)
    await openCheckin(page)
    // The first question not answered yet is already showing: no tap is needed to get to it.
    const answer = page.getByRole('group', { name: move.question }).getByRole('button').nth(2)
    await expect(answer).toHaveAttribute('aria-pressed', 'false')
    await answer.click()
    // The small button for Move now says the answer.
    await expect(checkinChip(page, areaName('move'))).toHaveAccessibleName(words('today.checkin.chip', { area: areaName('move'), answer: move.options[3] }))
    // The next question comes up by itself.
    const mind = content.checkins.items.find((i) => i.area === 'mind')!
    await expect(page.getByRole('group', { name: mind.question })).toBeVisible()
    // Back on Today, the points are in.
    await closeStep(page)
    await backToToday(page)
    await expect.poll(() => pointsOnToday(page)).toBe(before + pointsFor('checkin'))
  })

  test('the Mind check-in always shows Lifeline 13 11 14', async ({ page }) => {
    const mind = content.checkins.items.find((i) => i.area === 'mind')!
    const lifeline = content.safety.supportLines[0]
    expect(lifeline.number).toBe('13 11 14')
    await openCheckin(page)
    const question = await checkinQuestion(page, areaName('mind'), mind.question)
    const card = page.locator('div').filter({ has: question }).last()
    await expect(card.locator(`a[href="tel:${lifeline.tel}"]`).first()).toContainText(lifeline.number)
    // A rough day on the Mind check-in brings up the support card as well, and it stays up.
    await question.getByRole('button').first().click()
    await expect(card.getByText(mind.afterRough)).toBeVisible()
    await expect(card.getByRole('alert')).toBeVisible()
    await page.waitForTimeout(1000)
    await expect(card.getByText(mind.afterRough)).toBeVisible()
  })

  test('"Download my information" saves one file with everything the app holds', async ({ page }) => {
    await goTo(page, '/settings/privacy')
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: words('privacy.download') }).click()])
    expect(download.suggestedFilename()).toMatch(/^truckie-health-my-data-\d{4}-\d{2}-\d{2}\.json$/)
    const saved = JSON.parse(readFileSync(await download.path(), 'utf8')) as { app: string; note: string; data: Record<string, unknown[]> }
    expect(saved.app).toBe(appSettings.name)
    expect(saved.note.length).toBeGreaterThan(10)
    // The one change and its ticks are kept as a habit and its log, so they are in the file too.
    for (const table of ['checkins', 'taskDone', 'habits', 'habitLogs', 'bodyEntries', 'consents']) {
      expect(saved.data[table]?.length, table).toBeGreaterThan(0)
    }
  })

  test('"Delete the demo data" asks first, then wipes the phone', async ({ page }) => {
    await goTo(page, '/settings/privacy')
    await page.getByRole('button', { name: words('privacy.deleteDemo') }).click()
    // Nothing is deleted until the driver confirms.
    expect((await storesOnPhone(page)).some((name) => name.startsWith('truckie-'))).toBe(true)
    await page.getByRole('button', { name: words('privacy.deleteYes') }).click()

    await expect(page.getByRole('button', { name: words('auth.tryDemo') })).toBeVisible()
    expect((await storesOnPhone(page)).filter((name) => name.startsWith('truckie-'))).toEqual([])
  })

  test('leaving the demo wipes the phone, and the back button does not bring it back', async ({ page }) => {
    await goTo(page, '/settings')
    await page.getByRole('button', { name: words('settings.demoLeave') }).click()
    await expect(page.getByRole('button', { name: words('auth.tryDemo') })).toBeVisible()
    expect((await storesOnPhone(page)).filter((name) => name.startsWith('truckie-'))).toEqual([])

    await page.goBack()
    await expect(page.getByRole('button', { name: words('auth.tryDemo') })).toBeVisible()
    await expect(todayHeading(page)).toHaveCount(0)
  })
})

test.describe('Coming back to a demo an earlier version left on the phone', () => {
  test.skip(!f.demoFreshStart, 'Starting as a new driver is switched off in app.settings.ts')

  const question = (page: Page) => page.getByRole('dialog', { name: words('auth.demoChanged.title') })
  /** Makes the phone look the way an earlier version of the demo left it. */
  const forgetWhichDemo = (page: Page) => page.evaluate(() => localStorage.removeItem('truckie.demoTour'))

  test('asks once whether to start from the beginning, and "Keep going" changes nothing', async ({ page }) => {
    await enterDemo(page)
    await todayDrawn(page)
    // A demo started on this version is not asked.
    await expect(question(page)).toHaveCount(0)
    await openDay(page)
    const [place] = await untickedTasks(page)
    await todayTasks(page).nth(place!).click()
    await expect(dayCount(page, 2)).toBeVisible()
    await backToToday(page)

    await forgetWhichDemo(page)
    await page.reload()
    // "Are you parked?" still comes first. Nothing behind it can be used, with a thumb or a key.
    await expect(parkedCheck(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await park(page)
    await expect(question(page)).toBeVisible()
    await expect(question(page).getByText(words(f.threeRisks ? 'auth.demoChanged.textThree' : 'auth.demoChanged.text'))).toBeVisible()
    await expect(question(page).getByText(words('auth.demoChanged.clears'))).toBeVisible()
    await question(page).getByRole('button', { name: words('auth.demoChanged.keep') }).click()
    await expect(question(page)).toHaveCount(0)
    // Still on Today, with the tick from before.
    await todayDrawn(page)
    await openDay(page)
    await expect(dayCount(page, 2)).toBeVisible()
    await backToToday(page)

    // Asked once: it does not come back the next time the app is opened.
    await reopen(page)
    await todayDrawn(page)
    await expect(question(page)).toHaveCount(0)
  })

  test('"Start from the beginning" wipes the demo and goes back to the welcome screen', async ({ page }) => {
    await enterDemo(page)
    await todayDrawn(page)
    await forgetWhichDemo(page)
    await reopen(page)
    await question(page).getByRole('button', { name: words('auth.demoChanged.restart') }).click()

    await expect(page.getByRole('button', { name: welcomeMainButton() })).toBeVisible()
    await expect(question(page)).toHaveCount(0)
    expect((await storesOnPhone(page)).filter((name) => name.startsWith('truckie-'))).toEqual([])
    // And the app opens on the welcome screen next time, not in the old demo.
    await reopen(page)
    await expect(page.getByRole('button', { name: welcomeMainButton() })).toBeVisible()
    await expect(todayHeading(page)).toHaveCount(0)
  })
})
