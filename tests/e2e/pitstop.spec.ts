/**
 * Steps 1 and 2 of the day and the lap of Australia, in a real phone browser:
 * one run from the main button on the day's list to the truck moving along the lap.
 * Then the moving pictures that go with each move of a routine.
 *
 * With the three lights switched on, the day's list is one tap from Today, under "More for
 * today", and the guided steps come back to it. With them off the list is on Today itself.
 */
import { expect, test, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { answerMoment, backToToday, checkinChip, DAY_STEPS, dayCount, dayCountWords, dayListHeading, enterDemo, goTo, mainButtons, moreForToday, nextStepCard, openCheckin, openDay, pointsFor, pointsOnToday, stepName, todayTasks, words } from './helpers.ts'

const areaName = (area: string) => content.areas.items.find((a) => a.id === area)!.name
const question = (area: string) => content.checkins.items.find((i) => i.area === area)!.question

/** Answers the check-in question that is showing with its middle answer, then waits for it to be saved. */
async function answerMiddle(page: Page, area: string): Promise<void> {
  await page.getByRole('group', { name: question(area) }).getByRole('button').nth(1).click()
  const said = content.checkins.items.find((i) => i.area === area)!.options[2]
  await expect(checkinChip(page, areaName(area))).toHaveAccessibleName(words('today.checkin.chip', { area: areaName(area), answer: said }))
}

/** "Step 1 of 5": the line at the top of a guided step. It uses the same numbers as the day's list. */
const stepLine = (page: Page, step: number) => page.getByText(words('pitstop.step', { step, total: DAY_STEPS }), { exact: true })

test.describe('The check-in and the stretch', () => {
  test.skip(!appSettings.features.pitStop, 'The guided stretch is switched off in app.settings.ts')

  test.beforeEach(async ({ page }) => {
    await enterDemo(page)
  })

  test('goes from the check-in to a stretch, ticks both off on the day\'s list, then moves the truck along the lap', async ({ page }) => {
    const before = await pointsOnToday(page)
    await openDay(page)
    // One count for the day. The demo driver has ticked one small thing already.
    await expect(dayCount(page, 1)).toBeVisible()
    // Step 1 is opened up, and its button is the only main button on the screen.
    await expect(nextStepCard(page, 'checkin')).toBeVisible()
    await expect(mainButtons(page)).toHaveCount(1)
    await openCheckin(page)
    await expect(stepLine(page, 1)).toBeVisible()

    // The demo driver has checked in for two areas today. The other three come up one at a time.
    // There is no button to move on until the last one is answered.
    await expect(page.getByRole('button', { name: words('pitstop.checkin.next') })).toHaveCount(0)
    for (const area of ['move', 'mind', 'checkups']) await answerMiddle(page, area)
    await expect(page.getByText(words('today.checkin.allDone'))).toBeVisible()
    await page.getByRole('button', { name: words('pitstop.checkin.next') }).click()

    // Step 2: one tap says where the driver is at. Then the routine: the safety notes come
    // first, then a timer that counts down by itself.
    await answerMoment(page, 'break')
    await expect(stepLine(page, 2)).toBeVisible()
    await expect(page.getByText(content.routines.safety.title)).toBeVisible()
    await page.getByRole('button', { name: words('pitstop.move.start'), exact: true }).click()
    const timer = page.getByRole('timer')
    await expect(timer).toBeVisible()
    const first = await timer.innerText()
    await expect.poll(() => timer.innerText(), { timeout: 5000 }).not.toBe(first)
    for (;;) {
      const finish = page.getByRole('button', { name: words('programs.finishRoutine') })
      if (await finish.count()) {
        await finish.click()
        break
      }
      await page.getByRole('button', { name: words('programs.nextStep') }).click()
    }

    // Done. The steps have no points of their own: it is the check-ins and the routine.
    const earned = 3 * pointsFor('checkin') + pointsFor('checkinAll') + pointsFor('routine')
    await expect(page.getByRole('heading', { level: 1, name: words('pitstop.done.title') })).toBeVisible()
    await expect(page.getByText(words('pitstop.done.count', { done: 3, total: DAY_STEPS }))).toBeVisible()
    await expect(page.locator('main p').filter({ hasText: words('points.toast', { points: earned }) })).toBeVisible()
    await expect(page.getByText(words('pitstop.done.moved', { km: earned * appSettings.lap.kmPerPoint }))).toBeVisible()

    // The finish screen leads back to the day's list, where both steps are ticked off and the one count has moved on.
    await page.getByRole('button', { name: words('pitstop.done.backToToday') }).click()
    await expect(dayListHeading(page)).toBeVisible()
    await expect(page.getByRole('button', { name: stepName('checkin', true), exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: stepName('stretch', true), exact: true })).toBeVisible()
    await expect(dayCount(page, 3)).toBeVisible()
    // With both guided steps done, what is left on the list is ticks, so the list has no main button.
    // (With the three lights switched off the list is on Today, and the one other thing Today offers takes the main button.)
    await expect(mainButtons(page)).toHaveCount(appSettings.features.threeRisks ? 0 : 1)

    // The small things are ticked with one tap each.
    await todayTasks(page).and(page.locator('[aria-pressed="false"]')).first().click()
    await expect(dayCount(page, 4)).toBeVisible()

    // On Today, the points for all of it are in.
    await backToToday(page)
    const total = before + earned + pointsFor('task')
    await expect.poll(() => pointsOnToday(page)).toBe(total)
    if (appSettings.features.threeRisks) await expect(moreForToday(page)).toContainText(dayCountWords(4))

    // The lap screen has the truck that many kilometres further on.
    await goTo(page, '/lap')
    await expect(page.getByRole('img', { name: new RegExp(`${((total * appSettings.lap.kmPerPoint) % 14910).toLocaleString('en-AU')} km`) })).toBeVisible()
    await expect(page.getByText(words('points.principle'))).toBeVisible()
  })

  test('says to go gently, and offers only slow breathing, after "my body does not feel right"', async ({ page }) => {
    await openCheckin(page)
    await answerMiddle(page, 'move')
    await answerMiddle(page, 'mind')
    const body = content.checkins.items.find((i) => i.area === 'checkups')!
    await page.getByRole('group', { name: body.question }).getByRole('button').first().click()
    await expect(page.getByText(body.afterRough)).toBeVisible()
    await page.getByRole('button', { name: words('pitstop.checkin.next') }).click()
    await answerMoment(page, 'break')

    const rule = content.pitStop.goGently.find((g) => g.area === 'checkups')!
    await expect(page.getByRole('heading', { level: 1, name: words('pitstop.move.titleGently') })).toBeVisible()
    await expect(page.getByText(rule.text)).toBeVisible()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByText(content.routines.items.find((r) => r.id === rule.routine)!.name)).toBeVisible()
    await expect(page.getByRole('button', { name: words('pitstop.move.swap') })).toHaveCount(0)

    // "Not now" goes straight back to the day's list. The check-in is done, so the stretch is the step opened up.
    await page.getByRole('button', { name: words('pitstop.move.skip') }).click()
    await expect(dayListHeading(page)).toBeVisible()
    await expect(nextStepCard(page, 'stretch')).toBeVisible()
    await expect(page.getByRole('button', { name: stepName('checkin', true), exact: true })).toBeVisible()
  })
})

