/**
 * Today, step by step, tapped through the way a driver would.
 *
 * This is the Today screen with the "threeRisks" switch OFF in app.settings.ts. With it on,
 * the same list sits one tap away, under "More for today" (see three-risks.test.tsx).
 *
 * The Today screen is one numbered list: check in (step 1), stretch (step 2), then three small
 * things to tick. Steps 1 and 2 open a guided screen that uses the same numbers. The check-in's
 * questions are on that screen, one at a time, so the Today screen stays short. (With the
 * guided stretch switched off the check-in sits on Today itself: see upgrade-off.test.tsx.)
 *
 * The driver is the made-up demo driver. Today they have already checked in for Sleep and Eat
 * and ticked one small thing, so there is something left to do. They have not logged last
 * night's sleep. The lap here is made up for the test.
 */
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type * as Settings from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { App } from '../../src/app/App.tsx'
import { DEMO_DB, TruckieDb } from '../../src/data/db.ts'
import { FakeBackend } from '../../src/data/fake-backend.ts'
import type { LapFile } from '../../src/domain/map-files.ts'
import { pointsRules } from '../../src/domain/points.ts'
import type * as MapData from '../../src/lib/map-data.ts'
import { freshPhone } from './fresh.ts'
import { sleepButton } from './set-up.ts'
import { words, wordsPattern } from './words.ts'

// The three lights are switched off for this file: the day's list is then the Today screen itself.
vi.mock('../../app.settings.ts', async (importOriginal) => {
  const real = await importOriginal<typeof Settings>()
  return { ...real, appSettings: { ...real.appSettings, features: { ...real.appSettings.features, threeRisks: false } } }
})

const LAP: LapFile = {
  version: 1,
  built: '2026-01-01',
  km: 100_000,
  line: [],
  towns: [
    { name: 'Startville', state: 'NSW', km: 0, at: [150, -34], capital: true },
    { name: 'Faraway', state: 'WA', km: 90_000, at: [116, -32] },
  ],
  land: [],
}

vi.mock('../../src/lib/map-data.ts', async (importOriginal) => {
  const real = await importOriginal<typeof MapData>()
  return { ...real, loadLap: () => Promise.resolve(LAP) }
})

