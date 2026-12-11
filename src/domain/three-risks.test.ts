import { describe, expect, it } from 'vitest'
import { content } from '../../health-content/index.ts'
import { addDays, type LocalDate } from './dates.ts'
import type { FollowUpCard } from './follow-up.ts'
import type { MemberNow } from './front-door.ts'
import { changeNow, changeOption, firstPick, gpComesFirst, leadMember, riskRows, risksChecked, suggestChange, todayFocus, type FocusInput, type RiskInput } from './three-risks.ts'
import { checkNotNowKey } from './today-plan.ts'

const TODAY = '2026-12-11' as LocalDate
const goals = content.frontDoor.goals
const rules = content.oneChange
const habitKeys = content.habits.items.map((h): string => h.key)

const rows = (known: MemberNow[], extra: Partial<RiskInput> = {}) => riskRows(goals, { known, hiddenUntil: {}, today: TODAY, ...extra })
const allChecked: MemberNow[] = [
  { id: 'sleep', light: 'green' },
  { id: 'snore', light: null },
  { id: 'diabetes', light: 'green' },
  { id: 'bp', light: 'green' },
]

describe('the three lights', () => {
  it('are Sleep, Diabetes risk and Blood pressure, in that order', () => {
    expect(goals.map((g) => g.id)).toEqual(['sleep', 'diabetes', 'bp'])
    expect(rows([]).map((r) => r.goal.name)).toEqual(['Sleep', 'Diabetes risk', 'Blood pressure'])
  })

  it('start with nothing checked, and offer each light its first check', () => {
    const fresh = rows([])
    expect(fresh.map((r) => [r.goal.id, r.check, r.checked, r.now.light])).toEqual([
      ['sleep', 'sleep', false, null],
      ['diabetes', 'diabetes', false, null],
      ['bp', 'bp', false, null],
    ])
    expect(risksChecked(fresh)).toBe(0)
  })

  it('need both sleep hours and the snore check before the Sleep light counts as checked', () => {
    const [sleep] = rows([{ id: 'sleep', light: 'amber' }])
    expect(sleep).toMatchObject({ checked: false, check: 'snore' })
    expect(sleep!.now.light).toBe('amber')
    expect(rows([{ id: 'sleep', light: 'amber' }, { id: 'snore', light: null }])[0]).toMatchObject({ checked: true, check: null })
  })

  it('never wait for waist or weight: those come later, with the monthly service', () => {
    const [, diabetes] = rows([{ id: 'diabetes', light: 'green' }])
    expect(diabetes).toMatchObject({ checked: true, check: null })
    // But once a waist is logged, it counts towards the light.
    expect(rows([{ id: 'diabetes', light: 'green' }, { id: 'waist', light: 'red' }])[1]!.now.light).toBe('red')
  })

  it('count how many are checked', () => {
    expect(risksChecked(rows([{ id: 'bp', light: 'green' }]))).toBe(1)
    expect(risksChecked(rows(allChecked))).toBe(3)
  })

  it('remember a check that was put off, until the day it may come back', () => {
    const hiddenUntil = { [checkNotNowKey('bp')]: addDays(TODAY, 14) }
    expect(rows([], { hiddenUntil })[2]).toMatchObject({ check: 'bp', putOff: true, checked: false })
    expect(rows([], { hiddenUntil, today: addDays(TODAY, 14) })[2]).toMatchObject({ check: 'bp', putOff: false })
    // Putting off one check says nothing about the others.
    expect(rows([], { hiddenUntil })[1]).toMatchObject({ check: 'diabetes', putOff: false })
  })

  it('leave out a check that is switched off', () => {
    const noSnore = (id: string) => id !== 'snore'
    expect(rows([{ id: 'sleep', light: 'green' }], { available: noSnore })[0]).toMatchObject({ checked: true, check: null })
  })

  it('say which number a light takes its colour from', () => {
    const [sleep, diabetes, bp] = goals
    expect(leadMember(diabetes!, [])).toBeNull()
    // The worst light in the group.
    expect(leadMember(diabetes!, [{ id: 'diabetes', light: 'green' }, { id: 'waist', light: 'red' }, { id: 'weight', light: 'amber' }])).toBe('waist')
    // Two the same: the one listed first.
    expect(leadMember(diabetes!, [{ id: 'waist', light: 'amber' }, { id: 'diabetes', light: 'amber' }])).toBe('diabetes')
    // A check with no light still counts when it is all there is.
    expect(leadMember(sleep!, [{ id: 'snore', light: null }])).toBe('snore')
    expect(leadMember(sleep!, [{ id: 'snore', light: null }, { id: 'sleep', light: 'green' }])).toBe('sleep')
    expect(leadMember(sleep!, [{ id: 'snore', light: 'red' }, { id: 'sleep', light: 'green' }], (id) => id !== 'snore')).toBe('sleep')
    expect(leadMember(bp!, [{ id: 'bp', light: 'amber' }, { id: 'waist', light: 'red' }])).toBe('bp')
  })
})

