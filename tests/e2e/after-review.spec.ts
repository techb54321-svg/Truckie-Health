/**
 * The parts added after the evidence review, in a phone-sized browser: the snore check keeps
 * only its result, the GP list remembers a visit after the app is closed, a GP reminder sits
 * above everything else on Today, and "Not now" is remembered.
 */
import { expect, test, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { enterDemo, goTo, openTab, reopen, todayHeading, todayTasks, words, wordsPattern } from './helpers.ts'

const snore = content.snoreCheck
const gpList = content.followUp
const longHaul = content.longHaul
const f = appSettings.features

/** Everything the phone has kept in one of its stores. */
async function keptRows(page: Page, store: string): Promise<Record<string, unknown>[]> {
  const rows = await page.evaluate(async (storeName) => {
    const names = (await indexedDB.databases()).map((d) => d.name ?? '').filter((n) => n.startsWith('truckie-'))
    const found: unknown[] = []
    for (const name of names) {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(name)
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      if (db.objectStoreNames.contains(storeName)) {
        found.push(
          ...(await new Promise<unknown[]>((resolve, reject) => {
            const all = db.transaction(storeName).objectStore(storeName).getAll()
            all.onsuccess = () => resolve(all.result)
            all.onerror = () => reject(all.error)
          })),
        )
      }
      db.close()
    }
    return found
  }, store)
  return rows as Record<string, unknown>[]
}

/** The only things a saved snore check may hold: which of the three results it was, never an answer. */
const SNORE_ROW_FIELDS = ['id', 'localDate', 'outcome', 'contentVersion', 'deleted', 'updatedAt', 'dirty']

function safetyCard(action: string) {
  const id = (content.safety.actionCards as Record<string, string>)[action]
  return content.safety.cards.find((c) => c.id === id)!
}

const nextUp = (page: Page) => page.getByRole('region', { name: words('today.nextUp.label') })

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
    await expect(page.getByText(words('gp.bookedTag'), { exact: true })).toHaveCount(3)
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

  test('Today shows one "next up" card, and "Not now" is remembered', async ({ page }) => {
    const title = longHaul.yearly.snoreCheck.title
    await expect(nextUp(page)).toHaveCount(1)
    await expect(nextUp(page).getByRole('heading', { name: title })).toBeVisible()

    await nextUp(page).getByRole('button', { name: words('common.notNow') }).click()
    await expect(page.getByRole('heading', { name: title })).toHaveCount(0)

    await reopen(page)
    await expect(todayHeading(page)).toBeVisible()
    await expect(todayTasks(page)).toHaveCount(3)
    await expect(page.getByRole('heading', { name: title })).toHaveCount(0)
    expect(await nextUp(page).count()).toBeLessThanOrEqual(1)
  })

  test('a high reading puts a GP reminder at the top of Today, above the pit stop', async ({ page }) => {
    test.skip(!f.pitStop, 'The pit stop is switched off in app.settings.ts')
    await goTo(page, '/body/blood-pressure')
    await page.getByRole('button', { name: words('body.add.bp') }).click()
    const sheet = page.getByRole('dialog', { name: words('body.add.bp') })
    await sheet.getByLabel(words('body.systolicLong')).fill('152')
    await sheet.getByLabel(words('body.diastolicLong')).fill('94')
    await sheet.getByRole('button', { name: words('common.save') }).click()
    await expect(sheet).toHaveCount(0)

    await openTab(page, 'today')
    const card = nextUp(page)
    await expect(card).toHaveCount(1)
    await expect(card.getByRole('heading', { name: safetyCard('gp').title })).toBeVisible()
    await expect(card.getByText(gpList.topics.find((t) => t.id === 'bp')!.name)).toBeVisible()
    const pitStop = page.getByRole('region', { name: words('today.pitStop.title') })
    const cardBox = (await card.boundingBox())!
    const pitStopBox = (await pitStop.boundingBox())!
    expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(pitStopBox.y)

    await card.getByRole('button', { name: words('gp.open') }).click()
    await expect(page.getByRole('heading', { level: 1, name: words('gp.title') })).toBeVisible()
    await expect(page.getByText('152/94').first()).toBeVisible()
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
