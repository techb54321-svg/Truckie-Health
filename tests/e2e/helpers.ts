/** Shared steps for the phone-browser tests. */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, type Locator, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'

const WORDING_DIR = fileURLToPath(new URL('../../src/locales/en-AU/', import.meta.url))
const files = new Map<string, Record<string, unknown>>()

function lookUp(key: string): string {
  const [file, ...path] = key.split('.') as [string, ...string[]]
  if (!files.has(file)) files.set(file, JSON.parse(readFileSync(`${WORDING_DIR}${file}.json`, 'utf8')) as Record<string, unknown>)
  let at: unknown = files.get(file)
  for (const part of path) at = (at as Record<string, unknown> | undefined)?.[part]
  if (typeof at !== 'string') throw new Error(`No wording found for "${key}"`)
  return at
}

/**
 * The app's own wording, read from src/locales. The tests use it instead of typing the words
 * in again, so changing the wording of a button does not break a test.
 */
export function words(key: string, values: Record<string, string | number> = {}): string {
  return lookUp(key).replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values[name] ?? (name === 'appName' ? appSettings.name : '')))
}

/** The same wording as a pattern, where each blank (like the number of points) matches anything. */
export function wordsPattern(key: string): RegExp {
  const escaped = lookUp(key).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^${escaped.replace(/\\\{\\\{\w+\\\}\\\}/g, '(.+?)')}$`)
}

/** The "Are you parked?" question that covers the app whenever it is opened. */
export function parkedCheck(page: Page): Locator {
  return page.getByRole('dialog', { name: words('parked.title') })
}

/** Answers "Yes, I'm parked". */
export async function park(page: Page): Promise<void> {
  await page.getByRole('button', { name: words('parked.yes') }).click()
  await expect(parkedCheck(page)).toHaveCount(0)
}

export function todayHeading(page: Page): Locator {
  return page.getByRole('heading', { level: 1, name: words('today.title') })
}

/** Opens the app, says "I'm parked", and starts the demo with its made-up driver. */
export async function enterDemo(page: Page): Promise<void> {
  await page.goto('./')
  await park(page)
  await page.getByRole('button', { name: words('auth.tryDemo') }).click()
  await expect(todayHeading(page)).toBeVisible()
}

/** Taps one of the five big tabs along the bottom. */
export async function openTab(page: Page, tab: 'today' | 'programs' | 'food' | 'body' | 'coach'): Promise<void> {
  await page.getByRole('navigation', { name: words('nav.label') }).getByRole('link', { name: words(`nav.${tab}`) }).click()
}

/** Goes straight to a screen by its address inside the app, like following a link. */
export async function goTo(page: Page, path: string): Promise<void> {
  await page.evaluate((hash) => {
    location.hash = hash
  }, `#${path}`)
}

/**
 * Types into an empty box one key at a time, the way a thumb does on a phone keyboard, then
 * checks the cursor is still in the box. (Dropping the whole text in at once would hide a box
 * that loses the cursor, and shuts the keyboard, after the first key.)
 */
export async function typeInto(box: Locator, text: string): Promise<void> {
  await box.click()
  await box.pressSequentially(text)
  await expect(box).toBeFocused()
  await expect(box).toHaveValue(text)
}

/** Closes the app and opens it again. The parked question comes first, as always. */
export async function reopen(page: Page): Promise<void> {
  await page.reload()
  await expect(parkedCheck(page)).toBeVisible()
  await park(page)
}

/** The three tasks on the Today screen, in order. */
export function todayTasks(page: Page): Locator {
  return page.locator('main ul > li > button[aria-pressed]')
}

/** The points shown in the chip at the top of Today. */
export async function pointsOnToday(page: Page): Promise<number> {
  const chip = page.getByRole('button', { name: wordsPattern('today.progressChip') })
  const label = (await chip.getAttribute('aria-label')) ?? ''
  const found = wordsPattern('today.progressChip').exec(label)
  // The wording has two blanks: days in the streak, then points.
  return Number(found?.[2])
}

/** How many points each action earns (the app's own rules file). */
export function pointsFor(action: 'checkin' | 'task' | 'habit' | 'body' | 'routine' | 'ausdrisk'): number {
  const rules = JSON.parse(readFileSync(fileURLToPath(new URL('../../src/domain/points-rules.json', import.meta.url)), 'utf8')) as { awards: Record<string, number> }
  return rules.awards[action]!
}

/** Names of the stores the app keeps on the phone. */
export function storesOnPhone(page: Page): Promise<string[]> {
  return page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name ?? ''))
}
