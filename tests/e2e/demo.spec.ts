/**
 * The demo, the way someone trying the app on their phone would use it:
 * the Today screen, one-tap check-ins, points, and getting your information out or wiped.
 */
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { enterDemo, goTo, pointsFor, pointsOnToday, reopen, storesOnPhone, todayHeading, todayTasks, words } from './helpers.ts'

test.describe('The demo driver', () => {
  test.beforeEach(async ({ page }) => {
    await enterDemo(page)
  })

  test('Today shows three small tasks and a one-tap check-in for each health area', async ({ page }) => {
    await expect(todayTasks(page)).toHaveCount(3)

    const areas = content.areas.items.map((a) => a.id)
    expect(areas).toHaveLength(5)
    for (const item of content.checkins.items) {
      const question = page.getByRole('group', { name: item.question })
      await expect(question).toBeVisible()
      await expect(question.getByRole('button')).toHaveCount(3)
    }
    expect(content.checkins.items.map((i) => i.area).sort()).toEqual([...areas].sort())

    // No calorie counting anywhere on the screen a driver sees every day.
    await expect(page.locator('main')).not.toContainText(/calorie|kilojoule/i)
    // Every screen in a demo says it is a demo.
    await expect(page.getByText(words('common.demoStrip'))).toBeVisible()
  })

  test('one tap ticks a task and adds points, and it is all still there when the app is opened again', async ({ page }) => {
    const before = await pointsOnToday(page)
    expect(before).toBeGreaterThan(0)
    const task = todayTasks(page).nth(1)
    await expect(task).toHaveAttribute('aria-pressed', 'false')

    await task.click()
    await expect(task).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => pointsOnToday(page)).toBeGreaterThan(before)
    const after = await pointsOnToday(page)

    await reopen(page)
    await expect(todayHeading(page)).toBeVisible()
    await expect(todayTasks(page).nth(1)).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => pointsOnToday(page)).toBe(after)
  })

  test('un-ticking a task does not take the points away, and ticking it again does not pay twice', async ({ page }) => {
    const before = await pointsOnToday(page)
    const third = todayTasks(page).nth(2)
    await third.click()
    await expect.poll(() => pointsOnToday(page)).toBe(before + pointsFor('task'))

    await third.click()
    await expect(third).toHaveAttribute('aria-pressed', 'false')
    await expect.poll(() => pointsOnToday(page)).toBe(before + pointsFor('task'))
    await third.click()
    await expect(third).toHaveAttribute('aria-pressed', 'true')

    // Ticking a different task adds exactly one more lot of points, so the first was not paid twice.
    await todayTasks(page).nth(1).click()
    await expect.poll(() => pointsOnToday(page)).toBe(before + 2 * pointsFor('task'))
  })

  test('a check-in takes one tap', async ({ page }) => {
    const move = content.checkins.items.find((i) => i.area === 'move')!
    const answer = page.getByRole('group', { name: move.question }).getByRole('button').nth(2)
    await expect(answer).toHaveAttribute('aria-pressed', 'false')
    await answer.click()
    await expect(answer).toHaveAttribute('aria-pressed', 'true')
  })

  test('the Mind check-in always shows Lifeline 13 11 14', async ({ page }) => {
    const mind = content.checkins.items.find((i) => i.area === 'mind')!
    const lifeline = content.safety.supportLines[0]
    expect(lifeline.number).toBe('13 11 14')
    const card = page.locator('div').filter({ has: page.getByRole('group', { name: mind.question }) }).last()
    await expect(card.locator(`a[href="tel:${lifeline.tel}"]`)).toContainText(lifeline.number)
    // A rough day on the Mind check-in brings up the support card as well.
    await card.getByRole('group', { name: mind.question }).getByRole('button').first().click()
    await expect(card.getByText(mind.afterRough)).toBeVisible()
  })

  test('"Download my information" saves one file with everything the app holds', async ({ page }) => {
    await goTo(page, '/settings/privacy')
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: words('privacy.download') }).click()])
    expect(download.suggestedFilename()).toMatch(/^truckie-health-my-data-\d{4}-\d{2}-\d{2}\.json$/)
    const saved = JSON.parse(readFileSync(await download.path(), 'utf8')) as { app: string; note: string; data: Record<string, unknown[]> }
    expect(saved.app).toBe(appSettings.name)
    expect(saved.note.length).toBeGreaterThan(10)
    for (const table of ['checkins', 'taskDone', 'habits', 'bodyEntries', 'consents']) {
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
