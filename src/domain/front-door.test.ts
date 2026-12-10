import { describe, expect, it } from 'vitest'
import { content } from '../../health-content/index.ts'
import { goalNow, isSleepTap, startingDone, startingHidden, startingNow, suggestPlan, type MemberNow } from './front-door.ts'
import { checkNotNowKey } from './today-plan.ts'

const rules = content.frontDoor
const sleep = rules.goals.find((g) => g.id === 'sleep')!
const heart = rules.goals.find((g) => g.id === 'heart')!

describe('the two goal lights', () => {
  it('shows no light, and counts what is missing, before anything is logged', () => {
    expect(goalNow(sleep, [])).toEqual({ id: 'sleep', light: null, red: 0, amber: 0, missing: 2 })
    // Weight is optional, so a driver with no scales is not nagged about it.
    expect(goalNow(heart, [])).toEqual({ id: 'heart', light: null, red: 0, amber: 0, missing: 3 })
  })

  it('takes the worst light in the group', () => {
    const known: MemberNow[] = [
      { id: 'waist', light: 'red' },
      { id: 'bp', light: 'amber' },
      { id: 'weight', light: 'red' },
      { id: 'diabetes', light: 'green' },
    ]
    expect(goalNow(heart, known)).toEqual({ id: 'heart', light: 'red', red: 2, amber: 1, missing: 0 })
    expect(goalNow(heart, [{ id: 'bp', light: 'amber' }, { id: 'waist', light: 'green' }])).toMatchObject({ light: 'amber', red: 0, amber: 1, missing: 1 })
    expect(goalNow(heart, [{ id: 'waist', light: 'green' }, { id: 'bp', light: 'green' }, { id: 'diabetes', light: 'green' }])).toMatchObject({ light: 'green', missing: 0 })
  })

  it('only looks at its own members', () => {
    expect(goalNow(sleep, [{ id: 'waist', light: 'red' }, { id: 'sleep', light: 'green' }])).toEqual({ id: 'sleep', light: 'green', red: 0, amber: 0, missing: 1 })
  })

  it('counts a check with no light as done, but never as green', () => {
    // A snore check with no signs shows no light on purpose, so it is never read as an all-clear.
    expect(goalNow(sleep, [{ id: 'snore', light: null }])).toEqual({ id: 'sleep', light: null, red: 0, amber: 0, missing: 1 })
    expect(goalNow(sleep, [{ id: 'snore', light: null }, { id: 'sleep', light: 'amber' }])).toMatchObject({ light: 'amber', missing: 0 })
  })

  it('leaves out a number that is switched off, so it is never counted as missing', () => {
    const noSnore = (id: string) => id !== 'snore'
    expect(goalNow(sleep, [], noSnore)).toMatchObject({ light: null, missing: 1 })
    expect(goalNow(sleep, [{ id: 'sleep', light: 'green' }], noSnore)).toEqual({ id: 'sleep', light: 'green', red: 0, amber: 0, missing: 0 })
    // And its light does not count either, if an old result is still on the phone.
    expect(goalNow(sleep, [{ id: 'sleep', light: 'green' }, { id: 'snore', light: 'red' }], noSnore)).toMatchObject({ light: 'green', red: 0 })
  })

  it('has every number the app tracks in exactly one group', () => {
    const members = rules.goals.flatMap((g) => g.members as readonly string[])
    expect([...members].sort()).toEqual(['bp', 'diabetes', 'sleep', 'snore', 'waist', 'weight'])
    expect(new Set(members).size).toBe(members.length)
  })
})

