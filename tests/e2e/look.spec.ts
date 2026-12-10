/**
 * Road safety and easy reading: big buttons on every screen, night colours by default,
 * and text that can be made bigger.
 */
import { expect, test, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { agree, enterDemo, goTo, openTab, park, pickWeek, reopen, sleepButton, startAsNew, todayHeading, words } from './helpers.ts'

const f = appSettings.features
const door = content.frontDoor

/** The smallest thing a thumb is asked to hit, in CSS pixels (about 7 mm on a phone). */
const SMALLEST = 44

/** Everything on the screen that can be tapped or typed in, and is smaller than it should be. */
async function tooSmall(page: Page): Promise<string[]> {
  return page.evaluate((smallest) => {
    const found: string[] = []
    const tappable = 'button, a[href], select, textarea, input, [role="button"], [role="tab"], [role="radio"], [role="switch"]'
    for (const el of document.querySelectorAll<HTMLElement>(tappable)) {
      if (el.closest('[inert]')) continue
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden') continue
      // A number box sits inside a bigger box that is the real target (see Stepper in Controls.tsx).
      const box = (el instanceof HTMLInputElement && el.type === 'number' ? (el.parentElement ?? el) : el).getBoundingClientRect()
      if (box.width === 0 && box.height === 0) continue
      if (box.width < smallest - 0.5 || box.height < smallest - 0.5) {
        const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)
        found.push(`${el.tagName.toLowerCase()} "${name}" is ${Math.round(box.width)} by ${Math.round(box.height)}`)
      }
    }
    return found
  }, SMALLEST)
}

/** Waits until the screen has stopped adding or removing things (rows load a moment after the screen opens). */
async function settled(page: Page): Promise<void> {
  await expect(page.getByRole('status').filter({ hasText: words('common.loading') })).toHaveCount(0)
  let last = -1
  await expect
    .poll(
      async () => {
        const now = await page.evaluate(() => document.querySelectorAll('*').length)
        const same = now === last
        last = now
        return same
      },
      { intervals: [150] },
    )
    .toBe(true)
}

async function expectBigButtons(page: Page, screen: string): Promise<void> {
  await settled(page)
  expect(await tooSmall(page), `small buttons on ${screen}`).toEqual([])
}

/**
 * Everything on the screen that pokes out past the left or right edge of the phone.
 * (Stricter than measuring the page: it also catches something too wide inside a part that scrolls.)
 * A row that is made to be swiped sideways, such as the food guide's long row of choices, is left out.
 */
async function offTheSide(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = []
    const width = document.documentElement.clientWidth
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      if (el.closest('[inert]') || el.closest('svg') || el.closest('.overflow-x-auto')) continue
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden' || style.position === 'fixed') continue
      const box = el.getBoundingClientRect()
      if (box.width === 0 || box.height === 0) continue
      if (box.left < -1 || box.right > width + 1) {
        const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)
        found.push(`${el.tagName.toLowerCase()} "${name}" runs from ${Math.round(box.left)} to ${Math.round(box.right)} on a screen ${width} wide`)
      }
    }
    return found.slice(0, 5)
  })
}

async function expectNothingOffTheSide(page: Page, screen: string): Promise<void> {
  await settled(page)
  expect(await offTheSide(page), `off the side of the screen on ${screen}`).toEqual([])
}

/**
 * Walks a visitor through the first two minutes, from the welcome screen to their first Today,
 * and runs the same check on every screen on the way.
 */