function Router({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

const checkin = (area: string) => content.checkins.items.find((i) => i.area === area)!
const areaName = (area: string) => content.areas.items.find((a) => a.id === area)!.name
const shiftName = (shift: string) => content.shiftTips.shifts.find((s) => s.shift === shift)!.name
const routineName = (id: string) => content.routines.items.find((r) => r.id === id)!.name
const moment = (id: string) => content.pitStop.moments.find((m) => m.id === id)!

/** The day has five steps: check in, stretch and three small things. */
const TOTAL = 2 + 3
type Guided = 'checkin' | 'stretch'
const NUMBER: Record<Guided, number> = { checkin: 1, stretch: 2 }
/** "Step 2: Stretch": what a step still to do is called. */
const stepName = (step: Guided) => words('today.steps.stepName', { number: NUMBER[step], name: words(`today.steps.${step}.title`) })
const stepDone = (step: Guided) => words('today.steps.stepDone', { number: NUMBER[step], name: words(`today.steps.${step}.title`) })
const dayCount = (done: number) => words('today.steps.count', { done, total: TOTAL })

/** Opens the app as the demo driver, on the Today screen, with today set to the shift asked for. */
async function openToday(shift: 'day' | 'night' | 'off' = 'day'): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={new FakeBackend()} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  await user.click(await screen.findByRole('button', { name: words('auth.tryDemo') }))
  await screen.findByRole('heading', { name: words('today.title') })
  await user.click(await screen.findByRole('button', { name: wordsPattern('today.shiftChip') }))
  await user.click(within(await screen.findByRole('dialog', { name: words('today.shiftSheetTitle') })).getByRole('button', { name: shiftName(shift) }))
  await screen.findByRole('button', { name: words('today.shiftChip', { shift: shiftName(shift) }) })
  return user
}

async function pointsOnToday(): Promise<number> {
  const chip = await screen.findByRole('button', { name: wordsPattern('today.progressChip') })
  return Number((wordsPattern('today.progressChip').exec(chip.getAttribute('aria-label') ?? '')?.[2] ?? '').replace(/\D/g, ''))
}

/** Taps an answer to the check-in question that is showing: 0 is the lowest answer, 2 the best. */
async function answer(user: UserEvent, area: string, option: 0 | 1 | 2) {
  const question = await screen.findByRole('group', { name: checkin(area).question })
  await user.click(within(question).getAllByRole('button')[option]!)
}

const chip = (area: string, said: string) => screen.findByRole('button', { name: words('today.checkin.chip', { area: areaName(area), answer: said }) })

/** The three small things on the Today screen, in the order shown. */
const smallThings = () => screen.getAllByRole('button').filter((b) => b.hasAttribute('aria-pressed'))

/** The main (filled) buttons on the screen. The Today screen never has more than one. */
const mainButtons = () => [...screen.getByRole('main').querySelectorAll('button.bg-brand')].map((b) => b.textContent)

/**
 * Opens step 1 from the Today screen. The made-up driver is part-way through the check-in,
 * so its card is the one opened up, and its button says "Carry on".
 */
async function openCheckin(shift: 'day' | 'night' | 'off' = 'day'): Promise<UserEvent> {
  const user = await openToday(shift)
  // The questions are not on the Today screen itself.
  expect(screen.queryByRole('group', { name: checkin('move').question })).toBeNull()
  await user.click(within(await screen.findByRole('region', { name: stepName('checkin') })).getByRole('button', { name: words('today.steps.carryOn') }))
  await screen.findByRole('heading', { level: 1, name: words('pitstop.checkin.title') })
  return user
}

/** Opens step 2 from the Today screen, and says where the driver is at when that is asked. */
async function openStretch(user: UserEvent, at?: 'start' | 'break' | 'end') {
  await user.click(await screen.findByRole('button', { name: (name) => name === stepName('stretch') || name === stepDone('stretch') }))
  if (at) await user.click(await screen.findByRole('button', { name: moment(at).name }))
}

/** The sleep the demo driver has logged, read from the same store the app is using. */
async function sleepLogged(): Promise<number[]> {
  const db = new TruckieDb(DEMO_DB)
  try {
    const today = (await db.checkins.toArray()).map((row) => row.localDate).sort().at(-1)!
    return (await db.bodyEntries.toArray()).filter((e) => e.measure === 'sleep' && !e.deleted && e.localDate === today).map((e) => e.value!)
  } finally {
    db.close()
  }
}

const sleepTap = content.frontDoor.sleepTap

/** Brings the Sleep question back up, the way a driver would: by tapping Sleep in the row along the top. */
async function openSleepQuestion(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: new RegExp(`^${areaName('sleep')}: `) }))
  await screen.findByRole('group', { name: checkin('sleep').question })
}

/** Taps a number of hours under "About how many hours?". */
async function tapHours(user: UserEvent, hours: number) {
  const group = await screen.findByRole('group', { name: sleepTap.followUp })
  const button = within(group).getByRole('button', { name: sleepButton(hours) })
  // The buttons rest for a moment after an answer, so a double tap cannot land on them.
  await waitFor(() => expect(button).toBeEnabled())
  await user.click(button)
}

/** Taps through a routine that is playing, to its end. */
async function playThrough(user: UserEvent, steps: number) {
  await screen.findByRole('timer')
  for (let i = 1; i < steps; i++) await user.click(screen.getByRole('button', { name: words('programs.nextStep') }))
  await user.click(screen.getByRole('button', { name: words('programs.finishRoutine') }))
}

beforeEach(freshPhone)


