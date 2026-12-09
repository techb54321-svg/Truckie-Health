import { content } from '../../health-content/index.ts'
import type { Consent } from '../data/types.ts'
import { currentConsents, kindsToSwitchOffWith } from './consent.ts'
import { searchFood } from './food.ts'
import { checklistProgress, medicalCountdown } from './medical.ts'
import { awardsForAction, type Award, type PointsAction } from './points.ts'
import { trophiesNow, trophyStats } from './trophies.ts'

describe('driver medical countdown', () => {
  const m = content.medical
  it('counts down and changes colour as the date gets close', () => {
    expect(medicalCountdown(m, null, '2026-03-01')).toMatchObject({ state: 'notSet', light: null })
    expect(medicalCountdown(m, '2026-09-01', '2026-03-01')).toMatchObject({ state: 'green', daysLeft: 184 })
    expect(medicalCountdown(m, '2026-04-15', '2026-03-01')).toMatchObject({ state: 'amber', daysLeft: 45, light: 'amber' })
    expect(medicalCountdown(m, '2026-03-10', '2026-03-01')).toMatchObject({ state: 'red', daysLeft: 9, light: 'red' })
    expect(medicalCountdown(m, '2026-03-01', '2026-03-01')).toMatchObject({ state: 'red', daysLeft: 0 })
    expect(medicalCountdown(m, '2026-02-20', '2026-03-01')).toMatchObject({ state: 'overdue', daysLeft: -9, light: 'red' })
  })

  it('tracks the get-ready checklist', () => {
    expect(checklistProgress(m, ['book', 'glasses', 'not-a-real-item'])).toEqual({ done: 2, total: m.checklist.length, complete: false })
    expect(checklistProgress(m, m.checklist.map((i) => i.id)).complete).toBe(true)
  })
})

describe('consent', () => {
  const row = (kind: Consent['kind'], granted: boolean, createdAt: string, id = createdAt): Consent => ({ id, kind, granted, wordingVersion: 'v', createdAt })

  it('starts with everything off', () => {
    const state = currentConsents([])
    expect(Object.values(state).every((v) => v === false)).toBe(true)
  })

  it('uses the newest answer for each kind', () => {
    const state = currentConsents([
      row('core', true, '2026-01-01T00:00:00Z'),
      row('ai_basic', true, '2026-01-02T00:00:00Z'),
      row('ai_basic', false, '2026-01-03T00:00:00Z'),
      row('ai_body', true, '2026-01-02T00:00:00Z'),
    ])
    expect(state).toMatchObject({ core: true, ai_basic: false, ai_body: true, coach_body: false })
  })

  it('switches off the extras when the main switch goes off', () => {
    expect(kindsToSwitchOffWith('ai_basic').sort()).toEqual(['ai_activity', 'ai_body'])
    expect(kindsToSwitchOffWith('core')).toEqual(expect.arrayContaining(['ai_basic', 'ai_activity', 'ai_body', 'coach_activity', 'coach_body', 'fleet_link']))
    expect(kindsToSwitchOffWith('ai_body')).toEqual([])
  })
})

describe('food guide search', () => {
  const g = content.foodGuide
  it('shows everything with no search, best picks first', () => {
    const all = searchFood(g, {})
    expect(all).toHaveLength(g.venues.length)
    for (const match of all) expect(match.items[0]!.light).not.toBe('red')
  })

  it('finds a venue by name and a food by word, ignoring case and apostrophes', () => {
    expect(searchFood(g, { query: 'mcdonalds' }).map((m) => m.venue.id)).toEqual(['mcdonalds'])
    expect(searchFood(g, { query: 'KFC' })[0]!.items.length).toBe(g.venues.find((v) => v.id === 'kfc')!.items.length)
    const salad = searchFood(g, { query: 'salad' })
    expect(salad.length).toBeGreaterThan(3)
    for (const match of salad) for (const item of match.items) expect(`${item.name} ${item.tip}`.toLowerCase()).toContain('salad')
  })

  it('filters by place type and by light', () => {
    for (const match of searchFood(g, { type: 'servo' })) expect(match.venue.type).toBe('servo')
    for (const match of searchFood(g, { light: 'green' })) for (const item of match.items) expect(item.light).toBe('green')
    expect(searchFood(g, { query: 'zzzz' })).toEqual([])
  })
})

describe('trophies', () => {
  function play(actions: PointsAction[], today: string): Award[] {
    const ledger: Award[] = []
    for (const a of actions) ledger.push(...awardsForAction(a, ledger, today))
    return ledger
  }

  it('awards trophies for taking part', () => {
    const today = '2026-03-12'
    const ledger = play(
      [
        { type: 'checkin', localDate: '2026-03-10', area: 'eat' },
        { type: 'checkin', localDate: '2026-03-11', area: 'eat' },
        { type: 'checkin', localDate: today, area: 'eat' },
        { type: 'body', localDate: today, measure: 'bp' },
        { type: 'body', localDate: today, measure: 'waist' },
        { type: 'ausdrisk', localDate: today },
      ],
      today,
    )
    const stats = trophyStats(ledger, { medicalReady: true })
    expect(stats).toMatchObject({ checkins: 3, longestStreak: 3, measuresLogged: 2, diabetesChecks: 1, medicalReady: 1 })
    const earned = trophiesNow(stats).filter((t) => t.earned).map((t) => t.id)
    expect(earned).toEqual(['first-checkin', 'streak-3', 'diabetes-check', 'medical-ready'])
    expect(trophiesNow(stats).find((t) => t.id === 'know-your-numbers')).toMatchObject({ earned: false, value: 2, goal: 4 })
  })
})
