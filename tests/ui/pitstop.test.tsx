/**
 * The pit stop and its one-at-a-time check-in, tapped through the way a driver would.
 *
 * The check-in lives inside the pit stop, one tap from the Today screen, so the Today screen
 * stays short. (With the pit stop switched off it sits on Today: see upgrade-off.test.tsx.)
 *
 * The driver is the made-up demo driver. Today they have already checked in for Sleep and Eat
 * and ticked one task, so there is something left to do. They have not logged last night's
 * sleep. The lap here is made up for the test.
 */
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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

/** Opens the app as the demo driver, on the Today screen, with today set to the shift asked for. */
async function openToday(shift: 'day' | 'night' | 'off' = 'day'): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={new FakeBackend()} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  await user.click(await screen.findByRole('button', { name: words('auth.tryDemo') }))
  await screen.findByRole('heading', { name: words('today.title') })
  await user.click(await screen.findByRole('button', { name: new RegExp(words('today.changeShift')) }))
  await user.click(within(await screen.findByRole('dialog', { name: words('today.shiftSheetTitle') })).getByRole('button', { name: shiftName(shift) }))
  await screen.findByText(shiftName(shift))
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

async function startPitStop(user: UserEvent, at?: 'start' | 'break' | 'end') {
  await user.click(await screen.findByRole('button', { name: words('today.pitStop.start') }))
  if (at) await user.click(await screen.findByRole('button', { name: moment(at).name }))
}