describe('Today, step by step', () => {
  it('is one numbered list with one count, and only the next step is opened up', async () => {
    await openToday('day')
    // One count for the whole day. The made-up driver has ticked one small thing.
    expect(screen.getByText(dayCount(1))).toBeInTheDocument()
    // Step 1 is opened up with its button. It says "Carry on" because two questions are answered.
    const next = screen.getByRole('region', { name: stepName('checkin') })
    expect(within(next).getByRole('button', { name: words('today.steps.carryOn') })).toBeInTheDocument()
    // Step 2 waits its turn as a plain row, with no Start button of its own.
    expect(screen.getByRole('button', { name: stepName('stretch') })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: stepName('stretch') })).toBeNull()
    expect(within(next).queryByRole('button', { name: words('common.start') })).toBeNull()
    // So the screen has ONE main button, and it is the next step's. (The check on offer under the steps has a quiet "Start" of its own.)
    expect(mainButtons()).toEqual([words('today.steps.carryOn')])
    // The check-in's questions are not on the Today screen itself.
    expect(screen.queryByRole('group', { name: checkin('move').question })).toBeNull()
  })

  it('lists the three small things last, in the order of a shift, and counts each tick', async () => {
    const user = await openToday('day')
    const things = smallThings()
    expect(things).toHaveLength(3)
    // Start of shift comes before a stop, then any time, then after the shift.
    const order = ['start', 'break', 'any', 'end'].map((when) => words(`today.when.${when}`))
    const places = things.map((thing) => order.findIndex((label) => thing.textContent.includes(label)))
    expect(places.every((place) => place >= 0)).toBe(true)
    expect(places).toEqual([...places].sort((x, y) => x - y))

    // One tap ticks a small thing, and the day's one count goes up.
    const before = await pointsOnToday()
    const toDo = things.filter((thing) => thing.getAttribute('aria-pressed') === 'false')
    expect(toDo).toHaveLength(2)
    await user.click(toDo[0]!)
    expect(await screen.findByText(dayCount(2))).toBeInTheDocument()
    expect(await pointsOnToday()).toBe(before + pointsRules.awards.task)
    // A second tap takes the tick off again. The points stay: they are for taking part.
    await user.click(toDo[0]!)
    expect(await screen.findByText(dayCount(1))).toBeInTheDocument()
  })
})

describe('Step 1: the check-in', () => {
  it('asks one question at a time, starting with the first one not answered yet', async () => {
    const user = await openCheckin()
    // It carries the same number as on the Today screen.
    expect(screen.getByText(words('pitstop.step', { step: 1, total: TOTAL }))).toBeInTheDocument()
    // Sleep and Eat are done, so Move comes up first. No other question is on the screen.
    expect(await screen.findByRole('group', { name: checkin('move').question })).toBeInTheDocument()
    expect(screen.getAllByRole('group')).toHaveLength(1)
    expect(await chip('move', words('today.checkin.notYet'))).toHaveAttribute('aria-pressed', 'true')
    const moveAt = content.checkins.items.findIndex((i) => i.area === 'move') + 1
    expect(screen.getByText(words('today.checkin.count', { number: moveAt, total: content.checkins.items.length }))).toBeInTheDocument()

    // One tap answers it, and the next unanswered question comes up by itself.
    await answer(user, 'move', 2)
    expect(await chip('move', checkin('move').options[3])).toBeInTheDocument()
    expect(await screen.findByRole('group', { name: checkin('mind').question })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: checkin('move').question })).toBeNull()
  })

  it('brings a question back to change the answer', async () => {
    const user = await openCheckin()
    await user.click(await screen.findByRole('button', { name: new RegExp(`^${areaName('eat')}: `) }))
    const question = await screen.findByRole('group', { name: checkin('eat').question })
    expect(within(question).getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true')).toHaveLength(1)
    await answer(user, 'eat', 1)
    expect(await chip('eat', checkin('eat').options[2])).toBeInTheDocument()
  })

  it('always shows Lifeline with the Mind question, and keeps a "struggling" answer on the screen with its support card', async () => {
    const user = await openCheckin()
    await user.click(await chip('mind', words('today.checkin.notYet')))
    const lifeline = content.safety.supportLines[0]
    expect(await screen.findByRole('link', { name: new RegExp(lifeline.number) })).toHaveAttribute('href', `tel:${lifeline.tel}`)

    await answer(user, 'mind', 0)
    expect(await screen.findByText(checkin('mind').afterRough)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    // It does not move on by itself. Lifeline is still there after the pause.
    await new Promise((resolve) => setTimeout(resolve, 700))
    expect(screen.getByRole('group', { name: checkin('mind').question })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: new RegExp(lifeline.number) }).length).toBeGreaterThan(0)

    // "Next" moves on when the driver is ready.
    await user.click(screen.getByRole('button', { name: words('today.checkin.next') }))
    expect(await screen.findByRole('group', { name: checkin('move').question })).toBeInTheDocument()
  })

  it('offers the next step only once every question is answered', async () => {
    const user = await openCheckin()
    // Until then the screen has one job: the question.
    expect(screen.queryByRole('button', { name: words('pitstop.checkin.next') })).toBeNull()
    await answer(user, 'move', 1)
    await answer(user, 'mind', 1)
    await answer(user, 'checkups', 2)
    expect(await screen.findByText(words('today.checkin.allDone'))).toBeInTheDocument()
    expect(screen.queryByRole('group')).toBeNull()
    // Then one button leads on to step 2.
    await user.click(await screen.findByRole('button', { name: words('pitstop.checkin.next') }))
    await screen.findByRole('heading', { level: 1, name: content.pitStop.question })
    expect(screen.getByText(words('pitstop.step', { step: 2, total: TOTAL }))).toBeInTheDocument()
  })

  it('can be left at any point, and keeps what was already done', async () => {
    const user = await openToday('day')
    const before = await pointsOnToday()
    await user.click(within(screen.getByRole('region', { name: stepName('checkin') })).getByRole('button', { name: words('today.steps.carryOn') }))
    await answer(user, 'move', 2)
    await screen.findByRole('group', { name: checkin('mind').question })
    await user.click(screen.getByRole('button', { name: words('pitstop.leave') }))
    await screen.findByRole('heading', { name: words('today.title') })
    expect(await pointsOnToday()).toBe(before + pointsRules.awards.checkin)
    // The check-in is still the next step, and the day's count has not moved: a step counts when it is finished.
    expect(within(screen.getByRole('region', { name: stepName('checkin') })).getByRole('button', { name: words('today.steps.carryOn') })).toBeInTheDocument()
    expect(screen.getByText(dayCount(1))).toBeInTheDocument()
  })
})