describe('the one change', () => {
  const on = (habitKey: string, startedOn: LocalDate, active = true) => ({ habitKey, active, startedOn })
  const tick = (habitKey: string, localDate: LocalDate, done = true) => ({ habitKey, localDate, done })

  it('is nothing until a habit is switched on', () => {
    expect(changeNow(rules, habitKeys, [], [], TODAY)).toBeNull()
    expect(changeNow(rules, habitKeys, [on('no-sugary-drink', TODAY, false)], [], TODAY)).toBeNull()
  })

  it('runs for a week from the day it was picked, with a tick for each day done', () => {
    const start = addDays(TODAY, -2)
    const now = changeNow(rules, habitKeys, [on('no-sugary-drink', start)], [tick('no-sugary-drink', start), tick('no-sugary-drink', addDays(start, 1), false), tick('walk-at-stop', TODAY)], TODAY)!
    expect(now).toMatchObject({ habitKey: 'no-sugary-drink', startedOn: start, ticked: 1, doneToday: false, reviewDue: false })
    expect(now.days).toHaveLength(rules.weekDays)
    expect(now.days.map((d) => d.done)).toEqual([true, false, false, false, false, false, false])
    expect(now.days.map((d) => d.isToday)).toEqual([false, false, true, false, false, false, false])
    expect(now.days.filter((d) => d.ahead)).toHaveLength(4)
  })

  it('knows when today is ticked', () => {
    const now = changeNow(rules, habitKeys, [on('walk-at-stop', TODAY)], [tick('walk-at-stop', TODAY)], TODAY)!
    expect(now).toMatchObject({ doneToday: true, ticked: 1 })
  })

  it('asks "keep going, or try another?" once the week is over, and not a day before', () => {
    const habits = [on('caffeine-cutoff', addDays(TODAY, -(rules.weekDays - 1)))]
    expect(changeNow(rules, habitKeys, habits, [], TODAY)!.reviewDue).toBe(false)
    const after = changeNow(rules, habitKeys, habits, [], addDays(TODAY, 1))!
    expect(after.reviewDue).toBe(true)
    // The week it shows is the one that just finished.
    expect(after.days.every((d) => !d.ahead && !d.isToday)).toBe(true)
  })

  it('takes the habit started last when more than one is switched on', () => {
    const habits = [on('water-bottle', '2026-11-01'), on('walk-at-stop', '2026-12-05'), on('screens-off', '2026-11-20')]
    expect(changeNow(rules, habitKeys, habits, [], TODAY)!.habitKey).toBe('walk-at-stop')
    // Started on the same day: the one listed first among the habits on offer.
    const sameDay = [on('call-someone', '2026-11-01'), on('walk-at-stop', '2026-11-01'), on('screens-off', '2026-11-01')]
    expect(changeNow(rules, habitKeys, sameDay, [], TODAY)!.habitKey).toBe('screens-off')
  })

  it('ignores a habit the app no longer knows', () => {
    expect(changeNow(rules, habitKeys, [on('gone-habit', TODAY)], [], TODAY)).toBeNull()
  })

  it('copes with a start day that has not come yet (a phone clock wound back)', () => {
    const now = changeNow(rules, habitKeys, [on('walk-at-stop', addDays(TODAY, 3))], [], TODAY)!
    expect(now.startedOn).toBe(TODAY)
    expect(now.days[0]).toMatchObject({ date: TODAY, isToday: true })
    expect(now.reviewDue).toBe(false)
  })

  it('says which light a habit is for, and why', () => {
    expect(changeOption(rules, 'no-added-salt')).toMatchObject({ goal: 'bp', lead: 'For your blood pressure' })
    // The walk is offered for two lights. It goes with the one asked for, or the first.
    expect(changeOption(rules, 'walk-at-stop')!.goal).toBe('diabetes')
    expect(changeOption(rules, 'walk-at-stop', 'bp')!.goal).toBe('bp')
    expect(changeOption(rules, 'water-bottle')).toBeNull()
  })
})