/** Opens the pit stop on its first step, the check-in. */
async function openCheckin(): Promise<UserEvent> {
  const user = await openToday('day')
  // The questions are not on the Today screen itself.
  expect(screen.queryByRole('group', { name: checkin('move').question })).toBeNull()
  await startPitStop(user, 'break')
  await screen.findByRole('heading', { level: 1, name: words('pitstop.checkin.title') })
  return user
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

describe('The check-in, in the pit stop', () => {
  it('asks one question at a time, starting with the first one not answered yet', async () => {
    const user = await openCheckin()
    // Sleep and Eat are done, so Move comes up first. No other question is on the screen.
    expect(await screen.findByRole('group', { name: checkin('move').question })).toBeInTheDocument()
    expect(screen.getAllByRole('group')).toHaveLength(1)
    expect(await chip('move', words('today.checkin.notYet'))).toHaveAttribute('aria-pressed', 'true')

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

  it('says so when all five are done', async () => {
    const user = await openCheckin()
    await answer(user, 'move', 1)
    await answer(user, 'mind', 1)
    await answer(user, 'checkups', 2)
    expect(await screen.findByText(words('today.checkin.allDone'))).toBeInTheDocument()
    expect(screen.queryByRole('group')).toBeNull()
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

describe('The pit stop', () => {
  it('walks through the check-in, a routine and the tasks, then shows what it earned', async () => {
    const user = await openToday('day')
    const before = await pointsOnToday()
    await startPitStop(user, 'break')

    // Step 1: the check-in, for the three areas not answered yet.
    await screen.findByRole('heading', { level: 1, name: words('pitstop.checkin.title') })
    expect(screen.getByRole('button', { name: words('pitstop.checkin.skip') })).toBeInTheDocument()
    await answer(user, 'move', 2)
    await answer(user, 'mind', 1)
    await answer(user, 'checkups', 2)
    await screen.findByText(words('today.checkin.allDone'))
    await user.click(screen.getByRole('button', { name: words('common.continue') }))

    // Step 2: a routine from the "on a break" list, with the safety notes, and a way to swap it.
    await screen.findByRole('heading', { level: 1, name: words('pitstop.move.title') })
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

    // Step 3: today's three tasks. One was ticked already; tick another.
    await screen.findByRole('heading', { level: 1, name: words('pitstop.tasks.title') })
    const tasks = within(screen.getByRole('main')).getAllByRole('button', { pressed: false })
    expect(tasks).toHaveLength(2)
    await user.click(tasks[0]!)
    await user.click(screen.getByRole('button', { name: words('pitstop.tasks.finish') }))

    // Done: three check-ins, the all-five bonus, one routine and one task. No points of its own.
    const a = pointsRules.awards
    const earned = 3 * a.checkin + a.checkinAll + a.routine + a.task
    await screen.findByRole('heading', { level: 1, name: words('pitstop.done.title') })
    expect(await screen.findByText(words('points.toast', { points: earned }), { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText(words('pitstop.done.moved', { km: earned }))).toBeInTheDocument()
    // The meal line is the one for this part of this shift.
    const meal = content.shiftTips.shifts.find((s) => s.shift === 'day')!.mealPlan.find((m) => m.moment === 'break')!
    expect(screen.getByText(meal.what)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: words('pitstop.done.backToToday') }))
    await screen.findByRole('heading', { name: words('today.title') })
    expect(await pointsOnToday()).toBe(before + earned)
    const card = screen.getByRole('region', { name: words('today.pitStop.title') })
    expect(within(card).getByText(words('today.pitStop.done'))).toBeInTheDocument()
    expect(within(card).getByText(words('today.pitStop.count', { done: 5, total: 5 }))).toBeInTheDocument()
  })

  it('shows a drawing with every step of the stretch, and tells screen readers what it shows', async () => {
    const user = await openToday('day')
    await startPitStop(user, 'break')
    await user.click(await screen.findByRole('button', { name: words('pitstop.checkin.skip') }))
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
    const user = await openToday('day')
    await startPitStop(user, 'break')
    await answer(user, 'move', 1)
    await answer(user, 'mind', 2)
    await answer(user, 'checkups', 0)
    // The safety card shows straight away, in the check-in.
    expect(await screen.findByText(checkin('checkups').afterRough)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: words('common.continue') }))

    await screen.findByRole('heading', { level: 1, name: words('pitstop.move.titleGently') })
    const rule = content.pitStop.goGently.find((g) => g.area === 'checkups')!
    expect(screen.getByText(rule.text)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText(routineName(rule.routine))).toBeInTheDocument()
    // No other routine is offered, and skipping is always there.
    expect(screen.queryByRole('button', { name: words('pitstop.move.swap') })).toBeNull()
    expect(screen.getByRole('button', { name: words('pitstop.move.skip') })).toBeInTheDocument()
  })

  it('lets every step be skipped, and gives nothing for skipping', async () => {
    const user = await openToday('night')
    const before = await pointsOnToday()
    await startPitStop(user, 'end')
    await user.click(await screen.findByRole('button', { name: words('pitstop.checkin.skip') }))
    await user.click(await screen.findByRole('button', { name: words('pitstop.move.skip') }))
    await user.click(await screen.findByRole('button', { name: words('pitstop.tasks.finish') }))
    await screen.findByRole('heading', { level: 1, name: words('pitstop.done.title') })
    expect(screen.getByText(words('pitstop.done.noPoints'))).toBeInTheDocument()
    expect(screen.queryByText(wordsPattern('pitstop.done.moved'))).toBeNull()

    await user.click(screen.getByRole('button', { name: words('pitstop.done.backToToday') }))
    expect(await pointsOnToday()).toBe(before)
  })

  it('does not ask where the driver is at on a day off', async () => {
    const user = await openToday('off')
    await startPitStop(user)
    await screen.findByRole('heading', { level: 1, name: words('pitstop.checkin.title') })
    expect(screen.queryByText(content.pitStop.question)).toBeNull()
    await user.click(screen.getByRole('button', { name: words('pitstop.checkin.skip') }))
    await screen.findByRole('heading', { level: 1, name: words('pitstop.move.title') })
    const offered = content.pitStop.dayOff.routines.map(routineName)
    expect(offered.filter((name) => screen.queryByText(name) !== null)).toHaveLength(1)
  })

  it('can be left at any point, and keeps what was already done', async () => {
    const user = await openToday('day')
    const before = await pointsOnToday()
    await startPitStop(user, 'start')
    await answer(user, 'move', 2)
    await screen.findByRole('group', { name: checkin('mind').question })
    await user.click(screen.getByRole('button', { name: words('pitstop.leave') }))
    await screen.findByRole('heading', { name: words('today.title') })
    expect(await pointsOnToday()).toBe(before + pointsRules.awards.checkin)
    // Sleep and Eat were done before. Move makes three.
    const card = screen.getByRole('region', { name: words('today.pitStop.title') })
    expect(within(card).getByText(words('today.pitStop.count', { done: 3, total: content.checkins.items.length }))).toBeInTheDocument()
  })
})
