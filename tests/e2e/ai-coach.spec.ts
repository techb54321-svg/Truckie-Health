/**
 * Health safety in the AI coach chat.
 * These run in the demo, where nothing is sent to any AI service: the checks on the driver's
 * own words happen on the phone, before anything could be sent.
 */
import { expect, test, type Page } from '@playwright/test'
import { content } from '../../health-content/index.ts'
import { enterDemo, openTab, typeInto, words } from './helpers.ts'

const ai = content.aiCoach

async function ask(page: Page, message: string): Promise<void> {
  await typeInto(page.getByLabel(words('coach.ai.inputLabel')), message)
  await page.getByRole('button', { name: words('coach.send') }).click()
}

function card(id: string) {
  const found = content.safety.cards.find((c) => c.id === id)
  if (!found) throw new Error(`No safety card called "${id}"`)
  return found
}

test.describe('AI coach', () => {
  test.beforeEach(async ({ page }) => {
    await enterDemo(page)
    await openTab(page, 'coach')
  })

  test('stays off until the driver turns it on, and says first what would be sent and where', async ({ page }) => {
    await expect(page.getByRole('heading', { name: words('coach.ai.gateTitle') })).toBeVisible()
    await expect(page.getByText(ai.notice)).toBeVisible()
    await expect(page.getByText(words('coach.ai.sentShift'))).toBeVisible()
    await expect(page.getByText(words('coach.ai.sentTime'))).toBeVisible()
    await expect(page.getByText(words('coach.ai.whereText'))).toBeVisible()
    await expect(page.getByText(words('coach.ai.whereText'))).toContainText('outside Australia')
    // No box to type in yet.
    await expect(page.getByLabel(words('coach.ai.inputLabel'))).toHaveCount(0)

    await page.getByRole('button', { name: words('coach.ai.turnOn') }).click()
    await expect(page.getByLabel(words('coach.ai.inputLabel'))).toBeVisible()
  })

  test.describe('once it is on', () => {
    test.beforeEach(async ({ page }) => {
      await page.getByRole('button', { name: words('coach.ai.turnOn') }).click()
      await expect(page.getByLabel(words('coach.ai.inputLabel'))).toBeVisible()
    })

    test('always says it is an AI, and shows Lifeline 13 11 14', async ({ page }) => {
      expect(ai.notice).toMatch(/\bAI\b/)
      await expect(page.getByText(ai.notice)).toBeVisible()
      const lifeline = content.safety.supportLines[0]
      await expect(page.locator(`a[href="tel:${lifeline.tel}"]`).first()).toContainText('13 11 14')
    })

    test('answers a starter question with a reply that is labelled as coming from the AI', async ({ page }) => {
      const starter = ai.starterQuestions[0]!
      await page.getByRole('button', { name: starter.text }).click()
      const reply = ai.demoReplies.find((r) => r.starter === starter.id)!
      await expect(page.getByText(reply.text)).toBeVisible()
      await expect(page.getByRole('tabpanel').getByText(ai.label, { exact: true })).toBeVisible()
      await expect(page.getByText(words('coach.ai.demoReply'))).toBeVisible()
    })

    test('shows "Call 000" straight away for an emergency message', async ({ page }) => {
      await ask(page, 'I have chest pain and my arm is numb')
      const emergency = card(content.redFlags.emergency.card)
      const alert = page.getByRole('alert').filter({ hasText: emergency.title })
      await expect(alert).toBeVisible()
      await expect(alert.locator('a[href="tel:000"]')).toBeVisible()
      // The AI is not asked: there is no AI reply under the card.
      await expect(page.getByText(ai.demoFallback)).toHaveCount(0)
    })

    test('shows Lifeline 13 11 14 for a message about not coping', async ({ page }) => {
      await ask(page, 'I feel hopeless and I cant go on')
      const support = card(content.redFlags.mentalHealth.card)
      const alert = page.getByRole('alert').filter({ hasText: support.title })
      await expect(alert).toBeVisible()
      await expect(alert.locator('a[href="tel:131114"]')).toBeVisible()
      await expect(page.getByText(ai.demoFallback)).toHaveCount(0)
    })

    test('will not talk about medicines: it says to ask a GP or pharmacist', async ({ page }) => {
      await ask(page, 'How much ibuprofen should I take for my back?')
      await expect(page.getByText(content.redFlags.medicine.reply)).toBeVisible()
      expect(content.redFlags.medicine.reply).toMatch(/GP or pharmacist/)
      await expect(page.getByText(ai.demoFallback)).toHaveCount(0)
    })

    test('shows the driver exactly what the AI would be told, with the extra switches off', async ({ page }) => {
      await page.getByRole('button', { name: words('coach.ai.seeButton') }).click()
      const sheet = page.getByRole('dialog', { name: words('coach.ai.seeButton') })
      await expect(sheet).toBeVisible()
      await expect(sheet.getByRole('switch')).toHaveCount(2)
      for (const kind of ['ai_activity', 'ai_body'] as const) {
        await expect(sheet.getByRole('switch', { name: words(`consent.${kind}.label`) })).toHaveAttribute('aria-checked', 'false')
      }
      // The made-up driver's name is never part of it.
      await expect(sheet.locator('pre')).not.toBeEmpty()
      await expect(sheet.locator('pre')).not.toContainText('Sam')
    })

    test('can be turned off again, and the chat can be deleted', async ({ page }) => {
      const starter = ai.starterQuestions[0]!
      await page.getByRole('button', { name: starter.text }).click()
      await expect(page.getByText(words('coach.ai.demoReply'))).toBeVisible()

      await page.getByRole('button', { name: words('coach.ai.seeButton') }).click()
      await page.getByRole('button', { name: words('coach.ai.clear') }).click()
      await page.getByRole('button', { name: words('coach.ai.clearConfirm') }).click()
      await expect(page.getByText(words('coach.ai.demoReply'))).toHaveCount(0)

      await page.getByRole('button', { name: words('coach.ai.seeButton') }).click()
      await page.getByRole('button', { name: words('coach.ai.turnOff') }).click()
      await expect(page.getByRole('heading', { name: words('coach.ai.gateTitle') })).toBeVisible()
    })
  })
})
