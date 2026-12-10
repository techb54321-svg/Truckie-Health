/** Shared steps for the phone-browser tests. */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, type Locator, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'

const f = appSettings.features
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

/** The words on the welcome screen's big button in the demo. It depends on the switches in app.settings.ts. */
export function welcomeMainButton(): string {
  if (!f.demoFreshStart) return words('auth.tryDemo')
  return words(f.startingCheck ? 'auth.startCheck' : 'auth.startFresh')
}

/** Opens the app, says "I'm parked", and starts as a brand-new driver. Stops at the consent screen. */
export async function startAsNew(page: Page): Promise<void> {
  await page.goto('./')
  await park(page)
  await page.getByRole('button', { name: welcomeMainButton() }).click()
  await expect(page.getByRole('heading', { name: words('onboarding.consent.title') })).toBeVisible()
}

/** Ticks both boxes on the consent screen and carries on. */
export async function agree(page: Page): Promise<void> {
  await page.getByRole('switch', { name: words('onboarding.consent.adult') }).click()
  await page.getByRole('switch', { name: words('onboarding.consent.agree') }).click()
  await page.getByRole('button', { name: words('onboarding.consent.continue') }).click()
}

/** The words on the sleep button for a number of hours: "3 or less", "7", "10 or more". */
export function sleepButton(hours: number): string {
  const tap = content.frontDoor.sleepTap
  if (hours === tap.hours[0]) return tap.lowestLabel
  if (hours === tap.hours.at(-1)) return tap.highestLabel
  return String(hours)
}

export interface SetUpChoices {
  /** The usual week to pick. Nights, unless a test says otherwise. */
  roster?: 'day' | 'night' | 'longhaul' | 'mixed'
  /** The hours button to tap on the sleep step. Left out, the driver taps "Skip". */
  sleepHours?: number
  /** Answers the snore questions: "yes" to the ones named, "no" to the rest. Left out, the driver taps "Skip these". */
  snoreYesTo?: readonly string[]
}

/** "What is your usual week?" */
export async function pickWeek(page: Page, roster: NonNullable<SetUpChoices['roster']>): Promise<void> {
  await page.getByRole('radio').filter({ hasText: words(`onboarding.roster.${roster}`) }).click()
  await page.getByRole('button', { name: words('common.continue'), exact: true }).click()
}

/** The starting check inside set-up: the sleep question, then the snore questions. Stops at "Where you stand". */
export async function answerStartingCheck(page: Page, choices: SetUpChoices): Promise<void> {
  const sleep = page.getByRole('group', { name: content.frontDoor.sleepTap.question })
  await expect(sleep).toBeVisible()
  if (choices.sleepHours === undefined) await page.getByRole('button', { name: words('onboarding.check.skip'), exact: true }).click()
  else await sleep.getByRole('button', { name: sleepButton(choices.sleepHours), exact: true }).click()

  if (f.snoreCheck) {
    const snore = content.snoreCheck
    if (choices.snoreYesTo === undefined) await page.getByRole('button', { name: words('onboarding.check.skipQuestions') }).click()
    else {
      for (const question of snore.questions) {
        const answer = choices.snoreYesTo.includes(question.id) ? snore.answers.yes : snore.answers.no
        await page.getByRole('radiogroup', { name: question.text }).getByRole('radio', { name: answer, exact: true }).click()
      }
    }
  }
  await expect(page.getByRole('heading', { level: 1, name: content.frontDoor.report.title })).toBeVisible()
}

/**
 * First-time set-up, from the "usual week" step to the Today screen: the week, the starting
 * check (answered, or skipped when no answers are given), and the suggested program.
 */