describe('Sleep hours, logged with one tap in the check-in', () => {
  it('asks "about how many hours" straight after the Sleep question, and saves the number tapped', async () => {
    const user = await openCheckin()
    expect(await sleepLogged()).toEqual([])
    // The hours question only belongs with the Sleep question. It is not up for any other.
    expect(screen.queryByRole('group', { name: sleepTap.followUp })).toBeNull()

    // Answering the Sleep question keeps it on the screen, with the hours question under it.
    await openSleepQuestion(user)
    await answer(user, 'sleep', 1)
    const hours = await screen.findByRole('group', { name: sleepTap.followUp })
    expect(within(hours).getAllByRole('button')).toHaveLength(sleepTap.hours.length)
    await new Promise((resolve) => setTimeout(resolve, 700))
    expect(screen.getByRole('group', { name: sleepTap.followUp })).toBeInTheDocument()

    // One tap logs it and moves on. (Points for a body check number come once a week for each
    // number, and this driver has logged sleep this week already, so no points pop up here.)
    await tapHours(user, 6)
    expect(await screen.findByRole('group', { name: checkin('move').question })).toBeInTheDocument()
    expect(await sleepLogged()).toEqual([6])
  })

  it('never asks twice in a day: once sleep is logged it says so instead', async () => {
    const user = await openCheckin()
    await openSleepQuestion(user)
    await answer(user, 'sleep', 2)
    await tapHours(user, 3)
    await screen.findByRole('group', { name: checkin('move').question })

    await openSleepQuestion(user)
    expect(await screen.findByText(sleepTap.logged)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: sleepTap.followUp })).toBeNull()
    // "3 or less" is saved as 3, and only once.
    expect(await sleepLogged()).toEqual([3])
  })

  it('can be skipped with "Next", and then nothing is logged', async () => {
    const user = await openCheckin()
    await openSleepQuestion(user)
    await screen.findByRole('group', { name: sleepTap.followUp })
    await user.click(screen.getByRole('button', { name: words('today.checkin.next') }))
    expect(await screen.findByRole('group', { name: checkin('move').question })).toBeInTheDocument()
    expect(await sleepLogged()).toEqual([])
  })

  it('keeps a rough night on the screen with its message after the hours are tapped', async () => {
    const user = await openCheckin()
    await openSleepQuestion(user)
    await answer(user, 'sleep', 0)
    expect(await screen.findByText(checkin('sleep').afterRough)).toBeInTheDocument()
    await tapHours(user, 4)
    // The message does not vanish with the tap. The driver moves on when ready.
    expect(await screen.findByText(sleepTap.logged)).toBeInTheDocument()
    expect(screen.getByText(checkin('sleep').afterRough)).toBeInTheDocument()
    expect(screen.getByRole('group', { name: checkin('sleep').question })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: words('today.checkin.next') }))
    expect(await screen.findByRole('group', { name: checkin('move').question })).toBeInTheDocument()
    expect(await sleepLogged()).toEqual([4])
  })
})

