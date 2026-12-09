/**
 * Body check: readings get a traffic light and plain advice, a red-flag reading points to a
 * doctor, and the diabetes risk check keeps only the score.
 */
import { expect, test, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { enterDemo, goTo, words } from './helpers.ts'

function band(id: string) {
  const found = content.bloodPressure.bands.find((b) => b.id === id)
  if (!found) throw new Error(`No blood pressure band called "${id}"`)
  return found
}

/** Everything the phone has kept about the diabetes risk check. */
async function keptDiabetesRows(page: Page): Promise<Record<string, unknown>[]> {
  const rows = await page.evaluate(async () => {
    const names = (await indexedDB.databases()).map((d) => d.name ?? '').filter((n) => n.startsWith('truckie-'))
    const found: unknown[] = []
    for (const name of names) {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(name)
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      if (db.objectStoreNames.contains('ausdrisk')) {
        found.push(
          ...(await new Promise<unknown[]>((resolve, reject) => {
            const all = db.transaction('ausdrisk').objectStore('ausdrisk').getAll()
            all.onsuccess = () => resolve(all.result)
            all.onerror = () => reject(all.error)
          })),
        )
      }
      db.close()
    }
    return found
  })
  return rows as Record<string, unknown>[]
}

/** The only things a saved diabetes result may hold: a score and a risk level, never the answers. */
const DIABETES_ROW_FIELDS = ['id', 'localDate', 'score', 'band', 'contentVersion', 'deleted', 'updatedAt', 'dirty']

test.describe('Body check', () => {
  test.beforeEach(async ({ page }) => {
    await enterDemo(page)
  })

  test('a very high blood pressure reading shows a red light and says to see a doctor today', async ({ page }) => {
    await goTo(page, '/body/blood-pressure')
    await page.getByRole('button', { name: words('body.add.bp') }).click()
    const sheet = page.getByRole('dialog', { name: words('body.add.bp') })
    await sheet.getByLabel(words('body.systolicLong')).fill('186')
    await sheet.getByLabel(words('body.diastolicLong')).fill('112')
    await sheet.getByRole('button', { name: words('common.save') }).click()
    await expect(sheet).toHaveCount(0)

    const veryHigh = band('bp-very-high')
    expect(veryHigh.light).toBe('red')
    await expect(page.getByText('186/112').first()).toBeVisible()
    await expect(page.getByText(veryHigh.advice)).toBeVisible()
    const cardId = content.safety.actionCards[veryHigh.action as keyof typeof content.safety.actionCards]
    const card = content.safety.cards.find((c) => c.id === cardId)!
    await expect(page.getByRole('alert').filter({ hasText: card.title })).toBeVisible()
    // Advice only. The app never names a condition.
    await expect(page.locator('main')).not.toContainText(/you have (high blood pressure|hypertension)/i)
  })

  test('a reading can be typed one key at a time, after wiping what was in the box', async ({ page }) => {
    await goTo(page, '/body/blood-pressure')
    await page.getByRole('button', { name: words('body.add.bp') }).click()
    const sheet = page.getByRole('dialog', { name: words('body.add.bp') })
    const top = sheet.getByLabel(words('body.systolicLong'))
    const bottom = sheet.getByLabel(words('body.diastolicLong'))

    // The boxes start with the last reading in them. Rub it out with the keyboard, then type.
    for (const [box, digits] of [[top, '96'], [bottom, '62']] as const) {
      const before = await box.inputValue()
      expect(before).not.toBe('')
      await box.focus()
      await page.keyboard.press('End')
      for (let n = 0; n < before.length; n++) await page.keyboard.press('Backspace')
      await expect(box).toHaveValue('')
      await box.pressSequentially(digits)
      // The cursor is still in the box: the phone keyboard has not been shut after the first key.
      await expect(box).toBeFocused()
      await expect(box).toHaveValue(digits)
    }

    await sheet.getByRole('button', { name: words('common.save') }).click()
    await expect(sheet).toHaveCount(0)
    await expect(page.getByText('96/62').first()).toBeVisible()
  })

  test('a typing slip or an empty box is not saved, and is not quietly changed into another number', async ({ page }) => {
    await goTo(page, '/body/blood-pressure')
    await page.getByRole('button', { name: words('body.add.bp') }).click()
    const sheet = page.getByRole('dialog', { name: words('body.add.bp') })
    const top = sheet.getByLabel(words('body.systolicLong'))
    const slip = String(content.bloodPressure.input.systolic.max * 10)

    await top.fill('')
    await top.pressSequentially(slip)
    await sheet.getByRole('button', { name: words('common.save') }).click()
    await expect(sheet.getByRole('alert')).toHaveText(words('body.outOfRange'))
    await expect(top).toHaveValue(slip)

    await top.fill('')
    await sheet.getByRole('button', { name: words('common.save') }).click()
    await expect(sheet.getByRole('alert')).toHaveText(words('body.outOfRange'))
    await expect(top).toHaveValue('')
    await expect(sheet).toBeVisible()
    await expect(page.getByText(new RegExp(`^${slip}/`))).toHaveCount(0)
  })

  test('a number that cannot be right is not saved', async ({ page }) => {
    await goTo(page, '/body/blood-pressure')
    await page.getByRole('button', { name: words('body.add.bp') }).click()
    const sheet = page.getByRole('dialog', { name: words('body.add.bp') })
    await sheet.getByLabel(words('body.systolicLong')).fill('80')
    await sheet.getByLabel(words('body.diastolicLong')).fill('120')
    await sheet.getByRole('button', { name: words('common.save') }).click()
    await expect(sheet.getByRole('alert')).toHaveText(words('body.bpOrder'))
    await expect(sheet).toBeVisible()
  })

  test('the diabetes risk check asks which waist list fits before showing any waist sizes, and keeps only the score', async ({ page }) => {
    test.skip(!appSettings.features.ausdriskInApp, 'The in-app questions are switched off in app.settings.ts')
    const c = content.ausdrisk
    await goTo(page, '/diabetes-check')
    await page.getByRole('button', { name: new RegExp(`${words('diabetes.start')}|${words('diabetes.startAgain')}`) }).click()

    // Answer each question with its first choice until the waist step.
    const total = c.questions.length + 1
    for (let n = 1; n <= c.questions.length; n++) {
      await expect(page.getByText(words('diabetes.questionOf', { number: n, total }))).toBeVisible()
      await page.getByRole('radio').first().click()
    }
    await expect(page.getByText(words('diabetes.questionOf', { number: total, total }))).toBeVisible()

    // The waist step: no sizes to tap until the driver has said which list fits them.
    const groupQuestion = page.getByRole('radiogroup', { name: c.waist.groupQuestion.text })
    const sizes = page.getByRole('radiogroup', { name: c.waist.text })
    await expect(groupQuestion).toBeVisible()
    await expect(page.getByText(words('diabetes.waistGroupFirst'))).toBeVisible()
    await expect(sizes).toHaveCount(0)

    await groupQuestion.getByRole('radio').first().click()
    await expect(page.getByText(words('diabetes.waistGroupFirst'))).toHaveCount(0)
    await expect(sizes.getByRole('radio').first()).toBeVisible()
    // Picking a list is not an answer: the check stays on this step.
    await expect(page.getByText(words('diabetes.questionOf', { number: total, total }))).toBeVisible()

    await sizes.getByRole('radio').first().click()
    await expect(page.getByRole('heading', { level: 1, name: words('diabetes.resultTitle') })).toBeVisible()
    await expect(page.getByText(words('diabetes.notDiagnosis'))).toBeVisible()
    await expect(page.getByText(words('diabetes.saveNote'))).toBeVisible()

    await page.getByRole('button', { name: words('diabetes.save') }).click()
    await expect(page.getByRole('button', { name: words('diabetes.backToBody') })).toBeVisible()

    // What is kept on the phone: a score and a risk level. None of the answers.
    const kept = await keptDiabetesRows(page)
    expect(kept.length).toBeGreaterThan(0)
    for (const row of kept) expect(Object.keys(row).filter((k) => !DIABETES_ROW_FIELDS.includes(k))).toEqual([])
  })

  test('with the in-app questions switched off, the check points to the official tool and takes a typed score', async ({ page }) => {
    test.skip(appSettings.features.ausdriskInApp, 'The in-app questions are switched on in app.settings.ts')
    const c = content.ausdrisk
    await goTo(page, '/diabetes-check')
    await expect(page.getByText(words('diabetes.officialIntro'))).toBeVisible()
    await page.getByRole('button', { name: new RegExp(`${words('diabetes.start')}|${words('diabetes.startAgain')}`) }).click()

    // The official tool is one tap away, and none of the questions are on the screen.
    await expect(page.getByRole('link', { name: words('diabetes.openOfficial') })).toHaveAttribute('href', appSettings.links.ausdriskOfficial)
    await expect(page.getByRole('radio')).toHaveCount(0)
    for (const question of c.questions) await expect(page.getByText(question.text, { exact: true })).toHaveCount(0)

    // No score typed yet: no light, and nothing to save.
    const box = page.getByLabel(words('diabetes.typeScore'))
    await expect(box).toHaveValue('')
    await expect(page.getByText(words('diabetes.yourScore'), { exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: words('diabetes.save') })).toHaveCount(0)

    // Typed one key at a time, like a thumb on the phone keyboard.
    const high = c.bands[0]
    await box.pressSequentially(String(high.range.from + 2))
    await expect(box).toBeFocused()
    await expect(page.getByText(high.title)).toBeVisible()
    await expect(page.getByText(high.advice)).toBeVisible()
    await expect(page.getByText(words('diabetes.notDiagnosis'))).toBeVisible()

    await page.getByRole('button', { name: words('diabetes.save') }).click()
    await expect(page.getByRole('button', { name: words('diabetes.backToBody') })).toBeVisible()
    const kept = await keptDiabetesRows(page)
    expect(kept.some((row) => row.score === high.range.from + 2 && row.band === high.id)).toBe(true)
    for (const row of kept) expect(Object.keys(row).filter((k) => !DIABETES_ROW_FIELDS.includes(k))).toEqual([])
  })
})