export async function setUp(page: Page, choices: SetUpChoices = {}): Promise<void> {
  await pickWeek(page, choices.roster ?? 'night')
  if (f.startingCheck) {
    await answerStartingCheck(page, choices)
    const somethingToSave = choices.sleepHours !== undefined || (f.snoreCheck && choices.snoreYesTo !== undefined)
    await page.getByRole('button', { name: words(somethingToSave ? 'onboarding.check.save' : 'common.continue'), exact: true }).click()
  }
  await page.getByRole('button', { name: words('onboarding.program.start'), exact: true }).click()
  await expect(todayHeading(page)).toBeVisible()
}

/** Taps one of the big tabs along the bottom. */
export async function openTab(page: Page, tab: 'today' | 'stops' | 'body' | 'coach'): Promise<void> {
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

/**
 * One question of the daily check-in. Only one shows at a time, so this taps the small button
 * for that area first (its name starts with the area's name), then hands back the question.
 */
export async function checkinQuestion(page: Page, areaName: string, question: string): Promise<Locator> {
  await checkinChip(page, areaName).click()
  const group = page.getByRole('group', { name: question })
  await expect(group).toBeVisible()
  return group
}

/** The small button for one area in the check-in. Its name says the area and today's answer. */
export function checkinChip(page: Page, areaName: string): Locator {
  const escaped = areaName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return page.getByRole('button', { name: new RegExp(`^${escaped}: `) })
}

/**
 * Starts a pit stop from Today and gets it to its first step. On a work day the pit stop first
 * asks where the driver is at (this answers "on a break"); on a day off it does not ask.
 */
export async function startPitStop(page: Page, onBreak: string): Promise<void> {
  await page.getByRole('button', { name: words('today.pitStop.start') }).click()
  // The pit stop has its own close button, so this waits until Today has gone and the pit stop is up.
  await expect(page.getByRole('button', { name: words('pitstop.leave') })).toBeVisible()
  const answer = page.getByRole('button', { name: onBreak })
  if (await answer.count()) await answer.click()
}

/**
 * Opens the daily check-in. It is the pit stop's first step, one tap from Today.
 * (With the pit stop switched off, the check-in sits on Today itself and there is nothing to open.)
 */
export async function openCheckin(page: Page): Promise<void> {
  if (!f.pitStop) return
  await startPitStop(page, content.pitStop.moments.find((m) => m.id === 'break')!.name)
  await expect(page.getByRole('heading', { level: 1, name: words('pitstop.checkin.title') })).toBeVisible()
}

/** Leaves the pit stop part-way and goes back to Today. What was answered stays answered. */
export async function leavePitStop(page: Page): Promise<void> {
  if (!f.pitStop) return
  await page.getByRole('button', { name: words('pitstop.leave') }).click()
  await expect(todayHeading(page)).toBeVisible()
}

/** Everything the phone has kept in one of its stores. */
export async function keptRows(page: Page, store: string): Promise<Record<string, unknown>[]> {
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
export const SNORE_ROW_FIELDS = ['id', 'localDate', 'outcome', 'contentVersion', 'deleted', 'updatedAt', 'dirty']

/** The points shown in the "Your progress" row on Today. */
export async function pointsOnToday(page: Page): Promise<number> {
  const chip = page.getByRole('button', { name: wordsPattern('today.progressChip') })
  const label = (await chip.getAttribute('aria-label')) ?? ''
  const found = wordsPattern('today.progressChip').exec(label)
  // The wording has two blanks: days in the streak, then points.
  return Number(found?.[2])
}

/** How many points each action earns (the app's own rules file). */
export function pointsFor(action: 'checkin' | 'checkinAll' | 'task' | 'habit' | 'body' | 'routine' | 'ausdrisk'): number {
  const rules = JSON.parse(readFileSync(fileURLToPath(new URL('../../src/domain/points-rules.json', import.meta.url)), 'utf8')) as { awards: Record<string, number> }
  return rules.awards[action]!
}

/** Names of the stores the app keeps on the phone. */
export function storesOnPhone(page: Page): Promise<string[]> {
  return page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name ?? ''))
}
