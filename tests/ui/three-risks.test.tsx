/**
 * Today with the three lights, tapped through on the real screens: three lights at the top,
 * one small change ticked with one tap a day, and never more than one main button.
 *
 * What these tests hold the app to:
 *   - once the three checks are done, Today is the three lights and the one change
 *   - one tap ticks today. The points are for ticking, are given once, and stay after "Undo"
 *   - only one change runs at a time: starting another one takes the place of the old one
 *   - the change the app suggests follows the lights on the screen, and the driver can pick any
 *   - after a week the card asks "keep going, or try a different one?", and no day is called a miss
 *   - "see a doctor today" sits above the lights with the main button, and cannot be put off
 *   - a "see your GP" takes the main button until it is put off, and putting it off takes
 *     nothing off the GP list
 *   - a check that is due again waits as one quiet row until today's tick is done
 *   - a check opened from Today comes back to Today, and a light counts as checked only once
 *     every check in its group is done
 *   - the check-in, the stretch and the three small things are still there, one tap away
 *
 * (A new driver's first two minutes are in front-door.test.tsx. Today with the three lights
 * switched off is in day-steps.test.tsx and after-review.test.tsx.)
 */
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import type { Action } from '../../health-content/schema.ts'
import { App } from '../../src/app/App.tsx'
import { NoBackend } from '../../src/data/backend.ts'
import { DEMO_DB, TruckieDb } from '../../src/data/db.ts'
import { addDays, toLocalDate } from '../../src/domain/dates.ts'
import type { LapFile } from '../../src/domain/map-files.ts'
import { pointsRules } from '../../src/domain/points.ts'
import { suggestChange } from '../../src/domain/three-risks.ts'
import type * as MapData from '../../src/lib/map-data.ts'
import { freshPhone } from './fresh.ts'
import { agreeAndSetUp, answerSnoreQuestions } from './set-up.ts'
import { words, wordsAnywhere, wordsPattern } from './words.ts'

// The lap file is not needed here. A tiny one that loads at once keeps the tests off the network.
const LAP: LapFile = { version: 1, built: '2026-01-01', km: 1000, line: [], towns: [{ name: 'Startville', state: 'NSW', km: 0, at: [150, -34], capital: true }], land: [] }
vi.mock('../../src/lib/map-data.ts', async (importOriginal) => {
  const real = await importOriginal<typeof MapData>()
  return { ...real, loadLap: () => Promise.resolve(LAP) }
})

const rules = content.oneChange
const door = content.frontDoor
const snore = content.snoreCheck
const gpList = content.followUp
const sleepGoal = door.goals.find((g) => g.id === 'sleep')!
const diabetesGoal = door.goals.find((g) => g.id === 'diabetes')!
const habitName = (key: string) => content.habits.items.find((h) => h.key === key)!.name
const lightFor = (goal: string) => rules.lights.find((l) => l.goal === goal)!
const topic = (id: (typeof gpList.topics)[number]['id']) => gpList.topics.find((t) => t.id === id)!
/** The change the made-up driver is on: started four days ago, with three days ticked. */
const SAMS = 'no-sugary-drink'
const today = () => toLocalDate(new Date())

/** The safety card the health-content folder pairs with an action such as "gp". */
function safetyCard(action: Action) {
  const id = (content.safety.actionCards as Partial<Record<Action, string>>)[action]
  const card = content.safety.cards.find((c) => c.id === id)
  if (!card) throw new Error(`No safety card for "${action}"`)
  return card
}

