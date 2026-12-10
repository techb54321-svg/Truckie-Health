/**
 * Built for the long haul.
 *
 * Programs for drivers tend to work for a few months and then fade. So the app has a few
 * small things that keep going after the first burst: a first-week goal, a no-guilt
 * "welcome back", a monthly service for the body check numbers, and yearly checks.
 * The Today screen asks for one check at a time (see oneMore in today-plan.ts).
 *
 * The numbers live in health-content/long-haul.ts. This file only applies them.
 * Like points, everything here is about taking part. Nothing looks at a health result.
 */
import type { BodyEntry } from '../data/types.ts'
import { daysBetween, isoWeek, type LocalDate } from './dates.ts'
import { BODY_MEASURES, type Award, type BodyMeasure } from './points.ts'

/** The part of health-content/long-haul.ts this file needs. */
export interface LongHaulRules {
  firstWeek: { days: number; goalDays: number }
  welcomeBack: { afterDaysAway: number }
  service: { everyDays: number; measures: readonly string[] }
}

/** Every day the driver did anything that earned points, oldest first. */
export function showedUpDates(ledger: readonly Pick<Award, 'localDate'>[]): LocalDate[] {
  return [...new Set(ledger.map((a) => a.localDate))].sort()
}

/** How many different weeks the driver has shown up in. It never resets, unlike a streak. */
export function weeksActive(dates: readonly LocalDate[]): number {
  return new Set(dates.map(isoWeek)).size
}

/** The most days the driver has shown up in any one week (Monday to Sunday). */
export function bestWeekDays(dates: readonly LocalDate[]): number {
  const perWeek = new Map<string, Set<LocalDate>>()
  for (const d of dates) {
    const week = isoWeek(d)
    const days = perWeek.get(week) ?? new Set<LocalDate>()
    days.add(d)
    perWeek.set(week, days)
  }
  let best = 0
  for (const days of perWeek.values()) best = Math.max(best, days.size)
  return best
}

export interface FirstWeek {
  /** Day 1 is the first day the driver did anything (today, if they have not started). */
  day: number
  days: number
  daysDone: number
  goal: number
  /** Still inside the first week. */
  running: boolean
  reached: boolean
}

export function firstWeek(rules: LongHaulRules, dates: readonly LocalDate[], today: LocalDate): FirstWeek {
  const { days, goalDays: goal } = rules.firstWeek
  const sorted = [...dates].sort()
  const startedOn = sorted[0] ?? today
  const day = daysBetween(startedOn, today) + 1
  const daysDone = new Set(sorted.filter((d) => daysBetween(startedOn, d) < days && d <= today)).size
  return { day, days, daysDone, goal, running: day >= 1 && day <= days, reached: daysDone >= goal }
}

/**
 * "Welcome back": the driver has been away a few days and has not done anything yet today.
 * It goes away by itself as soon as they do one thing. null when it does not apply.
 */
export function welcomeBack(rules: LongHaulRules, dates: readonly LocalDate[], today: LocalDate): { daysAway: number } | null {
  let last: LocalDate | null = null
  for (const d of dates) {
    if (d === today) return null
    if (d < today && (!last || d > last)) last = d
  }
  if (!last) return null
  const daysAway = daysBetween(last, today)
  return daysAway >= rules.welcomeBack.afterDaysAway ? { daysAway } : null
}

/** Which body check numbers are due for their regular "service": never logged, or not for a while. */
export function serviceDue(rules: LongHaulRules, entries: readonly BodyEntry[], today: LocalDate): BodyMeasure[] {
  const wanted = BODY_MEASURES.filter((m) => rules.service.measures.includes(m))
  return wanted.filter((measure) => {
    let last: LocalDate | null = null
    for (const e of entries) if (e.measure === measure && !e.deleted && (!last || e.localDate > last)) last = e.localDate
    return !last || daysBetween(last, today) >= rules.service.everyDays
  })
}
