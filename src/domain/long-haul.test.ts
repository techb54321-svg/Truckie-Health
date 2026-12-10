import { content } from '../../health-content/index.ts'
import type { BodyEntry } from '../data/types.ts'
import { addDays, type LocalDate } from './dates.ts'
import type { FollowUpCard } from './follow-up.ts'
import { firstWeek, nextUp, serviceDue, showedUpDates, weeksActive, welcomeBack, type LongHaulRules, type NextUpInput } from './long-haul.ts'
import { BODY_MEASURES, type BodyMeasure } from './points.ts'

const TODAY = '2026-06-10' as LocalDate
const rules: LongHaulRules = content.longHaul
const { firstWeek: fw, welcomeBack: wb, service } = content.longHaul
const daysAgo = (...ns: number[]) => ns.map((n) => addDays(TODAY, -n))

describe('showing up', () => {
  it('counts each day once, whatever was done', () => {
    expect(showedUpDates([{ localDate: '2026-06-02' }, { localDate: '2026-06-01' }, { localDate: '2026-06-02' }])).toEqual(['2026-06-01', '2026-06-02'])
    expect(showedUpDates([])).toEqual([])
  })

  it('counts the weeks a driver has shown up in, which never reset', () => {
    expect(weeksActive([])).toBe(0)
    // Monday and Sunday of one week, then one day three weeks later.
    expect(weeksActive(['2026-06-01', '2026-06-07', '2026-06-22'])).toBe(2)
    // A week that straddles New Year is one week.
    expect(weeksActive(['2026-12-31', '2027-01-01'])).toBe(1)
  })
})

describe('the first-week goal', () => {
  it('starts on the first day the driver does anything', () => {
    expect(firstWeek(rules, [], TODAY)).toEqual({ day: 1, days: fw.days, daysDone: 0, goal: fw.goalDays, running: true, reached: false })
    expect(firstWeek(rules, [TODAY], TODAY)).toMatchObject({ day: 1, daysDone: 1, running: true })
  })

  it('counts the days shown up inside the first week only', () => {
    const dates = daysAgo(6, 5, 3, 0)
    expect(firstWeek(rules, dates, TODAY)).toMatchObject({ day: 7, daysDone: 4, running: true, reached: false })
    // The same driver a week later: the count has not moved, and the card has gone.
    expect(firstWeek(rules, [...dates, addDays(TODAY, 3)], addDays(TODAY, 7))).toMatchObject({ day: 14, daysDone: 4, running: false, reached: false })
  })

  it('is reached on the goal number of days', () => {
    expect(fw.goalDays).toBeLessThanOrEqual(fw.days)
    const dates = daysAgo(...Array.from({ length: fw.goalDays }, (_, i) => i))
    expect(firstWeek(rules, dates, TODAY)).toMatchObject({ daysDone: fw.goalDays, reached: true, running: true })
  })
})

describe('welcome back', () => {
  it('shows after a few days away, and never mentions what was missed', () => {
    expect(welcomeBack(rules, [], TODAY)).toBeNull()
    expect(welcomeBack(rules, daysAgo(wb.afterDaysAway - 1), TODAY)).toBeNull()
    expect(welcomeBack(rules, daysAgo(wb.afterDaysAway), TODAY)).toEqual({ daysAway: wb.afterDaysAway })
    expect(welcomeBack(rules, daysAgo(40, 30), TODAY)).toEqual({ daysAway: 30 })
    const words = `${wb.title} ${wb.text}`.toLowerCase()
    expect(words).not.toMatch(/miss|lost|broke|behind|streak|\d/)
  })

  it('goes away as soon as the driver does one thing today', () => {
    expect(welcomeBack(rules, [...daysAgo(10), TODAY], TODAY)).toBeNull()
  })
})

describe('the monthly service', () => {
  let n = 0
  const reading = (measure: BodyMeasure, ago: number, deleted = false): BodyEntry => {
    const localDate = addDays(TODAY, -ago)
    return { id: `r${++n}`, measure, localDate, takenAt: `${localDate}T07:00:00.000Z`, systolic: null, diastolic: null, value: 1, deleted, updatedAt: '' }
  }

  it('covers real body check numbers, and leaves out sleep', () => {
    for (const m of service.measures) expect(BODY_MEASURES as readonly string[]).toContain(m)
    expect(service.measures as readonly string[]).not.toContain('sleep')
  })

  it('is due for anything never logged, or not logged for a while', () => {
    expect(serviceDue(rules, [], TODAY)).toEqual(['bp', 'waist', 'weight'])
    const entries = [reading('bp', service.everyDays - 1), reading('waist', service.everyDays), reading('weight', 2), reading('weight', 90), reading('sleep', 60)]
    expect(serviceDue(rules, entries, TODAY)).toEqual(['waist'])
    // A deleted reading does not count.
    expect(serviceDue(rules, [reading('bp', 1, true), reading('waist', 1), reading('weight', 1)], TODAY)).toEqual(['bp'])
  })
})

describe('the one "next up" card on the Today screen', () => {
  const quiet: NextUpInput = {
    gp: null,
    welcomeBack: null,
    firstWeek: firstWeek(rules, daysAgo(30), TODAY),
    snoreCheckDue: false,
    diabetesCheckDue: false,
    serviceDue: [],
    hiddenUntil: {},
    today: TODAY,
  }

  it('shows nothing when nothing is due', () => {
    expect(nextUp(quiet)).toBeNull()
  })

  it('shows one card at a time, most important first', () => {
    const everything: NextUpInput = {
      ...quiet,
      gp: { kind: 'see-gp', action: 'gp', topics: ['bp'], snoozeDays: 14 },
      welcomeBack: { daysAway: 5 },
      firstWeek: firstWeek(rules, [], TODAY),
      snoreCheckDue: true,
      diabetesCheckDue: true,
      serviceDue: ['bp'],
    }
    const order: string[] = []
    let input = everything
    const drop: Record<string, Partial<NextUpInput>> = {
      gp: { gp: null },
      'welcome-back': { welcomeBack: null },
      'snore-check': { snoreCheckDue: false },
      'first-week': { firstWeek: quiet.firstWeek },
      'diabetes-check': { diabetesCheckDue: false },
      service: { serviceDue: [] },
    }
    for (let i = 0; i < 6; i++) {
      const card = nextUp(input)
      expect(card).not.toBeNull()
      order.push(card!.kind)
      input = { ...input, ...drop[card!.kind] }
    }
    expect(order).toEqual(['gp', 'welcome-back', 'snore-check', 'first-week', 'diabetes-check', 'service'])
    expect(nextUp(input)).toBeNull()
  })

  it('"Not now" hides a card until the day given, and the next one shows instead', () => {
    const input: NextUpInput = { ...quiet, snoreCheckDue: true, serviceDue: ['waist'], hiddenUntil: { 'snore-check': addDays(TODAY, 3) } }
    expect(nextUp(input)).toEqual({ kind: 'service', due: ['waist'] })
    expect(nextUp({ ...input, today: addDays(TODAY, 3) })).toEqual({ kind: 'snore-check' })
    expect(nextUp({ ...input, hiddenUntil: { 'snore-check': addDays(TODAY, 3), service: addDays(TODAY, 1) } })).toBeNull()
  })

  it('never hides a GP reminder from here: that has its own rules', () => {
    const gp: FollowUpCard = { kind: 'see-gp', action: 'urgent', topics: ['bp'], snoozeDays: null }
    expect(nextUp({ ...quiet, gp, hiddenUntil: { gp: addDays(TODAY, 30) } })).toEqual({ kind: 'gp', card: gp })
  })
})