async function walkTheFirstTwoMinutes(page: Page, check: (page: Page, screen: string) => Promise<void>): Promise<void> {
  const snore = content.snoreCheck
  await startAsNew(page)
  await check(page, 'set-up: "Before you start"')
  await agree(page)
  await expect(page.getByRole('heading', { level: 1, name: words('onboarding.roster.title') })).toBeVisible()
  await check(page, 'set-up: the usual week')
  await pickWeek(page, 'day')

  if (f.startingCheck) {
    const sleep = page.getByRole('group', { name: door.sleepTap.question })
    await expect(sleep).toBeVisible()
    await check(page, 'set-up: the sleep question')
    await sleep.getByRole('button', { name: sleepButton(4), exact: true }).click()
    if (f.snoreCheck) {
      for (const question of snore.questions) {
        const group = page.getByRole('radiogroup', { name: question.text })
        await expect(group).toBeVisible()
        await check(page, `set-up: the snore question "${question.id}"`)
        await group.getByRole('radio', { name: snore.answers.yes, exact: true }).click()
      }
    }
    // A short sleep and "yes" to everything: the fullest "Where you stand" there is, safety cards and all.
    await expect(page.getByRole('heading', { level: 1, name: door.report.title })).toBeVisible()
    await check(page, 'set-up: "Where you stand"')
    if (f.snoreCheck) {
      await page.getByRole('button', { name: snore.next.title }).click()
      await expect(page.getByRole('dialog', { name: snore.next.title })).toBeVisible()
      await check(page, 'set-up: the "what happens next" sheet')
      await page.keyboard.press('Escape')
    }
    await page.getByRole('button', { name: words('onboarding.check.save'), exact: true }).click()
  }

  const start = page.getByRole('button', { name: words('onboarding.program.start'), exact: true })
  await expect(start).toBeVisible()
  await check(page, 'set-up: the program')
  if (f.startingCheck) {
    await page.getByRole('button', { name: words('onboarding.check.otherPrograms') }).click()
    await check(page, 'set-up: the program, with every program showing')
  }
  await start.click()
  await expect(todayHeading(page)).toBeVisible()
  await check(page, 'a new driver\'s Today')

  if (f.tiredNow) {
    await page.getByRole('button', { name: door.tired.title }).click()
    await expect(page.getByRole('dialog', { name: door.tired.title })).toBeVisible()
    await check(page, 'the "Tired right now?" sheet')
    await page.keyboard.press('Escape')
  }
  for (const screen of ['/body', '/body/sleep', '/more', '/gp-list', '/pitstop']) {
    await goTo(page, screen)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await check(page, `a new driver's ${screen}`)
  }
}

test.describe('Big buttons', () => {
  // The hardest case: the smallest of the three text sizes.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('truckie.textSize', 'normal'))
  })

  test('on the "Are you parked?" screens and the welcome screen', async ({ page }) => {
    await page.goto('./')
    await expect(page.locator('html')).toHaveAttribute('data-text', 'normal')
    await expectBigButtons(page, 'Are you parked?')
    await page.getByRole('button', { name: words('parked.driving') }).click()
    await expectBigButtons(page, 'Eyes on the road')
    await page.getByRole('button', { name: words('parked.nowParked') }).click()
    await expectBigButtons(page, 'welcome')
  })

  test('on every main screen of the driver app', async ({ page }) => {
    await enterDemo(page)
    await expectBigButtons(page, 'Today')

    const routine = content.routines.items[0]!
    const program = content.programs.items[0]!
    const screens = [
      '/programs',
      `/programs/${program.id}`,
      `/routine/${routine.id}`,
      '/food',
      '/body',
      '/body/blood-pressure',
      '/body/waist',
      '/body/weight',
      '/body/sleep',
      '/diabetes-check',
      '/more',
      '/habits',
      '/progress',
      '/lap',
      '/pitstop',
      '/medical',
      '/roster',
      '/settings',
      '/settings/privacy',
      '/settings/ai-data',
      '/settings/about',
      // Added after the evidence review. A screen that is switched off just shows Today again.
      '/snore-check',
      '/gp-list',
      '/phone-coaching',
      '/settings/evidence',
    ]
    for (const screen of screens) {
      await goTo(page, screen)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectBigButtons(page, screen)
    }
  })

  test('on every screen of a new driver\'s first two minutes', async ({ page }) => {
    test.skip(!f.demoFreshStart, 'Starting as a new driver is switched off in app.settings.ts')
    await walkTheFirstTwoMinutes(page, expectBigButtons)
  })

  test('in the chats, the pop-up sheets and the diabetes questions', async ({ page }) => {
    await enterDemo(page)

    await page.getByRole('button', { name: words('today.changeShift') }).click()
    await expectBigButtons(page, 'the "What is today?" sheet')
    await page.keyboard.press('Escape')

    await openTab(page, 'coach')
    await expectBigButtons(page, 'AI coach, before it is turned on')
    await page.getByRole('button', { name: words('coach.ai.turnOn') }).click()
    await expectBigButtons(page, 'AI coach')
    await page.getByLabel(words('coach.ai.inputLabel')).fill('I have chest pain')
    await page.getByRole('button', { name: words('coach.send') }).click()
    await expect(page.getByRole('alert').first()).toBeVisible()
    await expectBigButtons(page, 'AI coach with the 000 card')
    await page.getByRole('button', { name: words('coach.ai.seeButton') }).click()
    await expect(page.getByRole('dialog').getByRole('switch')).toHaveCount(2)
    await expectBigButtons(page, 'the "What the AI is told" sheet')
    await page.keyboard.press('Escape')
    await page.getByRole('tab', { name: words('coach.tab.human') }).click()
    await expectBigButtons(page, 'Your coach')

    await goTo(page, '/body/blood-pressure')
    await page.getByRole('button', { name: words('body.add.bp') }).click()
    await expectBigButtons(page, 'the "Add blood pressure" sheet')
    await page.keyboard.press('Escape')

    if (appSettings.features.ausdriskInApp) {
      await goTo(page, '/diabetes-check')
      await page.getByRole('button', { name: new RegExp(`${words('diabetes.start')}|${words('diabetes.startAgain')}`) }).click()
      await expectBigButtons(page, 'the first diabetes question')
    }

    if (appSettings.features.snoreCheck) {
      const snore = content.snoreCheck
      await goTo(page, '/snore-check')
      await page.getByRole('button', { name: new RegExp(`^(${words('snore.start')}|${words('snore.startAgain')})$`) }).click()
      await expectBigButtons(page, 'the first snore check question')
      for (const question of snore.questions) {
        await page.getByRole('radiogroup', { name: question.text }).getByRole('radio', { name: snore.answers.yes, exact: true }).click()
      }
      await expect(page.getByRole('heading', { level: 1, name: words('snore.resultTitle') })).toBeVisible()
      await expectBigButtons(page, 'the snore check result')
      await page.getByRole('button', { name: words('snore.save') }).click()
      await expect(page.getByText(words('snore.savedNote'))).toBeVisible()
      await expectBigButtons(page, 'the snore check result, once saved')
    }

    if (appSettings.features.gpList) {
      // By now there is something on the list that is not booked, so every button on the screen shows.
      await goTo(page, '/gp-list')
      await expect(page.getByRole('heading', { level: 1, name: words('gp.title') })).toBeVisible()
      await expectBigButtons(page, 'My GP list')
      await page.getByRole('button', { name: words('gp.drop') }).click()
      await expectBigButtons(page, 'the "Stop these reminders?" sheet')
      await page.keyboard.press('Escape')
      await goTo(page, '/')
      await expect(page.getByRole('region', { name: words('today.nextUp.label') })).toBeVisible()
      await expectBigButtons(page, 'Today with a GP reminder')
    }
  })
})