function Router({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

/** Opens the app and answers "Are you parked?". With no server it is the public demo. */
async function openApp(): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={new NoBackend()} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  await screen.findByRole('heading', { level: 1, name: appSettings.name })
  return user
}

/** The made-up driver, on Today. All three checks are done, and a week of one change is part-way through. */
async function openSam(): Promise<UserEvent> {
  const user = await openApp()
  await user.click(screen.getByRole('button', { name: words('auth.tryDemo') }))
  await screen.findByRole('heading', { name: words('today.title') })
  await screen.findByRole('region', { name: rules.title })
  return user
}

/** Reads or changes the demo store on this phone, the same one the app is using. */
async function inStore<T>(work: (db: TruckieDb) => Promise<T>): Promise<T> {
  const db = new TruckieDb(DEMO_DB)
  try {
    return await work(db)
  } finally {
    db.close()
  }
}

/** The habits switched on in the store. With the three lights there is never more than one. */
const activeHabits = () => inStore(async (db) => (await db.habits.toArray()).filter((h) => h.active).map((h) => h.habitKey))

const tabs = () => within(screen.getByRole('navigation', { name: words('nav.label') }))

async function openTab(user: UserEvent, tab: 'today' | 'body') {
  await user.click(tabs().getByRole('link', { name: words(`nav.${tab}`) }))
  await screen.findByRole('heading', { level: 1, name: words(`${tab}.title`) })
}

/** Leaves Today and comes back, the way a driver does, so the screen is drawn again from what is saved. */
async function comeBackToToday(user: UserEvent) {
  await openTab(user, 'body')
  await openTab(user, 'today')
}

const goBack = (user: UserEvent) => user.click(screen.getByRole('button', { name: words('common.back') }))

/** The main (filled) buttons on the screen. The Today screen never has more than one. */
const mainButtons = () => [...screen.getByRole('main').querySelectorAll('button.bg-brand')].map((b) => b.textContent)

/** The box of three lights at the top of Today. It is "Your three checks" until all three are done. */
const lightsBox = (allDone = true) => screen.findByRole('region', { name: words(allDone ? 'today.three.lightsTitle' : 'today.three.checksTitle') })

/** The light a row of the box shows for a goal, or "unchecked" before any of its checks is done. */
function lightOnToday(box: HTMLElement, goal: { name: string }): 'green' | 'amber' | 'red' | 'none' | 'unchecked' {
  const row = within(box).getByText(goal.name).closest('button')!
  if (row.textContent.includes(words('today.three.notChecked'))) return 'unchecked'
  const shown = (['green', 'amber', 'red', 'none'] as const).filter((light) => row.textContent.includes(words(`body.light.${light}`)))
  expect(shown).toHaveLength(1)
  return shown[0]!
}

/** The change the rules suggest for the lights that are on the screen. "not" is the habit to steer away from. */
function suggestedFor(box: HTMLElement, not: string | null = null) {
  const rows = door.goals.map((goal) => {
    const light = lightOnToday(box, goal)
    return { goal, now: { light: light === 'none' || light === 'unchecked' ? null : light } }
  })
  return suggestChange(rules, rows, not)
}

/** "Your one change this week" on Today. */
const changeCard = async () => within(await screen.findByRole('region', { name: rules.title }))

const weekCount = (ticked: number) => words('change.weekCount', { ticked, total: rules.weekDays })

/** What the week strip says for each day, first day first. */
function weekDays(card: { getByRole: (typeof screen)['getByRole'] }): string[] {
  const strip = card.getByRole('list', { name: words('change.weekLabel') })
  return within(strip)
    .getAllByRole('listitem')
    .map((day) => {
      const said = (['done', 'today', 'ahead', 'open'] as const).filter((state) => within(day).queryByText(wordsPattern(`change.day.${state}`)) !== null)
      expect(said).toHaveLength(1)
      return said[0]!
    })
}

/** The points on the "Your progress" row of Today. */
async function pointsOnToday(): Promise<number> {
  const row = await screen.findByRole('button', { name: wordsPattern('today.progressChip') })
  return Number((wordsPattern('today.progressChip').exec(row.getAttribute('aria-label') ?? '')?.[2] ?? '').replace(/\D/g, ''))
}

/** Opens the chooser from the change card on Today. */
async function openChooser(user: UserEvent) {
  await user.click((await changeCard()).getByRole('button', { name: words('change.manage') }))
  await screen.findByRole('heading', { level: 1, name: rules.title })
  await screen.findByRole('radiogroup', { name: words('change.chooseTitle') })
}

/** A pattern for a name that has this text somewhere in it. */
function containing(text: string): RegExp {
  return new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
}

/** One habit in the chooser, under the light it is offered for. */
function choice(goal: string, habit: string): HTMLElement {
  const group = within(screen.getByRole('radiogroup', { name: words('change.chooseTitle') }))
  return within(group.getByRole('region', { name: lightFor(goal).lead })).getByRole('radio', { name: containing(habitName(habit)) })
}

const startButton = () => screen.getByRole('button', { name: words('change.start') })

/** Adds a reading on the measure screen that is open: one number for each box, in the order shown. */
async function addReading(user: UserEvent, measure: 'bp' | 'sleep', values: readonly [label: string, value: number][]) {
  await user.click(await screen.findByRole('button', { name: words(`body.add.${measure}`) }))
  const sheet = within(await screen.findByRole('dialog', { name: words(`body.add.${measure}`) }))
  for (const [label, value] of values) {
    const box = sheet.getByLabelText(label)
    await user.clear(box)
    await user.type(box, String(value))
  }
  await user.click(sheet.getByRole('button', { name: words('common.save') }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: words(`body.add.${measure}`) })).toBeNull())
}

async function logBloodPressure(user: UserEvent, top: number, bottom: number) {
  await openTab(user, 'body')
  await user.click(await screen.findByRole('button', { name: wordsAnywhere('body.measure.bp') }))
  await addReading(user, 'bp', [
    [words('body.systolicLong'), top],
    [words('body.diastolicLong'), bottom],
  ])
  expect((await screen.findAllByText(`${top}/${bottom}`)).length).toBeGreaterThan(0)
}

/** The GP reminder on Today. */
const gpReminder = async () => screen.findByRole('region', { name: words('today.three.gpLabel') })

