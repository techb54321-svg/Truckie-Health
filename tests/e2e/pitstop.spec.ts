/**
 * The pit stop and the lap of Australia, in a real phone browser:
 * one guided run from "Start pit stop" to the truck moving along the lap.
 * Then the moving pictures that go with each step of a routine.
 */
import { expect, test, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { checkinChip, enterDemo, goTo, pointsFor, pointsOnToday, startPitStop as start, todayHeading, todayTasks, words } from './helpers.ts'

const areaName = (area: string) => content.areas.items.find((a) => a.id === area)!.name
const question = (area: string) => content.checkins.items.find((i) => i.area === area)!.question

/** Starts a pit stop from Today, as far as the check-in. */
async function startPitStop(page: Page): Promise<void> {
  await start(page, content.pitStop.moments.find((m) => m.id === 'break')!.name)
  await expect(page.getByRole('heading', { level: 1, name: words('pitstop.checkin.title') })).toBeVisible()
}

/** Answers the check-in question that is showing with its middle answer, then waits for it to be saved. */
async function answerMiddle(page: Page, area: string): Promise<void> {
  await page.getByRole('group', { name: question(area) }).getByRole('button').nth(1).click()
  const said = content.checkins.items.find((i) => i.area === area)!.options[2]
  await expect(checkinChip(page, areaName(area))).toHaveAccessibleName(words('today.checkin.chip', { area: areaName(area), answer: said }))
}

test.describe('The pit stop', () => {
  test.beforeEach(async ({ page }) => {
    await enterDemo(page)
  })

  test('goes from the check-in to a routine to the tasks, then moves the truck along the lap', async ({ page }) => {
    const before = await pointsOnToday(page)
    await startPitStop(page)

    // The demo driver has checked in for two areas today. The other three come up one at a time.
    for (const area of ['move', 'mind', 'checkups']) await answerMiddle(page, area)
    await expect(page.getByText(words('today.checkin.allDone'))).toBeVisible()
    await page.getByRole('button', { name: words('common.continue') }).click()

    // The routine: the safety notes come first, then a timer that counts down by itself.
    await expect(page.getByText(content.routines.safety.title)).toBeVisible()
    await page.getByRole('button', { name: words('pitstop.move.start') }).click()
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

    // The tasks: one was ticked already. Tick one more.
    await expect(page.getByRole('heading', { level: 1, name: words('pitstop.tasks.title') })).toBeVisible()
    await expect(todayTasks(page)).toHaveCount(3)
    await todayTasks(page).and(page.locator('[aria-pressed="false"]')).first().click()
    await page.getByRole('button', { name: words('pitstop.tasks.finish') }).click()

    // Done. The pit stop has no points of its own: it is the check-ins, the routine and the task.
    const earned = 3 * pointsFor('checkin') + pointsFor('checkinAll') + pointsFor('routine') + pointsFor('task')
    await expect(page.getByRole('heading', { level: 1, name: words('pitstop.done.title') })).toBeVisible()
    await expect(page.locator('main p').filter({ hasText: words('points.toast', { points: earned }) })).toBeVisible()
    await expect(page.getByText(words('pitstop.done.moved', { km: earned * appSettings.lap.kmPerPoint }))).toBeVisible()

    await page.getByRole('button', { name: words('pitstop.done.backToToday') }).click()
    await expect(todayHeading(page)).toBeVisible()
    await expect.poll(() => pointsOnToday(page)).toBe(before + earned)

    // The lap screen has the truck that many kilometres further on.
    await goTo(page, '/lap')
    const total = before + earned
    await expect(page.getByRole('img', { name: new RegExp(`${((total * appSettings.lap.kmPerPoint) % 14910).toLocaleString('en-AU')} km`) })).toBeVisible()
    await expect(page.getByText(words('points.principle'))).toBeVisible()
  })

  test('says to go gently, and offers only slow breathing, after "my body does not feel right"', async ({ page }) => {
    await startPitStop(page)
    await answerMiddle(page, 'move')
    await answerMiddle(page, 'mind')
    const body = content.checkins.items.find((i) => i.area === 'checkups')!
    await page.getByRole('group', { name: body.question }).getByRole('button').first().click()
    await expect(page.getByText(body.afterRough)).toBeVisible()
    await page.getByRole('button', { name: words('common.continue') }).click()

    const rule = content.pitStop.goGently.find((g) => g.area === 'checkups')!
    await expect(page.getByRole('heading', { level: 1, name: words('pitstop.move.titleGently') })).toBeVisible()
    await expect(page.getByText(rule.text)).toBeVisible()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByText(content.routines.items.find((r) => r.id === rule.routine)!.name)).toBeVisible()
    await expect(page.getByRole('button', { name: words('pitstop.move.swap') })).toHaveCount(0)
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