test.describe('Colours and text size', () => {
  test('starts in night colours, with the colours from the settings file', async ({ page }) => {
    await page.goto('./')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    const background = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--c-bg').trim())
    expect(background.toLowerCase()).toBe(appSettings.colours.dark.background.toLowerCase())
    await expect(page).toHaveTitle(new RegExp(appSettings.name))
  })

  test('day colours and bigger text can be chosen, and the phone remembers them', async ({ page }) => {
    await enterDemo(page)
    await goTo(page, '/settings')
    const sizeBefore = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))

    await page.getByRole('group', { name: words('settings.theme') }).getByRole('button', { name: words('settings.themeLight') }).click()
    await page.getByRole('group', { name: words('settings.textSize') }).getByRole('button', { name: words('settings.textXl') }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    const sizeAfter = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))
    expect(sizeAfter).toBeGreaterThan(sizeBefore)

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(page.locator('html')).toHaveAttribute('data-text', 'xl')
    await park(page)
  })

  test('nothing runs off the side of the screen, even with the biggest text', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('truckie.textSize', 'xl'))
    await enterDemo(page)
    const screens = ['/', '/pitstop', '/lap', '/programs', '/food', '/body', '/body/blood-pressure', '/body/waist', '/body/weight', '/body/sleep', '/diabetes-check', '/coach', '/more', '/habits', '/progress', '/medical', '/roster', '/settings', '/settings/privacy', '/snore-check', '/gp-list', '/phone-coaching', '/settings/evidence']
    for (const screen of screens) {
      await goTo(page, screen)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow, `sideways overflow on ${screen}`).toBeLessThanOrEqual(1)
      // And nothing is hidden off the edge inside a part of the screen that scrolls.
      await expectNothingOffTheSide(page, screen)
    }
    await reopen(page)
  })

  test('nothing runs off the side in a new driver\'s first two minutes, even with the biggest text', async ({ page }) => {
    test.skip(!f.demoFreshStart, 'Starting as a new driver is switched off in app.settings.ts')
    await page.addInitScript(() => localStorage.setItem('truckie.textSize', 'xl'))
    await page.goto('./')
    await expect(page.locator('html')).toHaveAttribute('data-text', 'xl')
    await park(page)
    await expectNothingOffTheSide(page, 'welcome')
    await walkTheFirstTwoMinutes(page, expectNothingOffTheSide)
  })
})
