import { addDays, type LocalDate } from './dates'
import {
  AREA_IDS,
  activeDatesFromLedger,
  awardsForAction,
  levelFor,
  pointsRules,
  streakAwards,
  streakNow,
  streakRuns,
  totalPoints,
  type Award,
  type PointsAction,
} from './points'

const TODAY = '2026-03-12'

/** Runs a list of actions in order, the way the phone does, and returns the ledger. */
function play(actions: PointsAction[], today: LocalDate = TODAY): Award[] {
  const ledger: Award[] = []
  for (const action of actions) ledger.push(...awardsForAction(action, ledger, today))
  return ledger
}

function daysInARow(start: LocalDate, count: number): LocalDate[] {
  return Array.from({ length: count }, (_, i) => addDays(start, i))
}

describe('points: the basics', () => {
  it('gives 5 points for a check-in, once per area per day', () => {
    const ledger = play([
      { type: 'checkin', localDate: TODAY, area: 'eat' },
      { type: 'checkin', localDate: TODAY, area: 'eat' },
    ])
    expect(ledger.map((a) => a.key)).toEqual([`checkin:${TODAY}:eat`])
    expect(totalPoints(ledger)).toBe(5)
  })

  it('gives a 10 point bonus when all five areas are checked in on one day', () => {
    const ledger = play(AREA_IDS.map((area) => ({ type: 'checkin', localDate: TODAY, area }) as const))
    expect(ledger.filter((a) => a.kind === 'checkin')).toHaveLength(5)
    expect(ledger.filter((a) => a.kind === 'checkin_all').map((a) => a.key)).toEqual([`checkin_all:${TODAY}`])
    expect(totalPoints(ledger)).toBe(5 * 5 + 10)
  })

  it('gives points for the three daily tasks only', () => {
    const ledger = play([
      { type: 'task', localDate: TODAY, slot: 1 },
      { type: 'task', localDate: TODAY, slot: 2 },
      { type: 'task', localDate: TODAY, slot: 3 },
      { type: 'task', localDate: TODAY, slot: 4 },
      { type: 'task', localDate: TODAY, slot: 0 },
      { type: 'task', localDate: TODAY, slot: 1 },
    ])
    expect(totalPoints(ledger)).toBe(30)
  })

  it('caps routines at two a day and habits at five a day', () => {
    const routines = play(Array.from({ length: 4 }, () => ({ type: 'routine', localDate: TODAY }) as const))
    expect(routines.map((a) => a.key)).toEqual([`routine:${TODAY}:1`, `routine:${TODAY}:2`])

    const habits = play(
      ['a', 'b', 'c', 'd', 'e', 'f', 'a'].map((habitKey) => ({ type: 'habit', localDate: TODAY, habitKey }) as const),
    )
    expect(habits).toHaveLength(5)
    expect(totalPoints(habits)).toBe(25)
  })

  it('gives body check points once per measure per week, and AUSDRISK once per year', () => {
    const ledger = play([
      { type: 'body', localDate: '2026-03-09', measure: 'bp' },
      { type: 'body', localDate: '2026-03-12', measure: 'bp' },
      { type: 'body', localDate: '2026-03-12', measure: 'waist' },
      { type: 'ausdrisk', localDate: '2026-03-10' },
      { type: 'ausdrisk', localDate: '2026-03-12' },
    ])
    expect(ledger.map((a) => a.key)).toEqual(['body:2026-W11:bp', 'body:2026-W11:waist', 'ausdrisk:2026'])
    expect(totalPoints(ledger)).toBe(10 + 10 + 20)
  })

  it('never awards the same key twice, whatever order things arrive in', () => {
    const actions: PointsAction[] = [
      { type: 'checkin', localDate: TODAY, area: 'eat' },
      { type: 'task', localDate: TODAY, slot: 1 },
      { type: 'body', localDate: TODAY, measure: 'weight' },
    ]
    const ledger = play([...actions, ...actions, ...actions])
    expect(new Set(ledger.map((a) => a.key)).size).toBe(ledger.length)
    expect(totalPoints(ledger)).toBe(5 + 10 + 10)
  })
})

describe('points: taking part only, never results', () => {
  it('has no way to pass a health value into the points rules', () => {
    // The action types carry a date and a label only. This test fails to compile if someone adds a value.
    const action: PointsAction = { type: 'body', localDate: TODAY, measure: 'weight' }
    expect(Object.keys(action).sort()).toEqual(['localDate', 'measure', 'type'])
    expect(pointsRules.principle).toMatch(/never for results/i)
  })
})