describe('the starting checks', () => {
  const today = '2026-12-10'

  it('suggests them one at a time, in order, with the no-gear ones first', () => {
    expect(startingNow(rules.starting, { done: [], today })).toMatchObject({ next: 'sleep', complete: false, done: [] })
    expect(startingNow(rules.starting, { done: ['sleep'], today }).next).toBe('snore')
    expect(startingNow(rules.starting, { done: ['sleep', 'snore'], today }).next).toBe('diabetes')
    expect(startingNow(rules.starting, { done: ['snore', 'sleep', 'diabetes'], today }).next).toBe('waist')
    expect(rules.starting.order).toHaveLength(5)
  })

  it('is complete once every check has been done once', () => {
    const all = startingNow(rules.starting, { done: ['sleep', 'snore', 'diabetes', 'waist', 'bp'], today })
    expect(all).toMatchObject({ next: null, complete: true })
    expect(all.done).toHaveLength(5)
  })

  it('skips a check that was put off, until the day it may come back', () => {
    const putOff = { done: ['sleep', 'snore'] as const, hiddenUntil: { diabetes: '2026-12-24' } }
    expect(startingNow(rules.starting, { ...putOff, today }).next).toBe('waist')
    expect(startingNow(rules.starting, { ...putOff, today: '2026-12-24' }).next).toBe('diabetes')
    // Everything left has been put off: no card, but the checks are not "complete".
    expect(startingNow(rules.starting, { done: ['sleep', 'snore', 'diabetes'], hiddenUntil: { waist: '2026-12-24', bp: '2026-12-24' }, today })).toMatchObject({ next: null, complete: false })
  })

  it('says which checks are put off right now, and stops saying so when they come back or are done', () => {
    const hiddenUntil = { waist: '2026-12-24', bp: '2026-12-11', sleep: '2026-12-01' }
    const now = startingNow(rules.starting, { done: ['snore'], hiddenUntil, today })
    // Sleep was put off until a day that has passed, so it is on offer again.
    expect(now).toMatchObject({ next: 'sleep', putOff: ['waist', 'bp'], complete: false })
    expect(startingNow(rules.starting, { done: ['snore', 'waist'], hiddenUntil, today }).putOff).toEqual(['bp'])
    expect(startingNow(rules.starting, { done: ['snore'], hiddenUntil, today: '2026-12-24' }).putOff).toEqual([])
  })

  it('reads what was put off from the phone, and only the starting checks', () => {
    const remembered = { [checkNotNowKey('waist')]: '2026-12-24', [checkNotNowKey('snore')]: '2026-12-20', [checkNotNowKey('weight')]: '2026-12-30', 'something-else': '2026-12-30' }
    expect(startingHidden(rules.starting, remembered)).toEqual({ waist: '2026-12-24', snore: '2026-12-20' })
    expect(startingHidden(rules.starting, {})).toEqual({})
    // One name for each check, whoever asks for it. A check put off as a starting check is not asked for again as a monthly or yearly one.
    for (const id of rules.starting.order) expect(checkNotNowKey(id)).toBe(`check:${id}`)
  })

  it('works out what has been done from what is saved, ignoring anything deleted', () => {
    const entry = (measure: 'sleep' | 'waist' | 'bp' | 'weight', deleted = false) => ({ measure, deleted })
    expect(startingDone({ entries: [], risks: [], snoreChecks: [] })).toEqual([])
    expect(startingDone({ entries: [entry('waist'), entry('sleep'), entry('sleep')], risks: [{ deleted: false }], snoreChecks: [] })).toEqual(['sleep', 'diabetes', 'waist'])
    expect(startingDone({ entries: [entry('bp', true), entry('weight')], risks: [{ deleted: true }], snoreChecks: [{ deleted: true }] })).toEqual([])
    expect(startingDone({ entries: [entry('bp')], risks: [], snoreChecks: [{ deleted: true }, { deleted: false }] })).toEqual(['snore', 'bp'])
    // Weight is not a starting check: logging it changes nothing here.
    expect(startingDone({ entries: [entry('weight')], risks: [], snoreChecks: [] })).toEqual([])
  })

  it('leaves out a check that is switched off', () => {
    const noSnore = startingNow(rules.starting, { done: ['sleep'], available: (id) => id !== 'snore', today })
    expect(noSnore.order).toEqual(['sleep', 'diabetes', 'waist', 'bp'])
    expect(noSnore.next).toBe('diabetes')
  })
})

describe('the first program', () => {
  it('suggests the night program to a driver who works nights, whatever their sleep', () => {
    expect(suggestPlan(rules.plan, { nightRoster: true, sleepLight: 'red' }).programId).toBe('night-shift-reset')
    expect(suggestPlan(rules.plan, { nightRoster: true, sleepLight: null }).programId).toBe('night-shift-reset')
  })

  it('puts sleep first when the sleep light is red', () => {
    expect(suggestPlan(rules.plan, { nightRoster: false, sleepLight: 'red' }).programId).toBe('sleep-first')
  })

  it('suggests the gentle start to everyone else', () => {
    for (const sleepLight of ['amber', 'green', null] as const) expect(suggestPlan(rules.plan, { nightRoster: false, sleepLight }).programId).toBe(content.programs.defaultProgramId)
  })

  it('only ever suggests a real program, and says why', () => {
    const ids = content.programs.items.map((p) => p.id as string)
    for (const rule of rules.plan.suggest) {
      expect(ids).toContain(rule.programId)
      expect(rule.reason.length).toBeGreaterThan(10)
    }
    expect(rules.plan.suggest.at(-1)!.when).toBe('always')
    for (const goal of rules.goals) for (const id of goal.programs) expect(ids).toContain(id)
  })
})

describe('the one-tap sleep question', () => {
  it('offers whole hours inside what Body check accepts', () => {
    const { min, max } = content.sleep.input
    for (const hours of rules.sleepTap.hours) {
      expect(Number.isInteger(hours)).toBe(true)
      expect(hours).toBeGreaterThanOrEqual(min)
      expect(hours).toBeLessThanOrEqual(max)
      expect(isSleepTap(rules.sleepTap, hours)).toBe(true)
    }
    expect(isSleepTap(rules.sleepTap, 6.5)).toBe(false)
    expect([...rules.sleepTap.hours]).toEqual([...rules.sleepTap.hours].sort((a, b) => a - b))
  })

  it('has buttons on both sides of every cut-off the sleep light uses', () => {
    // So one tap can land a driver in any band of the sleep light.
    const cutOffs = content.sleep.averageBands.flatMap((b) => [b.range.from, b.range.below]).filter((n): n is number => n !== undefined)
    for (const cut of cutOffs) {
      expect(rules.sleepTap.hours.some((h) => h < cut)).toBe(true)
      expect(rules.sleepTap.hours.some((h) => h >= cut)).toBe(true)
    }
  })
})
