/**
 * The parts added after the evidence review, in a phone-sized browser: the snore check keeps
 * only its result, the GP list lays the visit out as numbered steps and remembers a visit after
 * the app is closed, Today offers one other thing at a time under the day's steps, and
 * "Not now" is remembered.
 */
import { expect, test, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { enterDemo, goTo, keptRows, mainButtons, nextStepCard, oneMore, openTab, reopen, SNORE_ROW_FIELDS, todayHeading, todayTasks, words, wordsPattern } from './helpers.ts'

const snore = content.snoreCheck
const gpList = content.followUp
const longHaul = content.longHaul
const f = appSettings.features

function safetyCard(action: string) {
  const id = (content.safety.actionCards as Record<string, string>)[action]
  return content.safety.cards.find((c) => c.id === id)!
}

/** The heading of the one other thing Today is offering. */
const offered = (page: Page, title: string) => oneMore(page).getByRole('heading', { level: 3, name: title, exact: true })

test.describe('After the evidence review', () => {
  test.skip(!f.snoreCheck || !f.gpList || !f.longHaul, 'These parts are switched off in app.settings.ts')

  test.beforeEach(async ({ page }) => {
    await enterDemo(page)
  })

  test('the snore check keeps only its result, and puts snoring on the GP list', async ({ page }) => {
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

  test('Today offers one other thing at a time, and "Not now" is remembered', async ({ page }) => {
    // The made-up driver has one check left to do: the snore check.
    await expect(todayTasks(page)).toHaveCount(3)
    await expect(oneMore(page)).toHaveCount(1)
    await expect(offered(page, snore.name)).toBeVisible()
    await expect(oneMore(page).getByText(longHaul.yearly.snoreCheck.text)).toBeVisible()
    // His driver medical is coming up too. Its countdown is a row of its own, outside the one other thing.
    const medical = page.getByRole('button', { name: new RegExp(`^${words('medical.dueIn_other', { count: '\\d+' })}`) })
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
    await goTo(page, '/body/blood-pressure')
    await page.getByRole('button', { name: words('body.add.bp') }).click()
    const sheet = page.getByRole('dialog', { name: words('body.add.bp') })
    await sheet.getByLabel(words('body.systolicLong')).fill('152')
    await sheet.getByLabel(words('body.diastolicLong')).fill('94')
    await sheet.getByRole('button', { name: words('common.save') }).click()
    await expect(sheet).toHaveCount(0)

    await openTab(page, 'today')
    const card = oneMore(page)
    await expect(card).toHaveCount(1)
    await expect(offered(page, safetyCard('gp').title)).toBeVisible()
    await expect(card.getByText(gpList.topics.find((t) => t.id === 'bp')!.name)).toBeVisible()
    // The reminder sits under the step that is opened up, and that step keeps the one main button.
    const step = nextStepCard(page, 'checkin')
    const stepBox = (await step.boundingBox())!
    const cardBox = (await card.boundingBox())!
    expect(stepBox.y + stepBox.height).toBeLessThanOrEqual(cardBox.y)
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
    await goTo(page, '/body/blood-pressure')
    await page.getByRole('button', { name: words('body.add.bp') }).click()
    const sheet = page.getByRole('dialog', { name: words('body.add.bp') })
    await sheet.getByLabel(words('body.systolicLong')).fill('186')
    await sheet.getByLabel(words('body.diastolicLong')).fill('112')
    await sheet.getByRole('button', { name: words('common.save') }).click()
    await expect(sheet).toHaveCount(0)

    await openTab(page, 'today')
    const card = oneMore(page)
    await expect(offered(page, safetyCard('urgent').title)).toBeVisible()
    await expect(card.getByRole('button', { name: words('common.notNow') })).toHaveCount(0)
    const cardBox = (await card.boundingBox())!
    const stepBox = (await nextStepCard(page, 'checkin').boundingBox())!
    expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(stepBox.y)
  })

  test('each coaching line is a button that rings the number shown', async ({ page }) => {
    test.skip(!f.phoneCoaching, 'Free phone coaching is switched off in app.settings.ts')
    await goTo(page, '/phone-coaching')
    await expect(page.getByRole('heading', { level: 1, name: words('more.phoneCoaching.title') })).toBeVisible()
    for (const service of content.phoneCoaching.services) {
      const card = page.getByRole('listitem').filter({ hasText: service.place })
      await expect(card.getByRole('link', { name: words('about.call', { number: service.phone }) })).toHaveAttribute('href', `tel:${service.tel}`)
    }
  })
})