describe('the change the app suggests', () => {
  const lights = (sleep: MemberNow['light'], diabetes: MemberNow['light'], bp: MemberNow['light']) =>
    rows([
      { id: 'sleep', light: sleep },
      { id: 'snore', light: null },
      { id: 'diabetes', light: diabetes },
      { id: 'bp', light: bp },
    ])

  it('goes for a red light first, then an amber one', () => {
    expect(suggestChange(rules, lights('amber', 'green', 'red'))).toEqual({ goal: 'bp', habit: 'no-added-salt', flagged: true })
    expect(suggestChange(rules, lights('green', 'amber', 'green'))).toEqual({ goal: 'diabetes', habit: 'no-sugary-drink', flagged: true })
  })

  it('takes two lights of the same colour in the order Sleep, Diabetes risk, Blood pressure', () => {
    expect(suggestChange(rules, lights('red', 'red', 'red')).goal).toBe('sleep')
    expect(suggestChange(rules, lights('green', 'amber', 'amber')).goal).toBe('diabetes')
  })

  it('starts with the first group, without a tag, when no light is amber or red', () => {
    expect(suggestChange(rules, lights('green', 'green', 'green'))).toEqual({ goal: 'sleep', habit: 'caffeine-cutoff', flagged: false })
    expect(suggestChange(rules, rows([]))).toMatchObject({ goal: 'sleep', flagged: false })
  })

  it('steers away from the habit the driver has just done a week of', () => {
    expect(suggestChange(rules, lights('green', 'red', 'green'), 'no-sugary-drink')).toMatchObject({ goal: 'diabetes', habit: 'walk-at-stop' })
    expect(suggestChange(rules, lights('green', 'red', 'green'), 'caffeine-cutoff').habit).toBe('no-sugary-drink')
  })
})

describe('the habit picked when "Your one change" opens', () => {
  const suggestion = { goal: 'bp', habit: 'no-added-salt' } as const
  const running = (habitKey: string) => ({ habitKey, reviewDue: false })

  it('is the app\'s suggestion when no change is running, so starting takes one tap', () => {
    expect(firstPick(rules, null, suggestion)).toEqual({ goal: 'bp', habit: 'no-added-salt' })
  })

  it('is the change that is running, so one stray tap cannot swap it and start its week again', () => {
    expect(firstPick(rules, running('no-sugary-drink'), suggestion)).toEqual({ goal: 'diabetes', habit: 'no-sugary-drink' })
    expect(firstPick(rules, running('caffeine-cutoff'), suggestion)).toEqual({ goal: 'sleep', habit: 'caffeine-cutoff' })
  })

  it('is the suggestion again once the week is up: that is the time to look at a different one', () => {
    expect(firstPick(rules, { habitKey: 'no-sugary-drink', reviewDue: true }, suggestion)).toEqual({ goal: 'bp', habit: 'no-added-salt' })
  })

  it('takes the card under the light listed first, for a habit offered for two lights', () => {
    // The walk is offered for diabetes risk and for blood pressure. The suggested light is the one listed first.
    expect(firstPick(rules, running('walk-at-stop'), suggestion)).toEqual({ goal: 'bp', habit: 'walk-at-stop' })
    expect(firstPick(rules, running('walk-at-stop'), { goal: 'sleep', habit: 'caffeine-cutoff' })).toEqual({ goal: 'diabetes', habit: 'walk-at-stop' })
  })

  it('is nothing when the running habit is not on offer for any light', () => {
    // A habit from the older Habits screen. It can be stopped, or swapped by picking one from the list.
    expect(firstPick(rules, running('water-bottle'), suggestion)).toBeNull()
  })
})

