/**
 * Poor signal: once the app has been opened one time with signal, it opens and works with none.
 */
import { expect, test } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { changeCard, goTo, openDay, openTab, park, parkedCheck, reopen, todayHeading, todayTasks, typeInto, untickedTasks, words } from './helpers.ts'

test.describe('No signal', () => {
  test('the app opens and keeps working with no signal, after one visit with signal', async ({ page, context }) => {
    // First visit, with signal: the app stores itself on the phone.
    await page.goto('./')
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
    })
    await expect.poll(() => page.evaluate(async () => Boolean(await caches.match('index.html', { ignoreSearch: true })))).toBe(true)

    // Signal drops.
    await context.setOffline(true)
    await page.reload()
    await expect(parkedCheck(page)).toBeVisible()
    await park(page)
    await expect(page.getByRole('status').filter({ hasText: words('common.offlineStrip') })).toBeVisible()

    // The demo starts, and a tap is saved, all with no signal.
    await page.getByRole('button', { name: words('auth.tryDemo') }).click()
    await expect(todayHeading(page)).toBeVisible()
    // With the three lights, the day's one tap: today's tick on the one change.
    const ticked = changeCard(page).getByText(words('change.ticked'), { exact: true })
    if (appSettings.features.threeRisks) {
      await changeCard(page).getByRole('button', { name: words('change.tick'), exact: true }).click()
      await expect(ticked).toBeVisible()
    }
    // And one of the day's small things.
    await openDay(page)
    const [place] = await untickedTasks(page)
    const task = todayTasks(page).nth(place!)
    await task.click()
    await expect(task).toHaveAttribute('aria-pressed', 'true')

    // Other screens open too, with their pictures and words.
    await goTo(page, '/food')
    await typeInto(page.getByLabel(words('food.searchLabel')), 'salad')
    await expect(page.getByText(words('food.emptyTitle'))).toHaveCount(0)
    await openTab(page, 'body')
    await expect(page.getByRole('heading', { level: 1, name: words('body.title') })).toBeVisible()
    await goTo(page, '/programs')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    // The day's guided steps open, and the lap of Australia has its map.
    await goTo(page, '/pitstop')
    await expect(page.getByRole('button', { name: words('pitstop.leave') })).toBeVisible()
    await goTo(page, '/lap')
    await expect(page.getByRole('progressbar', { name: words('lap.progress') })).toBeVisible()

    // The Stops map draws too: its files were stored on the phone with the rest of the app.
    await openTab(page, 'stops')
    await expect(page.locator('[data-testid="stops-map"][data-ready="true"]')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('status').filter({ hasText: /\d,\d{3}/ })).toBeVisible()

    // Closing and opening the app with no signal: the taps are still there.
    await reopen(page)
    await openTab(page, 'today')
    await expect(todayHeading(page)).toBeVisible()
    if (appSettings.features.threeRisks) await expect(ticked).toBeVisible()
    await openDay(page)
    await expect(todayTasks(page).nth(place!)).toHaveAttribute('aria-pressed', 'true')

    // Signal comes back: the "no signal" strip goes away.
    await context.setOffline(false)
    await expect(page.getByText(words('common.offlineStrip'))).toHaveCount(0)
  })
})