/** True when the first thing comes before the second on the screen. */
const comesBefore = (first: Element, second: Element) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)

beforeEach(freshPhone)

describe('Today, once the three checks are done', () => {
  it('is the three lights and the one change, with one main button', async () => {
    await openSam()
    // All three lights are on, so the box is "Your three lights" and counts nothing.
    const box = await lightsBox()
    for (const goal of door.goals) expect(['green', 'amber', 'red']).toContain(lightOnToday(box, goal))
    expect(within(box).queryByText(wordsPattern('today.steps.count'))).toBeNull()
    // No check is waiting, and nothing is waiting for the GP: the visit is booked.
    expect(screen.queryByRole('region', { name: wordsPattern('today.three.nextCheck') })).toBeNull()
    expect(screen.queryByRole('region', { name: words('today.three.gpLabel') })).toBeNull()

    // The one change: what it is, which light it is for, and its week so far. No day is called a miss.
    const card = await changeCard()
    expect(card.getByRole('heading', { level: 3, name: habitName(SAMS) })).toBeInTheDocument()
    expect(card.getByText(lightFor('diabetes').lead)).toBeInTheDocument()
    expect(card.getByText(weekCount(3))).toBeInTheDocument()
    expect(weekDays(card)).toEqual(['done', 'done', 'open', 'done', 'today', 'ahead', 'ahead'])
    // The lights come first, then the change. Its tick is the screen's ONE main button.
    expect(comesBefore(box, screen.getByRole('region', { name: rules.title }))).toBe(true)
    expect(mainButtons()).toEqual([words('change.tick')])

    // The day's steps are not on this screen. They are one tap away, with their own count.
    expect(screen.queryByRole('heading', { level: 2, name: words('today.steps.title') })).toBeNull()
    const more = screen.getByRole('button', { name: new RegExp(`^${words('today.three.more.title')}`) })
    expect(more).toHaveTextContent(words('today.three.more.text'))
    expect(more).toHaveTextContent(words('today.steps.count', { done: 1, total: 5 }))
    expect(screen.getByText(content.safety.disclaimer.short)).toBeInTheDocument()
  })

  it('ticks today with one tap, gives the points once, and keeps them after "Undo"', async () => {
    const user = await openSam()
    const before = await pointsOnToday()
    await user.click((await changeCard()).getByRole('button', { name: words('change.tick') }))

    expect(await screen.findByText(words('points.toast', { points: pointsRules.awards.habit }))).toBeInTheDocument()
    const ticked = await changeCard()
    expect(await ticked.findByText(words('change.ticked'))).toBeInTheDocument()
    expect(ticked.getByText(weekCount(4))).toBeInTheDocument()
    expect(weekDays(ticked)[4]).toBe('done')
    // That is all the screen asks for: it says so, and no main button is left.
    expect(await screen.findByText(words('today.three.done'))).toBeInTheDocument()
    expect(mainButtons()).toEqual([])
    expect(await pointsOnToday()).toBe(before + pointsRules.awards.habit)

    // "Undo" takes the tick off. The points stay: they are for taking part.
    await user.click(ticked.getByRole('button', { name: words('change.undo') }))
    await waitFor(() => expect(mainButtons()).toEqual([words('change.tick')]))
    expect((await changeCard()).getByText(weekCount(3))).toBeInTheDocument()
    expect(await pointsOnToday()).toBe(before + pointsRules.awards.habit)

    // Ticking it again gives nothing more: one lot of points for one day of one habit.
    await user.click((await changeCard()).getByRole('button', { name: words('change.tick') }))
    expect(await (await changeCard()).findByText(words('change.ticked'))).toBeInTheDocument()
    expect(await pointsOnToday()).toBe(before + pointsRules.awards.habit)
    const day = today()
    expect(await inStore(async (db) => (await db.ledger.toArray()).filter((award) => award.kind === 'habit' && award.localDate === day))).toHaveLength(1)
    expect(await inStore(async (db) => (await db.habitLogs.toArray()).filter((log) => log.localDate === day).map((log) => [log.habitKey, log.done]))).toEqual([[SAMS, true]])
  })

  it('"Swap or stop" shows every habit on offer, and starting another one takes the place of the old one', async () => {
    const user = await openSam()
    const suggestion = suggestedFor(await lightsBox(), SAMS)
    await openChooser(user)

    // The change on the go, with its week so far and a way to stop it.
    const now = within(screen.getByRole('heading', { level: 2, name: habitName(SAMS) }).parentElement!)
    expect(now.getByText(words('change.now'))).toBeInTheDocument()
    expect(now.getByText(words('change.weekTicked', { ticked: 3, total: rules.weekDays }))).toBeInTheDocument()
    expect(now.getByRole('button', { name: words('change.stop') })).toBeInTheDocument()
    expect(screen.getByText(words('change.oneAtATime'))).toBeInTheDocument()

    // Every habit in health-content is there, under the light it is for, with its "why" line and any line of care.
    const group = within(screen.getByRole('radiogroup', { name: words('change.chooseTitle') }))
    for (const light of rules.lights) {
      const radios = within(group.getByRole('region', { name: light.lead })).getAllByRole('radio')
      expect(radios).toHaveLength(light.options.length)
      for (const [i, option] of light.options.entries()) {
        expect(radios[i]).toHaveTextContent(habitName(option.habit))
        expect(radios[i]).toHaveTextContent(option.why)
        if ('note' in option) expect(radios[i]).toHaveTextContent(option.note)
      }
    }
    // The light the app would start with comes first. Its suggestion is never the habit the driver has just been doing.
    expect(group.getAllByRole('region')[0]).toHaveAccessibleName(lightFor(suggestion.goal).lead)
    expect(suggestion.habit).not.toBe(SAMS)
    // The screen opens with the change on the go picked, so there is nothing to start, and a line says what to do.
    // One stray tap on the big button cannot swap a change and start its week again.
    expect(choice('diabetes', SAMS)).toHaveTextContent(words('change.now'))
    expect(group.getAllByRole('radio', { checked: true })).toEqual([choice('diabetes', SAMS)])
    expect(startButton()).toBeDisabled()
    expect(startButton()).toHaveAccessibleDescription(words('change.pickAnother'))
    // Tapping another habit lights the button up, and the line goes. Tapping the one on the go puts both back.
    await user.click(choice(suggestion.goal, suggestion.habit))
    expect(group.getAllByRole('radio', { checked: true })).toEqual([choice(suggestion.goal, suggestion.habit)])
    expect(startButton()).toBeEnabled()
    expect(screen.queryByText(words('change.pickAnother'))).toBeNull()
    await user.click(choice('diabetes', SAMS))
    expect(startButton()).toBeDisabled()
    expect(screen.getByText(words('change.pickAnother'))).toBeInTheDocument()
    // The points line says what the points are for.
    expect(screen.getByText(words('change.pointsNote', { points: pointsRules.awards.habit }))).toBeInTheDocument()

    // The driver picks one for blood pressure instead. One tap starts it and goes back to Today.
    await user.click(choice('bp', 'no-added-salt'))
    expect(group.getAllByRole('radio', { checked: true })).toEqual([choice('bp', 'no-added-salt')])
    await user.click(startButton())
    await screen.findByRole('heading', { level: 1, name: words('today.title') })
    expect(await screen.findByText(words('change.started'))).toBeInTheDocument()
    const card = await changeCard()
    expect(await card.findByRole('heading', { level: 3, name: habitName('no-added-salt') })).toBeInTheDocument()
    expect(card.getByText(lightFor('bp').lead)).toBeInTheDocument()
    expect(card.getByText(weekCount(0))).toBeInTheDocument()
    expect(weekDays(card)).toEqual(['today', 'ahead', 'ahead', 'ahead', 'ahead', 'ahead', 'ahead'])
    expect(mainButtons()).toEqual([words('change.tick')])

    // Only the new one is switched on. The old one's ticks are kept: nothing a driver did is thrown away.
    expect(await activeHabits()).toEqual(['no-added-salt'])
    expect(await inStore(async (db) => (await db.habitLogs.toArray()).filter((log) => log.habitKey === SAMS && log.done))).toHaveLength(3)
  })

  it('"Stop this one" leaves nothing running, and Today offers the change the lights point to', async () => {
    const user = await openSam()
    const suggestion = suggestedFor(await lightsBox())
    await openChooser(user)
    await user.click(screen.getByRole('button', { name: words('change.stop') }))
    expect(await screen.findByText(words('change.stopped'))).toBeInTheDocument()
    await waitFor(async () => expect(await activeHabits()).toEqual([]))
    // The chooser is still there, now with the plain line about what a change is.
    expect(await screen.findByText(rules.intro)).toBeInTheDocument()
    expect(screen.queryByText(words('change.now'))).toBeNull()
    expect(screen.queryByText(words('change.oneAtATime'))).toBeNull()

    // Back on Today the card offers one habit: for a red light first, then an amber one.
    await goBack(user)
    await screen.findByRole('heading', { level: 1, name: words('today.title') })
    const card = await changeCard()
    const light = lightFor(suggestion.goal)
    const option = light.options.find((o) => o.habit === suggestion.habit)!
    expect(card.getByText(rules.intro)).toBeInTheDocument()
    expect(card.getByRole('heading', { level: 3, name: habitName(suggestion.habit) })).toBeInTheDocument()
    expect(card.getByText(suggestion.flagged ? `${rules.startHere} · ${light.lead}` : light.lead)).toBeInTheDocument()
    expect(card.getByText(option.why)).toBeInTheDocument()
    expect(card.getByRole('button', { name: words('change.seeOthers') })).toBeInTheDocument()
    expect(mainButtons()).toEqual([words('change.start')])

    // One tap starts it, and the card turns into today's tick.
    await user.click(card.getByRole('button', { name: words('change.start') }))
    expect(await screen.findByText(words('change.started'))).toBeInTheDocument()
    await waitFor(() => expect(mainButtons()).toEqual([words('change.tick')]))
    expect((await changeCard()).getByRole('heading', { level: 3, name: habitName(suggestion.habit) })).toBeInTheDocument()
    expect(await activeHabits()).toEqual([suggestion.habit])
  })

  it('picks nothing for a running habit that is not on the list, so that one cannot be swapped by a stray tap either', async () => {
    const user = await openSam()
    // A habit from the older Habits screen, switched on today. The app knows it, but it is not offered for any light.
    const OLD = 'stretch-at-stop'
    expect(rules.lights.flatMap((light) => light.options.map((o): string => o.habit))).not.toContain(OLD)
    await inStore(async (db) => {
      await db.habits.put({ ...(await db.habits.get(SAMS))!, habitKey: OLD, startedOn: today() })
    })
    await comeBackToToday(user)
    expect(await (await changeCard()).findByRole('heading', { level: 3, name: habitName(OLD) })).toBeInTheDocument()
    await openChooser(user)

    // It is named at the top, with a way to stop it. No habit in the list is picked, and there is nothing to start.
    const now = within(screen.getByRole('heading', { level: 2, name: habitName(OLD) }).parentElement!)
    expect(now.getByText(words('change.now'))).toBeInTheDocument()
    expect(now.getByRole('button', { name: words('change.stop') })).toBeInTheDocument()
    const group = within(screen.getByRole('radiogroup', { name: words('change.chooseTitle') }))
    expect(group.queryAllByRole('radio', { checked: true })).toEqual([])
    expect(startButton()).toBeDisabled()
    expect(startButton()).toHaveAccessibleDescription(words('change.pickAnother'))

    // Picking one from the list and starting it takes the place of the old ones, as ever.
    await user.click(choice('bp', 'no-added-salt'))
    expect(startButton()).toBeEnabled()
    await user.click(startButton())
    await screen.findByRole('heading', { level: 1, name: words('today.title') })
    expect(await (await changeCard()).findByRole('heading', { level: 3, name: habitName('no-added-salt') })).toBeInTheDocument()
    expect(await activeHabits()).toEqual(['no-added-salt'])
  })

  it('has "Your one change" on the More list, in place of Habits', async () => {
    const user = await openSam()
    await user.click(screen.getByRole('button', { name: words('nav.more') }))
    const row = await screen.findByRole('button', { name: new RegExp(`^${words('more.change.title')}`) })
    expect(screen.queryByRole('button', { name: new RegExp(`^${words('more.habits.title')}`) })).toBeNull()
    await user.click(row)
    await screen.findByRole('heading', { level: 1, name: rules.title })
    expect(await screen.findByRole('radiogroup', { name: words('change.chooseTitle') })).toBeInTheDocument()
  })

  it('keeps the check-in, the stretch and the small things one tap away, under "More for today"', async () => {
    const user = await openSam()
    const count = (done: number) => words('today.steps.count', { done, total: 5 })
    await user.click(screen.getByRole('button', { name: new RegExp(`^${words('today.three.more.title')}`) }))
    await screen.findByRole('heading', { level: 1, name: words('today.three.more.title') })
    expect(screen.getByText(words('today.day.intro'))).toBeInTheDocument()

    // The same numbered list as ever, with its one count. The next step is the one opened up.
    expect(await screen.findByText(count(1))).toBeInTheDocument()
    const checkin = words('today.steps.stepName', { number: 1, name: words('today.steps.checkin.title') })
    const step = within(await screen.findByRole('region', { name: checkin }))
    expect(screen.getByRole('button', { name: words('today.steps.stepName', { number: 2, name: words('today.steps.stretch.title') }) })).toBeInTheDocument()
    expect(mainButtons()).toEqual([words('today.steps.carryOn')])

    // A small thing is ticked with one tap, and the count goes up.
    const smallThings = screen.getAllByRole('button').filter((b) => b.hasAttribute('aria-pressed'))
    expect(smallThings).toHaveLength(3)
    await user.click(smallThings.find((thing) => thing.getAttribute('aria-pressed') === 'false')!)
    expect(await screen.findByText(count(2))).toBeInTheDocument()

    // The check-in opens from here, and leaving it comes back here, not to Today.
    await user.click(step.getByRole('button', { name: words('today.steps.carryOn') }))
    await screen.findByRole('heading', { level: 1, name: words('pitstop.checkin.title') })
    await user.click(screen.getByRole('button', { name: words('pitstop.leave') }))
    await screen.findByRole('heading', { level: 1, name: words('today.three.more.title') })

    // Back on Today the row carries the new count, and the main button is still today's tick.
    await goBack(user)
    await screen.findByRole('heading', { level: 1, name: words('today.title') })
    expect(await screen.findByRole('button', { name: new RegExp(`^${words('today.three.more.title')}`) })).toHaveTextContent(count(2))
    await waitFor(() => expect(mainButtons()).toEqual([words('change.tick')]))
  })
})

