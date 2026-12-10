/**
 * Road safety: the "Are you parked?" question.
 * Nothing in the app can be read, tapped or typed in until the driver has answered it.
 */
import { expect, test, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { enterDemo, park, parkedCheck, todayHeading, welcomeMainButton, words } from './helpers.ts'

/** Pretends the app was put away (screen off, or another app on top) for some minutes, then brought back. */
async function putAwayFor(page: Page, minutes: number): Promise<void> {
  await page.evaluate((ms) => {
    const show = (state: string) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
      document.dispatchEvent(new Event('visibilitychange'))
    }
    show('hidden')
    const realNow = Date.now.bind(Date)
    Date.now = () => realNow() + ms
    show('visible')
  }, minutes * 60_000)
}

test.describe('Road safety: "Are you parked?"', () => {
  test('is the first thing on the screen, and nothing behind it can be used', async ({ page }) => {
    await page.goto('./')
    const check = parkedCheck(page)
    await expect(check).toBeVisible()
    await expect(check.getByRole('button')).toHaveText([words('parked.yes'), words('parked.passenger'), words('parked.driving')])

    // The welcome screen is loaded underneath, but it is switched off: it cannot be tapped,
    // typed in, or read out by a screen reader until the driver answers.
    const behind = page.locator('[inert]')
    await expect(behind).toHaveCount(1)
    const demoButton = behind.locator('button', { hasText: welcomeMainButton() })
    await expect(demoButton).toHaveCount(1)
    await expect(page.getByRole('button', { name: welcomeMainButton() })).toHaveCount(0)
    await expect(page.getByRole('button', { name: words('auth.tryDemo') })).toHaveCount(0)

    // A thumb on the spot where the welcome screen's big button sits touches the question, not the button.
    const spot = (await demoButton.boundingBox())!
    expect(spot.y + spot.height, 'the big button is on the screen without scrolling').toBeLessThanOrEqual(page.viewportSize()!.height)
    const touched = await page.evaluate(({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest('[role="dialog"]')), { x: spot.x + spot.width / 2, y: spot.y + spot.height / 2 })
    expect(touched).toBe(true)

    // A keyboard cannot reach behind the question either.
    for (let press = 0; press < 12; press++) {
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true)
    }
    await expect(check).toBeVisible()
    await expect(todayHeading(page)).toHaveCount(0)
  })

  test('"No, I\'m driving" locks the app until the driver says they have parked', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: words('parked.driving') }).click()

    await expect(page.getByRole('heading', { name: words('parked.lockedTitle') })).toBeVisible()
    // One button only. There is no way past it except saying you have parked.
    await expect(parkedCheck(page)).toHaveCount(0)
    await expect(page.getByRole('dialog').getByRole('button')).toHaveText([words('parked.nowParked')])
    await expect(page.locator('[inert]')).toHaveCount(1)

    await page.getByRole('button', { name: words('parked.nowParked') }).click()
    await expect(page.getByRole('button', { name: words('auth.tryDemo') })).toBeVisible()
  })

  test('a passenger can use the app', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: words('parked.passenger') }).click()
    await expect(page.getByRole('button', { name: words('auth.tryDemo') })).toBeVisible()
  })

  test('is asked again every time the app is opened', async ({ page }) => {
    await enterDemo(page)
    await page.reload()
    await expect(parkedCheck(page)).toBeVisible()
    await expect(page.locator('[inert]')).toHaveCount(1)
    await park(page)
    await expect(todayHeading(page)).toBeVisible()
  })

  test('is asked again when the app comes back after a while, but not after a moment', async ({ page }) => {
    await enterDemo(page)
    const limit = appSettings.parkedCheck.askAgainAfterMinutes

    await putAwayFor(page, limit - 1)
    await expect(parkedCheck(page)).toHaveCount(0)
    await expect(todayHeading(page)).toBeVisible()

    await putAwayFor(page, limit + 1)
    await expect(parkedCheck(page)).toBeVisible()
    await expect(page.locator('[inert]')).toHaveCount(1)
  })

  test('stays locked if the driver said "driving", however long the app is put away', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: words('parked.driving') }).click()
    await putAwayFor(page, appSettings.parkedCheck.askAgainAfterMinutes + 30)
    await expect(page.getByRole('heading', { name: words('parked.lockedTitle') })).toBeVisible()
  })
})
