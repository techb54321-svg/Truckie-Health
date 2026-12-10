import { describe, expect, it } from 'vitest'
import { content } from '../../health-content/index.ts'
import { addDays, type LocalDate } from './dates.ts'
import type { FollowUpCard } from './follow-up.ts'
import { startingHidden, startingNow } from './front-door.ts'
import { checkNotNowKey, comesFirst, dayPlan, oneMore, stepNumber, type DayInput, type OneMoreInput } from './today-plan.ts'

const TODAY = '2026-12-10' as LocalDate
const total = content.checkins.items.length

describe("today's steps", () => {
  const fresh: DayInput = { checkinsDone: 0, checkinTotal: total, routineDone: false, tasksDone: [false, false, false], stretch: true }

  it('is one numbered list: check in, stretch, then the three small things', () => {
    const plan = dayPlan(fresh)
    expect(plan.steps.map((s) => [s.number, s.id])).toEqual([
      [1, 'checkin'],
      [2, 'stretch'],
      [3, 'task-1'],
      [4, 'task-2'],
      [5, 'task-3'],
    ])
    expect(plan).toMatchObject({ done: 0, total: 5, nextGuided: 'checkin', checkinStarted: false, allDone: false })
  })

  it('walks the driver through the check-in first, then the stretch, then leaves the ticks to them', () => {
    expect(dayPlan({ ...fresh, checkinsDone: total }).nextGuided).toBe('stretch')
    expect(dayPlan({ ...fresh, checkinsDone: total, routineDone: true })).toMatchObject({ nextGuided: null, done: 2, allDone: false })
    // The stretch can be done first. The check-in is still the next thing the app walks them through.
    expect(dayPlan({ ...fresh, routineDone: true })).toMatchObject({ nextGuided: 'checkin', done: 1 })
  })

  it('counts the check-in only when every question is answered, and says when it is part-way', () => {
    const partWay = dayPlan({ ...fresh, checkinsDone: total - 1 })
    expect(partWay).toMatchObject({ done: 0, nextGuided: 'checkin', checkinStarted: true })
    expect(partWay.steps[0]).toMatchObject({ id: 'checkin', done: false })
    expect(dayPlan({ ...fresh, checkinsDone: total })).toMatchObject({ done: 1, checkinStarted: false })
  })

  it('has one count for the whole day, and the ticks can come in any order', () => {
    const plan = dayPlan({ ...fresh, tasksDone: [false, true, true] })
    expect(plan).toMatchObject({ done: 2, total: 5, nextGuided: 'checkin', allDone: false })
    expect(plan.steps.filter((s) => s.done).map((s) => s.id)).toEqual(['task-2', 'task-3'])
  })

  it('is done for today when every step is done', () => {
    expect(dayPlan({ checkinsDone: total, checkinTotal: total, routineDone: true, tasksDone: [true, true, true], stretch: true })).toMatchObject({ done: 5, total: 5, nextGuided: null, allDone: true })
  })

  it('has no stretch step when the guided stretch is switched off, and renumbers the rest', () => {
    const plan = dayPlan({ ...fresh, stretch: false, routineDone: true })
    expect(plan.steps.map((s) => s.id)).toEqual(['checkin', 'task-1', 'task-2', 'task-3'])
    expect(plan).toMatchObject({ total: 4, done: 0 })
    expect(stepNumber(plan, 'task-1')).toBe(2)
    expect(stepNumber(plan, 'stretch')).toBeNull()
    expect(dayPlan({ ...fresh, stretch: false, checkinsDone: total }).nextGuided).toBeNull()
  })

  it('gives each step the same number everywhere it is shown', () => {
    const plan = dayPlan(fresh)
    expect(stepNumber(plan, 'checkin')).toBe(1)
    expect(stepNumber(plan, 'stretch')).toBe(2)
    expect(stepNumber(plan, 'task-3')).toBe(5)
  })
})

