import { content } from '../../health-content/index.ts'
import { ACTIONS, LIGHTS } from '../../health-content/schema.ts'
import { SNORE_OUTCOMES, type SnoreCheckResult } from '../data/types.ts'
import { isGpAction } from './follow-up.ts'
import { checkDue, latestSnoreCheck, outcomeInfo, snoreOutcome, type SnoreAnswers } from './snore-check.ts'

const c = content.snoreCheck
const all = (answer: boolean): SnoreAnswers => Object.fromEntries(c.questions.map((q) => [q.id, answer]))

describe('the snore check', () => {
  it('gives no result until every question has an answer', () => {
    expect(snoreOutcome(c, {})).toBeNull()
    const { [c.questions[0].id]: _first, ...rest } = all(false)
    expect(snoreOutcome(c, rest)).toBeNull()
  })

  it('says "no signs" only when every answer is no', () => {
    expect(snoreOutcome(c, all(false))).toBe('none')
  })

  it('any one sign is enough to suggest a GP visit', () => {
    for (const q of c.questions.filter((x) => x.flag === 'signs')) {
      expect(snoreOutcome(c, { ...all(false), [q.id]: true }), q.id).toBe('signs')
    }
  })

  it('sleepiness at the wheel beats everything else', () => {
    const wheel = c.questions.filter((q) => q.flag === 'drowsy')
    expect(wheel.length).toBeGreaterThan(0)
    for (const q of wheel) {
      expect(snoreOutcome(c, { ...all(false), [q.id]: true }), q.id).toBe('drowsy')
      expect(snoreOutcome(c, all(true)), q.id).toBe('drowsy')
    }
  })

  it('has one result for each outcome the app can save, with real lights and actions', () => {
    expect(c.outcomes.map((o) => o.id).sort()).toEqual([...SNORE_OUTCOMES].sort())
    expect(new Set(c.questions.map((q) => q.id)).size).toBe(c.questions.length)
    for (const o of c.outcomes) {
      expect(ACTIONS as readonly string[]).toContain(o.action)
      if (o.light !== null) expect(LIGHTS as readonly string[]).toContain(o.light)
      expect(outcomeInfo(c, o.id)).toBe(o)
    }
  })

  it('never diagnoses, and never gives a green light', () => {
    const text = JSON.stringify({ ...c, meta: undefined }).toLowerCase()
    expect(text).not.toMatch(/you (have|probably have|likely have|might have|may have) (obstructive )?sleep apnoea/)
    expect(text).not.toMatch(/you do not have|you don't have|all clear|all-clear/)
    for (const o of c.outcomes) expect(o.light, o.id).not.toBe('green')
    // "No signs" is honest that questions miss a lot, and shows no light at all.
    const none = outcomeInfo(c, 'none')
    expect(none.light).toBeNull()
    expect(none.action).toBe('none')
    expect(none.advice).toMatch(/miss/)
    expect(none.advice).toMatch(/\bGP\b/)
    expect(c.notDiagnosis).toMatch(/not a diagnosis/i)
    expect(c.notes.join(' ')).toMatch(/not a test/i)
  })

  it('sends anyone with signs to a GP, and anyone sleepy at the wheel sooner, with the "stop and rest" card', () => {
    const signs = outcomeInfo(c, 'signs')
    const drowsy = outcomeInfo(c, 'drowsy')
    expect(isGpAction(signs.action)).toBe(true)
    expect(signs.advice).toMatch(/\bGP\b/)
    expect(drowsy.action).toBe('gp-soon')
    expect(drowsy.light).toBe('red')
    expect(drowsy.advice).toMatch(/\bGP\b/)
    expect(drowsy.advice).toMatch(/stop and rest/)
    const cards = content.safety.cards.map((card) => card.id as string)
    for (const o of c.outcomes) if (o.alsoCard) expect(cards, o.id).toContain(o.alsoCard)
    expect(drowsy.alsoCard).toBe('sleepy')
  })

  it('gives no medicine advice', () => {
    const text = JSON.stringify({ ...c, meta: undefined }).toLowerCase()
    expect(text).not.toMatch(/tablet|dose|medication|medicine|sleeping pill|mg\b/)
  })

  it('is honest about licences: no promise, and it says who the driver has to tell', () => {
    const points = c.next.points.map((p) => p.text).join(' ')
    expect(points).toMatch(/conditional licence/)
    expect(points).toMatch(/licensing authority/)
    expect(points.toLowerCase()).not.toMatch(/will not lose|won't lose|guarantee|no risk to your licence/)
  })
})

describe('picking the newest result and knowing when a check is due again', () => {
  const result = (id: string, localDate: string, more: Partial<SnoreCheckResult> = {}): SnoreCheckResult => ({ id, localDate, outcome: 'none', contentVersion: c.version, deleted: false, updatedAt: `${localDate}T08:00:00.000Z`, ...more })

  it('uses the newest result that has not been deleted', () => {
    expect(latestSnoreCheck([])).toBeNull()
    const rows = [result('a', '2026-01-05'), result('b', '2026-03-01', { outcome: 'signs' }), result('c', '2026-04-01', { deleted: true })]
    expect(latestSnoreCheck(rows)?.id).toBe('b')
    // Two on the same day: the one saved last.
    expect(latestSnoreCheck([result('a', '2026-03-01', { updatedAt: '2026-03-01T09:00:00.000Z' }), result('b', '2026-03-01')])?.id).toBe('a')
  })

  it('is due when never done, and again after the set number of months', () => {
    expect(checkDue(null, 12, '2026-06-10')).toBe(true)
    expect(checkDue('2026-06-09', 12, '2026-06-10')).toBe(false)
    expect(checkDue('2025-06-12', 12, '2026-06-10')).toBe(false)
    expect(checkDue('2025-06-10', 12, '2026-06-10')).toBe(true)
    expect(checkDue('2024-01-01', 12, '2026-06-10')).toBe(true)
  })
})