describe('A week on one change', () => {
  /** Winds the made-up driver's change back, so its seven days ended yesterday. */
  async function weekIsUp(user: UserEvent) {
    const startedOn = addDays(today(), -rules.weekDays)
    await inStore(async (db) => {
      const habit = (await db.habits.get(SAMS))!
      await db.habits.put({ ...habit, startedOn })
    })
    await comeBackToToday(user)
    await (await changeCard()).findByText(rules.review.title)
  }

  it('asks "keep going, or try a different one?", and "Keep going" starts a new week of the same habit', async () => {
    const user = await openSam()
    await weekIsUp(user)

    // How the week went, in plain numbers. A day without a tick is an empty circle, nothing more.
    const card = await changeCard()
    expect(card.getByRole('heading', { level: 3, name: habitName(SAMS) })).toBeInTheDocument()
    expect(card.getByText(words('change.weekTicked', { ticked: 3, total: rules.weekDays }))).toBeInTheDocument()
    expect(card.getByText(rules.review.text)).toBeInTheDocument()
    expect(weekDays(card)).toEqual(['open', 'open', 'open', 'done', 'done', 'open', 'done'])
    // The question has the main button. There is no tick until it is answered.
    expect(card.getByRole('button', { name: words('change.tryAnother') })).toBeInTheDocument()
    expect(card.queryByRole('button', { name: words('change.tick') })).toBeNull()
    expect(mainButtons()).toEqual([words('change.keep')])

    await user.click(card.getByRole('button', { name: words('change.keep') }))
    await waitFor(() => expect(mainButtons()).toEqual([words('change.tick')]))
    const next = await changeCard()
    expect(next.getByRole('heading', { level: 3, name: habitName(SAMS) })).toBeInTheDocument()
    expect(next.getByText(weekCount(0))).toBeInTheDocument()
    expect(weekDays(next)).toEqual(['today', 'ahead', 'ahead', 'ahead', 'ahead', 'ahead', 'ahead'])
    // The same habit, a new week from today, and last week's ticks are still in the store.
    expect(await inStore(async (db) => (await db.habits.toArray()).filter((h) => h.active).map((h) => [h.habitKey, h.startedOn]))).toEqual([[SAMS, today()]])
    expect(await inStore(async (db) => (await db.habitLogs.toArray()).filter((log) => log.habitKey === SAMS && log.done))).toHaveLength(3)
  })

  it('"Try a different one" opens the chooser with another habit picked, and the old one can still be kept', async () => {
    const user = await openSam()
    await weekIsUp(user)
    const suggestion = suggestedFor(await lightsBox(), SAMS)
    await user.click((await changeCard()).getByRole('button', { name: words('change.tryAnother') }))
    await screen.findByRole('heading', { level: 1, name: rules.title })
    await screen.findByRole('radiogroup', { name: words('change.chooseTitle') })

    // The week that is up, with both ways on: keep it, or stop it.
    const done = within(screen.getByRole('heading', { level: 2, name: habitName(SAMS) }).parentElement!)
    expect(done.getByText(rules.review.title)).toBeInTheDocument()
    expect(done.getByText(rules.review.text)).toBeInTheDocument()
    expect(done.getByRole('button', { name: words('change.keep') })).toBeInTheDocument()
    expect(done.getByRole('button', { name: words('change.stop') })).toBeInTheDocument()

    // A different habit is picked already. Picking the old one again is allowed: that is "keep going".
    const group = within(screen.getByRole('radiogroup', { name: words('change.chooseTitle') }))
    expect(group.getAllByRole('radio', { checked: true })).toEqual([choice(suggestion.goal, suggestion.habit)])
    expect(suggestion.habit).not.toBe(SAMS)
    await user.click(choice('diabetes', SAMS))
    expect(startButton()).toBeEnabled()

    await user.click(choice(suggestion.goal, suggestion.habit))
    await user.click(startButton())
    await screen.findByRole('heading', { level: 1, name: words('today.title') })
    expect(await (await changeCard()).findByRole('heading', { level: 3, name: habitName(suggestion.habit) })).toBeInTheDocument()
    await waitFor(() => expect(mainButtons()).toEqual([words('change.tick')]))
    expect(await activeHabits()).toEqual([suggestion.habit])
  })
})