describe('the one main button on Today', () => {
  const checkedRows = rows(allChecked)
  const change = { doneToday: false, reviewDue: false }
  const quiet: FocusInput = { gp: null, rows: checkedRows, change: { ...change, doneToday: true }, recheck: null }
  const routine: FollowUpCard = { kind: 'see-gp', action: 'gp', topics: ['diabetes'], snoozeDays: 14 }
  const soon: FollowUpCard = { kind: 'see-gp', action: 'gp-soon', topics: ['snore'], snoozeDays: 3 }
  const urgent: FollowUpCard = { kind: 'see-gp', action: 'urgent', topics: ['bp'], snoozeDays: null }
  const beenYet: FollowUpCard = { kind: 'been-yet', topics: ['bp'] }

  it('has nothing to ask for when everything is done', () => {
    expect(todayFocus(quiet)).toEqual({ kind: 'done' })
  })

  it('goes to one thing at a time, most important first', () => {
    let input: FocusInput = { gp: urgent, rows: rows([]), change: null, recheck: { check: 'bp', why: 'service' } }
    const seen: string[] = []
    const say = (f: ReturnType<typeof todayFocus>) => (f.kind === 'check' ? `check:${f.check}` : f.kind === 'change' ? `change:${f.step}` : f.kind === 'recheck' ? `recheck:${f.check}` : f.kind)
    const next: Record<string, () => Partial<FocusInput>> = {
      gp: () => ({ gp: input.gp === urgent ? routine : null }),
      'check:sleep': () => ({ rows: rows([{ id: 'sleep', light: 'green' }]) }),
      'check:snore': () => ({ rows: rows([{ id: 'sleep', light: 'green' }, { id: 'snore', light: 'amber' }]) }),
      'check:diabetes': () => ({ rows: rows([{ id: 'sleep', light: 'green' }, { id: 'snore', light: 'amber' }, { id: 'diabetes', light: 'red' }]) }),
      'check:bp': () => ({ rows: checkedRows }),
      'change:pick': () => ({ change: { doneToday: false, reviewDue: true } }),
      'change:review': () => ({ change }),
      'change:tick': () => ({ change: { ...change, doneToday: true } }),
      'recheck:bp': () => ({ recheck: null }),
    }
    for (let i = 0; i < 12; i++) {
      const now = say(todayFocus(input))
      seen.push(now)
      if (now === 'done') break
      input = { ...input, ...next[now]!() }
    }
    expect(seen).toEqual(['gp', 'check:sleep', 'check:snore', 'check:diabetes', 'check:bp', 'gp', 'change:pick', 'change:review', 'change:tick', 'recheck:bp', 'done'])
  })

  it('puts "see a doctor today" and "see your GP soon" ahead of a first check', () => {
    expect(todayFocus({ ...quiet, rows: rows([]), gp: urgent })).toEqual({ kind: 'gp' })
    expect(todayFocus({ ...quiet, rows: rows([]), gp: soon })).toEqual({ kind: 'gp' })
    expect(gpComesFirst(urgent)).toBe(true)
    expect(gpComesFirst(soon)).toBe(true)
  })

  it('leaves a routine GP reminder, and "been yet?", until the first checks are done or put off', () => {
    for (const gp of [routine, beenYet]) {
      expect(gpComesFirst(gp)).toBe(false)
      expect(todayFocus({ ...quiet, rows: rows([]), gp })).toMatchObject({ kind: 'check', check: 'sleep' })
      expect(todayFocus({ ...quiet, gp })).toEqual({ kind: 'gp' })
    }
    expect(gpComesFirst(null)).toBe(false)
  })

  it('skips a check that was put off, and moves on to the next one', () => {
    const hiddenUntil = { [checkNotNowKey('diabetes')]: addDays(TODAY, 14) }
    const known: MemberNow[] = [
      { id: 'sleep', light: 'green' },
      { id: 'snore', light: null },
    ]
    expect(todayFocus({ ...quiet, rows: rows(known, { hiddenUntil }) })).toEqual({ kind: 'check', goal: 'bp', check: 'bp' })
    // Both put off: the driver can still get on with their one change.
    const both = { ...hiddenUntil, [checkNotNowKey('bp')]: addDays(TODAY, 14) }
    expect(todayFocus({ ...quiet, rows: rows(known, { hiddenUntil: both }), change: null })).toEqual({ kind: 'change', step: 'pick' })
    // And the check is asked for again on the day it comes back.
    expect(todayFocus({ ...quiet, rows: rows(known, { hiddenUntil: both, today: addDays(TODAY, 14) }) })).toMatchObject({ kind: 'check', check: 'diabetes' })
  })

  it('asks for the tick before a check that is due again', () => {
    const recheck = { check: 'bp', why: 'service' } as const
    expect(todayFocus({ ...quiet, change, recheck })).toEqual({ kind: 'change', step: 'tick' })
    expect(todayFocus({ ...quiet, recheck })).toEqual({ kind: 'recheck', check: 'bp', why: 'service' })
  })
})

describe('the one-change content', () => {
  it('offers habits for each of the three lights, in the same order as the lights', () => {
    expect(rules.lights.map((l) => l.goal)).toEqual(goals.map((g) => g.id))
    for (const light of rules.lights) expect(light.options.length).toBeGreaterThanOrEqual(2)
  })

  it('only offers habits the app knows', () => {
    for (const light of rules.lights) for (const option of light.options) expect(habitKeys).toContain(option.habit)
  })
})