describe('Steps 1 and 2, walked through', () => {
  it('goes from the check-in to a stretch, shows what it earned, and leaves the day ticked off on Today', async () => {
    const user = await openToday('day')
    const before = await pointsOnToday()
    await user.click(within(screen.getByRole('region', { name: stepName('checkin') })).getByRole('button', { name: words('today.steps.carryOn') }))

    // Step 1: the check-in, for the three areas not answered yet.
    await screen.findByRole('heading', { level: 1, name: words('pitstop.checkin.title') })
    await answer(user, 'move', 2)
    await answer(user, 'mind', 1)
    await answer(user, 'checkups', 2)
    await screen.findByText(words('today.checkin.allDone'))
    await user.click(await screen.findByRole('button', { name: words('pitstop.checkin.next') }))

    // Step 2: one tap says where the driver is at, then a routine from that list is offered,
    // with the safety notes and a way to swap it.
    await user.click(await screen.findByRole('button', { name: moment('break').name }))
    await screen.findByRole('heading', { level: 1, name: words('pitstop.move.title') })
    expect(screen.getByText(words('pitstop.step', { step: 2, total: TOTAL }))).toBeInTheDocument()
    const offered = moment('break').routines.map(routineName)
    const showing = () => offered.filter((name) => screen.queryByText(name) !== null)
    expect(showing()).toHaveLength(1)
    const first = showing()[0]!
    expect(screen.getByText(content.routines.safety.title)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: words('pitstop.move.swap') }))
    expect(showing()).toHaveLength(1)
    expect(showing()[0]).not.toBe(first)

    const routine = content.routines.items.find((r) => r.name === showing()[0])!
    await user.click(screen.getByRole('button', { name: words('pitstop.move.start') }))
    await playThrough(user, routine.steps.length)

    // Done: three check-ins, the all-five bonus and one routine. No points of its own.
    const a = pointsRules.awards
    const earned = 3 * a.checkin + a.checkinAll + a.routine
    await screen.findByRole('heading', { level: 1, name: words('pitstop.done.title') })
    // Where the day is up to: the check-in, the stretch, and the one small thing ticked before.
    expect(await screen.findByText(words('pitstop.done.count', { done: 3, total: TOTAL }))).toBeInTheDocument()
    expect(screen.getByText(words('pitstop.done.ticksLeft'))).toBeInTheDocument()
    expect(await screen.findByText(words('points.toast', { points: earned }), { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText(words('pitstop.done.moved', { km: earned }))).toBeInTheDocument()
    // The meal line is the one for this part of this shift.
    const meal = content.shiftTips.shifts.find((s) => s.shift === 'day')!.mealPlan.find((m) => m.moment === 'break')!
    expect(screen.getByText(meal.what)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: words('pitstop.done.backToToday') }))
    await screen.findByRole('heading', { name: words('today.title') })
    expect(await pointsOnToday()).toBe(before + earned)
    // Both steps show as done, and neither is opened up any more.
    expect(screen.getByText(dayCount(3))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: stepDone('checkin') })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: stepDone('stretch') })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: stepName('checkin') })).toBeNull()
    expect(screen.queryByRole('region', { name: stepName('stretch') })).toBeNull()
    // With no guided step left, the one other thing on offer takes the one main button.
    const oneMore = within(screen.getByRole('region', { name: words('today.oneMore.title') }))
    await waitFor(() => expect(mainButtons()).toHaveLength(1))
    expect(oneMore.getByRole('button', { name: mainButtons()[0]! })).toBeInTheDocument()

    // Ticking the last two small things finishes the day.
    for (const thing of smallThings().filter((b) => b.getAttribute('aria-pressed') === 'false')) await user.click(thing)
    expect(await screen.findByText(dayCount(TOTAL))).toBeInTheDocument()
    expect(screen.getByRole('status').textContent).toContain(words('today.steps.allDone'))

    // A finished check-in can still be opened to change an answer. Its button then leads back to Today.
    await user.click(screen.getByRole('button', { name: stepDone('checkin') }))
    await screen.findByRole('heading', { level: 1, name: words('pitstop.checkin.title') })
    expect(screen.queryByRole('button', { name: words('pitstop.checkin.next') })).toBeNull()
    await user.click(screen.getByRole('button', { name: words('pitstop.checkin.back') }))
    await screen.findByRole('heading', { name: words('today.title') })
  })

  it('opens at the step tapped: the stretch can be done before the check-in', async () => {
    const user = await openToday('day')
    await openStretch(user)
    // Straight to the stretch, with the number it has on the Today screen.
    await screen.findByRole('heading', { level: 1, name: content.pitStop.question })
    expect(screen.getByText(words('pitstop.step', { step: 2, total: TOTAL }))).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: words('pitstop.checkin.title') })).toBeNull()
  })

  it('shows a drawing with every move of the stretch, and tells screen readers what it shows', async () => {
    const user = await openToday('day')
    await openStretch(user, 'break')
    await screen.findByRole('heading', { level: 1, name: words('pitstop.move.title') })
    const routine = content.routines.items.find((r) => screen.queryByText(r.name) !== null)!
    const shows = (picture: string) => (content.routinePictures.items as Record<string, { shows: string }>)[picture]!.shows
    // The small picture on the card is for looks only: the words beside it already name the routine.
    expect(screen.queryByRole('img', { name: shows(routine.steps[0]!.picture) })).toBeNull()

    await user.click(screen.getByRole('button', { name: words('pitstop.move.start') }))
    await screen.findByRole('timer')
    for (const [i, step] of routine.steps.entries()) {
      expect(screen.getByRole('heading', { level: 1, name: step.title })).toBeInTheDocument()
      expect(screen.getByRole('img', { name: shows(step.picture) })).toBeInTheDocument()
      if (i < routine.steps.length - 1) await user.click(screen.getByRole('button', { name: words('programs.nextStep') }))
    }
  })

  it('goes gently when the driver says their body does not feel right: slow breathing only, with the GP card', async () => {
    const user = await openCheckin()
    await answer(user, 'move', 1)
    await answer(user, 'mind', 2)
    await answer(user, 'checkups', 0)
    // The safety card shows straight away, in the check-in.
    expect(await screen.findByText(checkin('checkups').afterRough)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: words('pitstop.checkin.next') }))
    await user.click(await screen.findByRole('button', { name: moment('break').name }))

    await screen.findByRole('heading', { level: 1, name: words('pitstop.move.titleGently') })
    const rule = content.pitStop.goGently.find((g) => g.area === 'checkups')!
    expect(screen.getByText(rule.text)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText(routineName(rule.routine))).toBeInTheDocument()
    // No other routine is offered, and putting it off is always there.
    expect(screen.queryByRole('button', { name: words('pitstop.move.swap') })).toBeNull()
    expect(screen.getByRole('button', { name: words('pitstop.move.skip') })).toBeInTheDocument()
  })

  it('lets the stretch be put off, and gives nothing for that', async () => {
    const user = await openToday('night')
    const before = await pointsOnToday()
    await openStretch(user, 'end')
    await user.click(await screen.findByRole('button', { name: words('pitstop.move.skip') }))
    // Straight back to Today. Nothing was earned, and the stretch is still to do.
    await screen.findByRole('heading', { name: words('today.title') })
    expect(await pointsOnToday()).toBe(before)
    expect(screen.getByRole('button', { name: stepName('stretch') })).toBeInTheDocument()
    expect(screen.getByText(dayCount(1))).toBeInTheDocument()
  })

  it('does not ask where the driver is at on a day off', async () => {
    const user = await openToday('off')
    await openStretch(user)
    await screen.findByRole('heading', { level: 1, name: words('pitstop.move.title') })
    expect(screen.queryByText(content.pitStop.question)).toBeNull()
    const offered = content.pitStop.dayOff.routines.map(routineName)
    expect(offered.filter((name) => screen.queryByText(name) !== null)).toHaveLength(1)
  })
})