describe('A GP reminder on Today', () => {
  it('puts "see a doctor today" above the lights with the main button, and does not let it be put off', async () => {
    const user = await openSam()
    const veryHigh = content.bloodPressure.bands.find((b) => b.id === 'bp-very-high')!
    expect(veryHigh.action).toBe('urgent')
    await logBloodPressure(user, 186, 112)

    await openTab(user, 'today')
    const reminder = await gpReminder()
    expect(within(reminder).getByRole('heading', { level: 3, name: safetyCard('urgent').title })).toBeInTheDocument()
    expect(within(reminder).getByText(topic('bp').name)).toBeInTheDocument()
    expect(within(reminder).queryByRole('button', { name: words('common.notNow') })).toBeNull()
    // The one thing that comes before the lights.
    expect(comesBefore(reminder, await lightsBox())).toBe(true)
    expect(mainButtons()).toEqual([words('gp.open')])
    // Today's tick is still on the screen, as a quiet button.
    expect((await changeCard()).getByRole('button', { name: words('change.tick') })).not.toHaveClass('bg-brand')

    await user.click(within(reminder).getByRole('button', { name: words('gp.open') }))
    await screen.findByRole('heading', { level: 1, name: words('gp.title') })
    expect(within(await screen.findByRole('alert')).getByRole('heading', { name: safetyCard('urgent').title })).toBeInTheDocument()
  })

  it('gives "see your GP" the main button, straight under the lights, until it is put off', async () => {
    const user = await openSam()
    const high = content.bloodPressure.bands.find((b) => b.id === 'bp-high')!
    expect(high.action).toBe('gp')
    await logBloodPressure(user, 152, 94)

    await openTab(user, 'today')
    const reminder = await gpReminder()
    expect(within(reminder).getByRole('heading', { level: 3, name: safetyCard('gp').title })).toBeInTheDocument()
    expect(within(reminder).getByText(gpList.reminder.listLead)).toBeInTheDocument()
    expect(within(reminder).getByText(topic('bp').name)).toBeInTheDocument()
    // Under the lights and above the change, so its button is on the first screen.
    const change = screen.getByRole('region', { name: rules.title })
    expect(comesBefore(await lightsBox(), reminder)).toBe(true)
    expect(comesBefore(reminder, change)).toBe(true)
    expect(mainButtons()).toEqual([words('gp.open')])
    expect(within(change).getByRole('button', { name: words('change.tick') })).not.toHaveClass('bg-brand')

    // "Not now" puts the reminder away for a while, and today's tick gets the main button back.
    await user.click(within(reminder).getByRole('button', { name: words('common.notNow') }))
    await waitFor(() => expect(mainButtons()).toEqual([words('change.tick')]))
    expect(screen.queryByRole('region', { name: words('today.three.gpLabel') })).toBeNull()
    // Putting it off takes nothing off the GP list itself.
    await user.click(screen.getByRole('button', { name: words('nav.more') }))
    await user.click(await screen.findByRole('button', { name: new RegExp(`^${words('more.gpList.title')}`) }))
    expect(await screen.findByText(topic('bp').ask)).toBeInTheDocument()
  })

  it('waits as one short row while a first check has the main button, however much is on the GP list', async () => {
    const user = await openApp()
    await user.click(screen.getByRole('button', { name: words('auth.startCheckThree') }))
    // A short sleep, and "yes" to the first snore question: the result says "see your GP".
    await agreeAndSetUp(user, { roster: 'day', sleepHours: 5, snoreYesTo: [snore.questions[0]!.id] })
    const row = within(await gpReminder())
    // One thing on the list: the row is one button, and names it. The next check keeps the main button.
    expect(row.getAllByRole('button')).toHaveLength(1)
    expect(row.getByText(topic('snore').name)).toBeInTheDocument()
    expect(mainButtons()).toEqual([words('common.start')])

    // A high reading puts a second thing on the list. The row stays one short line: the first one, and how many more.
    await logBloodPressure(user, 152, 94)
    await openTab(user, 'today')
    const again = within(await gpReminder())
    const first = gpList.topics.find((t) => t.id === 'bp' || t.id === 'snore')!
    expect(again.getByText(words('today.three.gpAndMore_one', { first: first.name, count: 1 }))).toBeInTheDocument()
    expect(again.getAllByRole('button')).toHaveLength(1)
    // Diabetes risk is still to check, so that check has the main button, not the reminder.
    expect(screen.getByRole('region', { name: words('today.three.nextCheck', { name: diabetesGoal.name }) })).toBeInTheDocument()
    expect(mainButtons()).toEqual([words('common.start')])

    // The row opens the GP list, which has both.
    await user.click(again.getByRole('button'))
    await screen.findByRole('heading', { level: 1, name: words('gp.title') })
    for (const id of ['bp', 'snore'] as const) expect(await screen.findByText(topic(id).ask)).toBeInTheDocument()
  })
})