describe('the one other thing on the Today screen', () => {
  const rules = content.frontDoor.starting
  const allStartingDone = startingNow(rules, { done: [...rules.order], today: TODAY })
  const quiet: OneMoreInput = {
    gp: null,
    starting: allStartingDone,
    firstWeekRunning: false,
    snoreCheckDue: false,
    diabetesCheckDue: false,
    serviceDue: [],
    hiddenUntil: {},
    today: TODAY,
  }
  const seeGp: FollowUpCard = { kind: 'see-gp', action: 'gp', topics: ['bp'], snoozeDays: 14 }

  it('offers nothing when nothing is due', () => {
    expect(oneMore(quiet)).toBeNull()
  })

  it('offers one thing at a time, most important first', () => {
    let input: OneMoreInput = {
      ...quiet,
      gp: seeGp,
      starting: startingNow(rules, { done: ['sleep', 'snore', 'diabetes', 'waist'], today: TODAY }),
      snoreCheckDue: true,
      diabetesCheckDue: true,
      serviceDue: ['waist', 'weight'],
    }
    const seen: string[] = []
    const say = (thing: ReturnType<typeof oneMore>) => (thing?.kind === 'check' ? `${thing.why}:${thing.check}` : (thing?.kind ?? 'nothing'))
    const drop: Record<string, Partial<OneMoreInput>> = {
      gp: { gp: null },
      'starting:bp': { starting: allStartingDone },
      'yearly:snore': { snoreCheckDue: false },
      'yearly:diabetes': { diabetesCheckDue: false },
      'service:waist': { serviceDue: ['weight'] },
      'service:weight': { serviceDue: [] },
    }
    for (let i = 0; i < 6; i++) {
      const now = say(oneMore(input))
      seen.push(now)
      input = { ...input, ...drop[now] }
    }
    expect(seen).toEqual(['gp', 'starting:bp', 'yearly:snore', 'yearly:diabetes', 'service:waist', 'service:weight'])
    expect(oneMore(input)).toBeNull()
  })

  it('asks for the starting checks in their order, one at a time', () => {
    const upTo = (done: readonly (typeof rules.order)[number][]) => oneMore({ ...quiet, starting: startingNow(rules, { done, today: TODAY }) })
    expect(upTo([])).toEqual({ kind: 'check', check: 'sleep', why: 'starting' })
    expect(upTo(['sleep', 'snore'])).toEqual({ kind: 'check', check: 'diabetes', why: 'starting' })
    expect(upTo(['sleep', 'snore', 'diabetes', 'waist'])).toEqual({ kind: 'check', check: 'bp', why: 'starting' })
  })

  it('"Not now" puts off that one check, and the next one is offered instead', () => {
    const hiddenUntil = { [checkNotNowKey('diabetes')]: addDays(TODAY, 14) }
    const starting = (today: LocalDate) => startingNow(rules, { done: ['sleep', 'snore'], hiddenUntil: startingHidden(rules, hiddenUntil), today })
    expect(oneMore({ ...quiet, starting: starting(TODAY), hiddenUntil })).toEqual({ kind: 'check', check: 'waist', why: 'starting' })
    // It comes back on the day given.
    const later = addDays(TODAY, 14)
    expect(oneMore({ ...quiet, starting: starting(later), hiddenUntil, today: later })).toEqual({ kind: 'check', check: 'diabetes', why: 'starting' })
  })

  it('does not ask again, as a yearly or monthly check, for something just put off as a starting check', () => {
    const hiddenUntil = { [checkNotNowKey('diabetes')]: addDays(TODAY, 14), [checkNotNowKey('waist')]: addDays(TODAY, 14), [checkNotNowKey('bp')]: addDays(TODAY, 14) }
    const starting = startingNow(rules, { done: ['sleep', 'snore'], hiddenUntil: startingHidden(rules, hiddenUntil), today: TODAY })
    expect(starting).toMatchObject({ next: null, complete: false })
    const input: OneMoreInput = { ...quiet, starting, diabetesCheckDue: true, serviceDue: ['bp', 'waist'], hiddenUntil }
    expect(oneMore(input)).toBeNull()
    // Weight was never put off, so the monthly service may still ask for it.
    expect(oneMore({ ...input, serviceDue: ['bp', 'waist', 'weight'] })).toEqual({ kind: 'check', check: 'weight', why: 'service' })
  })

  it('leaves the yearly diabetes check and the monthly service until the first week is over', () => {
    const input: OneMoreInput = { ...quiet, firstWeekRunning: true, diabetesCheckDue: true, serviceDue: ['bp'] }
    expect(oneMore(input)).toBeNull()
    // The snore check comes early on purpose, first week or not.
    expect(oneMore({ ...input, snoreCheckDue: true })).toEqual({ kind: 'check', check: 'snore', why: 'yearly' })
    expect(oneMore({ ...input, firstWeekRunning: false })).toEqual({ kind: 'check', check: 'diabetes', why: 'yearly' })
  })

  it('with the starting checks switched off, asks for the yearly checks and the monthly service straight away', () => {
    const input: OneMoreInput = { ...quiet, starting: null, snoreCheckDue: true, diabetesCheckDue: true, serviceDue: ['bp'] }
    expect(oneMore(input)).toEqual({ kind: 'check', check: 'snore', why: 'yearly' })
    expect(oneMore({ ...input, hiddenUntil: { [checkNotNowKey('snore')]: addDays(TODAY, 1) } })).toEqual({ kind: 'check', check: 'diabetes', why: 'yearly' })
  })

  it('never hides a GP reminder from here: that has its own rules', () => {
    const urgent: FollowUpCard = { kind: 'see-gp', action: 'urgent', topics: ['bp'], snoozeDays: null }
    expect(oneMore({ ...quiet, gp: urgent, hiddenUntil: { gp: addDays(TODAY, 30) } })).toEqual({ kind: 'gp', card: urgent })
  })

  it('puts only "see a doctor today" above the steps', () => {
    expect(comesFirst({ kind: 'gp', card: { kind: 'see-gp', action: 'urgent', topics: ['bp'], snoozeDays: null } })).toBe(true)
    expect(comesFirst({ kind: 'gp', card: seeGp })).toBe(false)
    expect(comesFirst({ kind: 'gp', card: { kind: 'see-gp', action: 'gp-soon', topics: ['bp'], snoozeDays: 3 } })).toBe(false)
    expect(comesFirst({ kind: 'gp', card: { kind: 'been-yet', topics: ['bp'] } })).toBe(false)
    expect(comesFirst({ kind: 'check', check: 'waist', why: 'starting' })).toBe(false)
    expect(comesFirst(null)).toBe(false)
  })
})