describe('points: only for days close to today', () => {
  it('gives nothing for days more than 14 days old or more than 1 day ahead', () => {
    expect(play([{ type: 'checkin', localDate: addDays(TODAY, -15), area: 'eat' }])).toEqual([])
    expect(play([{ type: 'checkin', localDate: addDays(TODAY, 2), area: 'eat' }])).toEqual([])
    expect(play([{ type: 'checkin', localDate: addDays(TODAY, -14), area: 'eat' }])).toHaveLength(1)
    expect(play([{ type: 'checkin', localDate: addDays(TODAY, 1), area: 'eat' }])).toHaveLength(1)
  })
})

describe('streaks', () => {
  it('counts days in a row', () => {
    const runs = streakRuns(daysInARow('2026-03-01', 5))
    expect(runs).toHaveLength(1)
    expect(runs[0]).toMatchObject({ start: '2026-03-01', lastActive: '2026-03-05', length: 5, forgiven: [] })
  })

  it('forgives one missed day', () => {
    const runs = streakRuns(['2026-03-01', '2026-03-02', '2026-03-04', '2026-03-05'])
    expect(runs).toHaveLength(1)
    expect(runs[0]).toMatchObject({ length: 4, forgiven: ['2026-03-03'] })
  })

  it('does not forgive two missed days in a row', () => {
    const runs = streakRuns(['2026-03-01', '2026-03-02', '2026-03-05'])
    expect(runs.map((r) => [r.start, r.length])).toEqual([
      ['2026-03-01', 2],
      ['2026-03-05', 1],
    ])
  })

  it('forgives only one missed day in any 7 days', () => {
    // Missed the 3rd (forgiven). Missed the 6th: only 3 days later, so the run ends.
    const tooSoon = streakRuns(['2026-03-01', '2026-03-02', '2026-03-04', '2026-03-05', '2026-03-07'])
    expect(tooSoon.map((r) => [r.start, r.length])).toEqual([
      ['2026-03-01', 4],
      ['2026-03-07', 1],
    ])
    // Missed the 3rd and then the 10th: 7 days apart, so both are forgiven.
    const ok = streakRuns(['2026-03-01', '2026-03-02', ...daysInARow('2026-03-04', 6), '2026-03-11'])
    expect(ok).toHaveLength(1)
    expect(ok[0]!.forgiven).toEqual(['2026-03-03', '2026-03-10'])
  })

  it('awards each milestone once per run, dated the day it was reached', () => {
    const awards = streakAwards(daysInARow('2026-03-01', 8))
    expect(awards).toEqual([
      { key: 'streak:2026-03-01:3', kind: 'streak', points: 10, localDate: '2026-03-03' },
      { key: 'streak:2026-03-01:7', kind: 'streak', points: 25, localDate: '2026-03-07' },
    ])
  })

  it('adds streak bonuses to the ledger as check-ins come in', () => {
    const start = addDays(TODAY, -6)
    const ledger = play(daysInARow(start, 7).map((localDate) => ({ type: 'checkin', localDate, area: 'mind' }) as const))
    expect(ledger.filter((a) => a.kind === 'streak').map((a) => a.key)).toEqual([`streak:${start}:3`, `streak:${start}:7`])
    expect(totalPoints(ledger)).toBe(7 * 5 + 10 + 25)
    expect(activeDatesFromLedger(ledger)).toHaveLength(7)
  })

  it('shows the streak as alive today, even before today is done', () => {
    const dates = daysInARow('2026-03-08', 4) // 8th to 11th
    expect(streakNow(dates, '2026-03-11')).toMatchObject({ length: 4, doneToday: true, usingRestDay: false })
    expect(streakNow(dates, '2026-03-12')).toMatchObject({ length: 4, doneToday: false, usingRestDay: false })
    // Missed the 12th: still alive on the 13th thanks to the rest day.
    expect(streakNow(dates, '2026-03-13')).toMatchObject({ length: 4, doneToday: false, usingRestDay: true })
    // Missed the 12th and 13th: gone.
    expect(streakNow(dates, '2026-03-14')).toMatchObject({ length: 0, longest: 4 })
  })

  it('tells the driver what the next milestone is', () => {
    expect(streakNow(daysInARow('2026-03-08', 4), '2026-03-11').nextMilestone).toEqual({ days: 7, points: 25 })
    expect(streakNow([], TODAY)).toMatchObject({ length: 0, nextMilestone: { days: 3, points: 10 } })
  })
})

describe('levels', () => {
  it('moves up through the truck classes', () => {
    expect(levelFor(0)).toMatchObject({ id: 'ute', index: 0, pointsToNext: 300 })
    expect(levelFor(299).id).toBe('ute')
    expect(levelFor(300).id).toBe('rigid')
    expect(levelFor(1000).id).toBe('semi')
    expect(levelFor(2500).id).toBe('bdouble')
    expect(levelFor(999_999)).toMatchObject({ id: 'roadtrain', next: null, progress: 1 })
  })

  it('shows progress through the current level', () => {
    expect(levelFor(650).progress).toBeCloseTo(0.5)
  })
})