describe('A check that is due again', () => {
  it('waits as one quiet row until today is ticked, then takes the main button, and can be put off', async () => {
    const user = await openSam()
    // Wind the made-up driver's diabetes risk check back to more than a year ago.
    const longAgo = addDays(today(), -(content.ausdrisk.repeatAfterMonths * 31 + 7))
    await inStore(async (db) => {
      const results = await db.ausdrisk.toArray()
      expect(results).toHaveLength(1)
      await db.ausdrisk.bulkPut(results.map((r) => ({ ...r, localDate: longAgo })))
    })
    await comeBackToToday(user)

    // It is not a first check, so the lights box does not count it and no "next check" card opens.
    const dueAgain = await screen.findByRole('region', { name: words('today.three.dueAgain') })
    const name = words('body.measure.diabetes')
    expect(within(dueAgain).getByRole('button', { name: new RegExp(`^${words('today.three.dueAgain')}`) })).toHaveTextContent(name)
    expect(screen.queryByRole('region', { name: wordsPattern('today.three.nextCheck') })).toBeNull()
    expect(await lightsBox()).toBeInTheDocument()
    // Today's tick comes first.
    expect(mainButtons()).toEqual([words('change.tick')])
    expect(comesBefore(screen.getByRole('region', { name: rules.title }), dueAgain)).toBe(true)

    // Once today is ticked, the check is the next thing, with the main button.
    await user.click((await changeCard()).getByRole('button', { name: words('change.tick') }))
    await waitFor(() => expect(mainButtons()).toEqual([words('common.start')]))
    const card = within(await screen.findByRole('region', { name: words('today.three.dueAgain') }))
    expect(card.getByRole('heading', { level: 3, name })).toBeInTheDocument()
    expect(card.getByText(content.longHaul.yearly.diabetesCheck.text)).toBeInTheDocument()

    // "Not now" puts it off, and then the screen says today is done.
    await user.click(card.getByRole('button', { name: words('common.notNow') }))
    expect(await screen.findByText(words('today.three.done'))).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: words('today.three.dueAgain') })).toBeNull()
    expect(mainButtons()).toEqual([])
  })
})

