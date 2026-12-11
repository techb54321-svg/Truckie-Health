/**
 * Road safety and easy reading: big buttons on every screen, night colours by default,
 * and text that can be made bigger.
 */
import { expect, test, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { agree, answerMoment, backToToday, changeCard, closeStep, dayListHeading, enterDemo, finishCheckin, goTo, gpReminder, oneMore, openCheckin, openDay, openTab, park, pickWeek, reopen, sleepButton, startAsNew, startProgram, todayDrawn, todayHeading, words, wordsPattern } from './helpers.ts'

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

  if (!f.threeRisks) {
    // With the three lights there is no program to pick: the app starts the one that fits.
    await expect(page.getByRole('button', { name: words('onboarding.program.start'), exact: true })).toBeVisible()
    await check(page, 'set-up: the program')
    if (f.startingCheck) {
      await page.getByRole('button', { name: words('onboarding.check.otherPrograms') }).click()
      await check(page, 'set-up: the program, with every program showing')
    }
  }
  await startProgram(page)
  await todayDrawn(page)
  await check(page, 'a new driver\'s Today')
  if (f.threeRisks) {
    // Each card the three-lights Today can open up, one after the other: putting one off brings up the next.
    for (let turn = 1; turn <= 6; turn++) {
      const notNow = page.locator('main').getByRole('button', { name: words('common.notNow'), exact: true })
      if (!(await notNow.count())) break
      await notNow.first().click()
      await check(page, `a new driver's Today, after "Not now" number ${turn}`)
    }
    // With nothing left to put off, the card on offer is the first change, with the button that starts it.
    await expect(changeCard(page).getByRole('button', { name: words('change.start'), exact: true })).toBeVisible()
    await goTo(page, '/change')
    await expect(page.getByRole('radiogroup', { name: words('change.chooseTitle') })).toBeVisible()
    await check(page, 'a new driver\'s "Your one change"')
    await goTo(page, '/')
    await todayDrawn(page)
  }
  await walkTheGuidedSteps(page, check, false)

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

/**
 * Steps 1 and 2 of the day, from the main button on the day's list: the check-in, "Where are
 * you at?", the routine on offer and, when asked to play it, the routine itself and the finish
 * screen. Runs the same check on every screen on the way. Starts and ends on Today.
 */
async function walkTheGuidedSteps(page: Page, check: (page: Page, screen: string) => Promise<void>, play: boolean): Promise<void> {
  if (!f.pitStop) return
  // With the three lights the day's list is a screen of its own, one tap from Today.
  await openDay(page)
  if (f.threeRisks) await check(page, '"More for today"')
  await openCheckin(page)
  await check(page, 'step 1: the check-in')
  await finishCheckin(page)
  await check(page, 'step 1: the check-in, with every question answered')
  await page.getByRole('button', { name: words('pitstop.checkin.next') }).click()

  // On a day off the stretch does not ask where the driver is at.
  const asks = page.getByRole('heading', { level: 1, name: content.pitStop.question })
  const offered = page.getByRole('button', { name: words('pitstop.move.start'), exact: true })
  await expect(asks.or(offered)).toBeVisible()
  if (await asks.count()) await check(page, 'step 2: "Where are you at?"')
  await answerMoment(page)
  await check(page, 'step 2: the routine on offer')
  if (!play) {
    await closeStep(page)
    await backToToday(page)
    return
  }

  await offered.click()
  await expect(page.getByRole('timer')).toBeVisible()
  await check(page, 'step 2: the routine, playing')
  for (;;) {
    const finish = page.getByRole('button', { name: words('programs.finishRoutine') })
    if (await finish.count()) {
      await finish.click()
      break
    }
    await page.getByRole('button', { name: words('programs.nextStep') }).click()
  }
  await expect(page.getByRole('heading', { level: 1, name: words('pitstop.done.title') })).toBeVisible()
  await check(page, 'step 2: the finish screen')
  await page.getByRole('button', { name: words('pitstop.done.backToToday') }).click()
  await expect(dayListHeading(page)).toBeVisible()
  await check(page, 'the day\'s list, with steps 1 and 2 done')
  await backToToday(page)
  await todayDrawn(page)
  await check(page, 'Today, with steps 1 and 2 done')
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
      // Added with the three lights. With them switched off these two just show Today again.
      '/day',
      '/change',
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

  test('on the check-in and the stretch, all the way to the finish screen', async ({ page }) => {
    test.skip(!f.pitStop, 'The guided stretch is switched off in app.settings.ts')
    await enterDemo(page)
    await walkTheGuidedSteps(page, expectBigButtons, true)
  })

  test('in the chats, the pop-up sheets and the diabetes questions', async ({ page }) => {
    await enterDemo(page)

    await page.getByRole('button', { name: wordsPattern('today.shiftChip') }).click()
    await expect(page.getByRole('dialog', { name: words('today.shiftSheetTitle') })).toBeVisible()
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
    if (f.threeRisks) {
      // With the three lights, the made-up driver has booked a visit for everything on their GP list.
      // A high reading puts something on it that is not booked yet, so the list shows every button it has.
      const sheet = page.getByRole('dialog', { name: words('body.add.bp') })
      await sheet.getByLabel(words('body.systolicLong')).fill('152')
      await sheet.getByLabel(words('body.diastolicLong')).fill('94')
      await sheet.getByRole('button', { name: words('common.save') }).click()
      await expect(sheet).toHaveCount(0)
    } else await page.keyboard.press('Escape')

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
      await expect((f.threeRisks ? gpReminder(page) : oneMore(page)).getByRole('button', { name: words('gp.open') })).toBeVisible()
      await expectBigButtons(page, 'Today with a GP reminder')
    }

    if (f.demoFreshStart) {
      // The question asked once of someone who comes back to a demo an earlier version left here.
      await page.evaluate(() => localStorage.removeItem('truckie.demoTour'))
      await reopen(page)
      await expect(page.getByRole('dialog', { name: words('auth.demoChanged.title') })).toBeVisible()
      await expectBigButtons(page, 'the "This demo has changed" sheet')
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
    const screens = ['/', '/day', '/change', '/pitstop', '/lap', '/programs', '/food', '/body', '/body/blood-pressure', '/body/waist', '/body/weight', '/body/sleep', '/diabetes-check', '/coach', '/more', '/habits', '/progress', '/medical', '/roster', '/settings', '/settings/privacy', '/snore-check', '/gp-list', '/phone-coaching', '/settings/evidence']
    for (const screen of screens) {
      await goTo(page, screen)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow, `sideways overflow on ${screen}`).toBeLessThanOrEqual(1)
      // And nothing is hidden off the edge inside a part of the screen that scrolls.
      await expectNothingOffTheSide(page, screen)
    }
    await goTo(page, '/')
    await expect(todayHeading(page)).toBeVisible()
    await walkTheGuidedSteps(page, expectNothingOffTheSide, true)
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
