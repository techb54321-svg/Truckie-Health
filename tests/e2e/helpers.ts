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

/** The title of the Today screen. (Exact, so that "More for today" is not taken for it.) */
export function todayHeading(page: Page): Locator {
  return page.getByRole('heading', { level: 1, name: words('today.title'), exact: true })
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
  if (!f.startingCheck) return words('auth.startFresh')
  return words(f.threeRisks ? 'auth.startCheckThree' : 'auth.startCheck')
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
 * The last step of set-up, when there is one: starting the suggested program.
 * With the three lights switched on there is no such step. The app starts the program that
 * fits without asking, so set-up ends on the step before.
 */
export async function startProgram(page: Page): Promise<void> {
  if (!f.threeRisks) await page.getByRole('button', { name: words('onboarding.program.start'), exact: true }).click()
  await expect(todayHeading(page)).toBeVisible()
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
  await startProgram(page)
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

const forPattern = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * The screen the day's numbered list is on. With the three lights switched on that is
 * "More for today", one tap from Today. With them off the list is on Today itself.
 */
export function dayListHeading(page: Page): Locator {
  return page.getByRole('heading', { level: 1, name: words(f.threeRisks ? 'today.three.more.title' : 'today.title'), exact: true })
}

/** The "More for today" row on the three-lights Today screen. It carries the day's count: "1 of 5 done". */
export function moreForToday(page: Page): Locator {
  return page.getByRole('button', { name: new RegExp(`^${forPattern(words('today.three.more.title'))}`) })
}

/**
 * Opens the day's numbered list from Today, and waits until its three small things are drawn.
 * (Already on the list, or with the three lights switched off, there is nothing to tap.)
 */
export async function openDay(page: Page): Promise<void> {
  await expect(todayHeading(page).or(dayListHeading(page)).first()).toBeVisible()
  if (f.threeRisks && (await todayHeading(page).count())) await moreForToday(page).click()
  await expect(dayListHeading(page)).toBeVisible()
  await expect(todayTasks(page)).toHaveCount(3)
}

/** Goes from the day's numbered list back to Today. (With the three lights switched off the list is on Today already.) */
export async function backToToday(page: Page): Promise<void> {
  if (f.threeRisks && !(await todayHeading(page).count())) await page.getByRole('button', { name: words('common.back'), exact: true }).click()
  await expect(todayHeading(page)).toBeVisible()
}

/** The three small things on the day's list, in order. They are its last steps. */
export function todayTasks(page: Page): Locator {
  return page.locator('main ol > li > button[aria-pressed]')
}

/** Where in the list the small things not ticked yet are: 0 is the first of the three. */
export async function untickedTasks(page: Page): Promise<number[]> {
  await expect(todayTasks(page)).toHaveCount(3)
  const pressed = await todayTasks(page).evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-pressed')))
  return pressed.flatMap((state, i) => (state === 'false' ? [i] : []))
}

/** The two steps of the day the app walks the driver through. */
export type Guided = 'checkin' | 'stretch'
const STEP_NUMBER: Record<Guided, number> = { checkin: 1, stretch: 2 }
/** How many steps the day has: check in, stretch (when it is switched on) and three small things. */
export const DAY_STEPS = (f.pitStop ? 2 : 1) + 3

/** What a guided step is called on the day's list: "Step 2: Stretch", or "Step 2: Stretch. Done." */
export function stepName(step: Guided, done = false): string {
  return words(done ? 'today.steps.stepDone' : 'today.steps.stepName', { number: STEP_NUMBER[step], name: words(`today.steps.${step}.title`) })
}

/** The words of the day's one count: "2 of 5 done". */
export function dayCountWords(done: number): string {
  return words('today.steps.count', { done, total: DAY_STEPS })
}

/** The day's one count, beside the list's title: "2 of 5 done". */
export function dayCount(page: Page, done: number): Locator {
  return page.getByText(dayCountWords(done), { exact: true })
}

/** The step that is opened up on the day's list. It holds the list's one main button. */
export function nextStepCard(page: Page, step: Guided): Locator {
  return page.getByRole('region', { name: stepName(step), exact: true })
}

/** The main (filled) buttons on the screen. The Today screen and the day's list never have more than one. */
export function mainButtons(page: Page): Locator {
  return page.locator('main button.bg-brand')
}

/**
 * Opens one of the two guided steps from the day's list (opening the list first, when it is
 * one tap from Today). The next step to do is opened up as a card with the main button in it.
 * Any other step is a row to tap.
 */
export async function openStep(page: Page, step: Guided): Promise<void> {
  // The list has finished drawing once its three small things are there.
  await openDay(page)
  const card = nextStepCard(page, step)
  if (await card.count()) await card.getByRole('button').click()
  else await page.getByRole('button', { name: new RegExp(`^(${forPattern(stepName(step))}|${forPattern(stepName(step, true))})$`) }).click()
  // The guided screens have their own close button, so this waits until Today has gone.
  await expect(page.getByRole('button', { name: words('pitstop.leave') })).toBeVisible()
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
  return page.getByRole('button', { name: new RegExp(`^${forPattern(areaName)}: `) })
}

/**
 * Opens the daily check-in: step 1 of the day's list.
 * (With the guided stretch switched off, the check-in sits on the list itself and there is nothing more to open.)
 */
export async function openCheckin(page: Page): Promise<void> {
  if (!f.pitStop) return openDay(page)
  await openStep(page, 'checkin')
  await expect(page.getByRole('heading', { level: 1, name: words('pitstop.checkin.title') })).toBeVisible()
}

/**
 * Answers every check-in question not answered yet with its middle answer, one tap each.
 * Ends on the "All done" line, with the button that leads on.
 */
export async function finishCheckin(page: Page): Promise<void> {
  for (const item of content.checkins.items) {
    const area = content.areas.items.find((a) => a.id === item.area)!.name
    const notYet = words('today.checkin.chip', { area, answer: words('today.checkin.notYet') })
    const chip = checkinChip(page, area)
    await expect(chip).toBeVisible()
    if ((await chip.getAttribute('aria-label')) !== notYet) continue
    await (await checkinQuestion(page, area, item.question)).getByRole('button').nth(1).click()
    await expect(chip).not.toHaveAccessibleName(notYet)
  }
  await expect(page.getByText(words('today.checkin.allDone'))).toBeVisible()
}

/**
 * Says where the driver is at, when the stretch asks (on a day off it does not ask).
 * Then waits for the screen that offers a routine.
 */
export async function answerMoment(page: Page, at: 'start' | 'break' | 'end' = 'break'): Promise<void> {
  const offered = page.getByRole('button', { name: words('pitstop.move.start'), exact: true })
  const answer = page.getByRole('button', { name: content.pitStop.moments.find((m) => m.id === at)!.name, exact: true })
  await expect(answer.or(offered)).toBeVisible()
  if (await answer.count()) await answer.click()
  await expect(offered).toBeVisible()
}

/** Opens the stretch: step 2 of the day's list, as far as the screen that offers a routine. */
export async function openStretch(page: Page, at: 'start' | 'break' | 'end' = 'break'): Promise<void> {
  await openStep(page, 'stretch')
  await answerMoment(page, at)
}

/** Closes a guided step part-way and goes back to the day's list. What was answered stays answered. */
export async function closeStep(page: Page): Promise<void> {
  if (f.pitStop) await page.getByRole('button', { name: words('pitstop.leave') }).click()
  await expect(dayListHeading(page)).toBeVisible()
}

// ---- Today with the three lights switched on --------------------------------

/** The box of three lights at the top of Today. It is "Your three checks" until all three checks are done. */
export function lightsBox(page: Page, allDone = true): Locator {
  return page.getByRole('region', { name: words(allDone ? 'today.three.lightsTitle' : 'today.three.checksTitle'), exact: true })
}

export type GoalId = (typeof content.frontDoor.goals)[number]['id']

/** What a light is called: "Sleep", "Diabetes risk", "Blood pressure". */
export function goalName(goal: GoalId): string {
  return content.frontDoor.goals.find((g) => g.id === goal)!.name
}

/** One light's row in the box, whichever title the box has. It says the light in words. */
export function lightRow(page: Page, goal: GoalId): Locator {
  return lightsBox(page, true).or(lightsBox(page, false)).getByRole('button').filter({ hasText: goalName(goal) })
}

/** The card for the next first check. While one is still to do it holds the screen's one main button. */
export function nextCheckCard(page: Page, goal: GoalId): Locator {
  return page.getByRole('region', { name: words('today.three.nextCheck', { name: goalName(goal) }), exact: true })
}

/** "Your one change this week" on Today. */
export function changeCard(page: Page): Locator {
  return page.getByRole('region', { name: content.oneChange.title, exact: true })
}

/** The GP reminder on the three-lights Today: a card when it holds the main button, one amber row when it does not. */
export function gpReminder(page: Page): Locator {
  return page.getByRole('region', { name: words('today.three.gpLabel'), exact: true })
}

/** Waits until Today has finished drawing: its lights are up, or (with the lights switched off) its three small things are. */
export async function todayDrawn(page: Page): Promise<void> {
  await expect(todayHeading(page)).toBeVisible()
  if (f.threeRisks) await expect(lightsBox(page, true).or(lightsBox(page, false)).first()).toBeVisible()
  else await expect(todayTasks(page)).toHaveCount(3)
}

/** The top edge of the row of tabs along the bottom. Anything lower than this is under the tabs. */
export async function tabBarTop(page: Page): Promise<number> {
  // The app's own typeface is in before anything is measured, so the lines are as long as a driver sees them.
  await page.evaluate(async () => {
    await document.fonts.ready
  })
  return (await page.getByRole('navigation', { name: words('nav.label') }).boundingBox())!.y
}

/** Checks that something is wholly on the first screen: nothing to scroll, and clear of the tabs along the bottom. */
export async function expectOnFirstScreen(page: Page, target: Locator, what: string): Promise<void> {
  const tabs = await tabBarTop(page)
  const box = (await target.boundingBox())!
  expect(box.y, `${what} starts on the screen`).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height, `${what} is on the first screen, above the tabs`).toBeLessThanOrEqual(tabs)
}

// ---- Today with the three lights switched off --------------------------------

/** The one other thing the Today screen offers, apart from the day's steps. There is never more than one. */
export function oneMore(page: Page): Locator {
  return page.getByRole('region', { name: words('today.oneMore.title'), exact: true })
}

/** The "Where you stand" row on the Today screen: one light for each goal. */
export function standRow(page: Page): Locator {
  return page.getByRole('button', { name: new RegExp(`^${content.frontDoor.report.title}`) })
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