test.describe('The moving pictures', () => {
  const routine = content.routines.items[0]!
  const shows = (picture: string) => (content.routinePictures.items as Record<string, { shows: string }>)[picture]!.shows

  /** Opens the first routine and starts it. Gives back the drawing for its first step. */
  async function play(page: Page) {
    await enterDemo(page)
    await goTo(page, `/routine/${routine.id}`)
    // Wait for the routine's own screen. Today has buttons that start things too.
    await expect(page.getByRole('heading', { level: 1, name: routine.name })).toBeVisible()
    await page.getByRole('button', { name: words('programs.startRoutine'), exact: true }).click()
    await expect(page.getByRole('timer')).toBeVisible()
    const drawing = page.getByRole('img', { name: shows(routine.steps[0]!.picture) })
    await expect(drawing).toBeVisible()
    return drawing
  }

  test('the drawing moves while the routine plays, and stands still when it is paused', async ({ page }) => {
    test.skip(!appSettings.features.animatedRoutines, 'The moving is switched off in app.settings.ts')
    const drawing = await play(page)
    const first = await drawing.innerHTML()
    await expect.poll(() => drawing.innerHTML(), { timeout: 5000 }).not.toBe(first)

    await page.getByRole('button', { name: words('programs.pause') }).click()
    await expect(page.getByRole('button', { name: words('programs.resume'), exact: true })).toBeVisible()
    const paused = await drawing.innerHTML()
    await page.waitForTimeout(600)
    expect(await drawing.innerHTML()).toBe(paused)
  })

  test('the drawing stands still when the phone is set to reduce motion, and the timer still counts', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const drawing = await play(page)
    const timer = page.getByRole('timer')
    const first = await drawing.innerHTML()
    const time = await timer.innerText()
    await expect.poll(() => timer.innerText(), { timeout: 5000 }).not.toBe(time)
    expect(await drawing.innerHTML()).toBe(first)
  })
})