describe('The three checks, one at a time', () => {
  it('opens each check from Today and comes back to Today, and counts a light only when its checks are all done', async () => {
    const user = await openApp()
    await user.click(screen.getByRole('button', { name: words('auth.startCheckThree') }))
    // This driver skips the sleep question and the snore questions in set-up, so nothing is checked yet.
    await agreeAndSetUp(user, { roster: 'day' })
    const count = (done: number) => words('today.steps.count', { done, total: door.goals.length })
    const nextCheck = async (goal: { name: string }) => within(await screen.findByRole('region', { name: words('today.three.nextCheck', { name: goal.name }) }))
    expect(within(await lightsBox(false)).getByText(count(0))).toBeInTheDocument()

    // The first check is Sleep. "Start" opens the sleep screen, where one number is added.
    const first = await nextCheck(sleepGoal)
    expect(first.getByText(sleepGoal.check.text)).toBeInTheDocument()
    expect(mainButtons()).toEqual([words('common.start')])
    await user.click(first.getByRole('button', { name: words('common.start') }))
    await addReading(user, 'sleep', [[words('body.inputLabel.sleep'), 7]])
    // Saved from Today, the screen offers the way back, and that is its main button.
    await user.click(await screen.findByRole('button', { name: words('common.backToToday') }))
    await screen.findByRole('heading', { level: 1, name: words('today.title') })

    // The Sleep light is on, and says one check in its group is still to do. It is not counted yet.
    const box = await lightsBox(false)
    expect(lightOnToday(box, sleepGoal)).toBe('green')
    expect(within(box).getByText(sleepGoal.name).closest('button')).toHaveTextContent(words('today.stand.missing_one', { count: 1 }))
    expect(within(box).getByText(count(0))).toBeInTheDocument()
    // So the next check is the rest of Sleep: the snore check.
    const second = await nextCheck(sleepGoal)
    expect(second.getByText(content.longHaul.yearly.snoreCheck.text)).toBeInTheDocument()
    await user.click(second.getByRole('button', { name: words('common.start') }))
    await screen.findByRole('heading', { level: 1, name: snore.name })
    await user.click(screen.getByRole('button', { name: words('snore.start') }))
    await answerSnoreQuestions(user, [])
    await screen.findByRole('heading', { level: 1, name: words('snore.resultTitle') })
    await user.click(screen.getByRole('button', { name: words('snore.save') }))
    await screen.findByText(words('snore.savedNote'))
    await user.click(screen.getByRole('button', { name: words('common.backToToday') }))
    await screen.findByRole('heading', { level: 1, name: words('today.title') })

    // Now Sleep is one of three done, and the next check is Diabetes risk.
    expect(within(await lightsBox(false)).getByText(count(1))).toBeInTheDocument()
    const third = await nextCheck(diabetesGoal)
    expect(third.getByText(diabetesGoal.check.text)).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: words('today.three.nextCheck', { name: sleepGoal.name }) })).toBeNull()
    expect(mainButtons()).toEqual([words('common.start')])
    // No change is asked for while a first check is waiting: its row is a quiet one.
    expect((await changeCard()).getByRole('button', { name: new RegExp(`^${words('change.pickRow')}`) })).not.toHaveClass('bg-brand')
  })
})
