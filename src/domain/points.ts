/**
 * Points, streaks and levels.
 *
 * The same rules run in two places:
 *   - here, on the phone, so points show straight away (even with no signal)
 *   - in the database (supabase/migrations), which has the final say
 * A test compares the two so they can never drift apart.
 *
 * Rule that must never change: points are for TAKING PART, never for results.
 * Nothing in this file can see a weight, a waist size, a blood pressure, a score or an answer.
 */
import type { AreaId } from '../../app.settings.ts'
import { addDays, daysBetween, isoWeek, yearOf, type LocalDate } from './dates.ts'
import rules from './points-rules.json' with { type: 'json' }

export const pointsRules = rules

export const AREA_IDS = ['eat', 'move', 'sleep', 'mind', 'checkups'] as const satisfies readonly AreaId[]
export const BODY_MEASURES = ['bp', 'waist', 'weight', 'sleep'] as const
export type BodyMeasure = (typeof BODY_MEASURES)[number]

export const AWARD_KINDS = ['checkin', 'checkin_all', 'task', 'routine', 'habit', 'body', 'ausdrisk', 'snore_check', 'streak'] as const
export type AwardKind = (typeof AWARD_KINDS)[number]

/** One line in the points ledger. A key can only ever be awarded once. */
export interface Award {
  key: string
  kind: AwardKind
  points: number
  localDate: LocalDate
}

export const awardKey = {
  checkin: (date: LocalDate, area: AreaId) => `checkin:${date}:${area}`,
  checkinAll: (date: LocalDate) => `checkin_all:${date}`,
  task: (date: LocalDate, slot: number) => `task:${date}:${slot}`,
  routine: (date: LocalDate, n: number) => `routine:${date}:${n}`,
  habit: (date: LocalDate, habitKey: string) => `habit:${date}:${habitKey}`,
  body: (date: LocalDate, measure: BodyMeasure) => `body:${isoWeek(date)}:${measure}`,
  ausdrisk: (date: LocalDate) => `ausdrisk:${yearOf(date)}`,
  snoreCheck: (date: LocalDate) => `snore_check:${yearOf(date)}`,
  streak: (runStart: LocalDate, milestoneDays: number) => `streak:${runStart}:${milestoneDays}`,
}

/** Something the driver did that may earn points. Note: no health values in here. */
export type PointsAction =
  | { type: 'checkin'; localDate: LocalDate; area: AreaId }
  | { type: 'task'; localDate: LocalDate; slot: number }
  | { type: 'routine'; localDate: LocalDate }
  | { type: 'habit'; localDate: LocalDate; habitKey: string }
  | { type: 'body'; localDate: LocalDate; measure: BodyMeasure }
  | { type: 'ausdrisk'; localDate: LocalDate }
  | { type: 'snoreCheck'; localDate: LocalDate }

/** Points are only given for days close to today (stops back-filling old days for points). */
export function insideAwardWindow(localDate: LocalDate, today: LocalDate): boolean {
  const age = daysBetween(localDate, today)
  return age <= rules.window.maxDaysOld && age >= -rules.window.maxDaysAhead
}

/**
 * Works out the new ledger lines for one action.
 * `ledger` is everything awarded so far. Returns only lines that are not there yet.
 */
export function awardsForAction(action: PointsAction, ledger: readonly Award[], today: LocalDate): Award[] {
  if (!insideAwardWindow(action.localDate, today)) return []
  const have = new Set(ledger.map((a) => a.key))
  const out: Award[] = []
  const give = (key: string, kind: AwardKind, points: number, localDate: LocalDate) => {
    if (have.has(key)) return false
    have.add(key)
    out.push({ key, kind, points, localDate })
    return true
  }
  const date = action.localDate
  const countFor = (prefix: string) => [...have].filter((k) => k.startsWith(prefix)).length

  switch (action.type) {
    case 'checkin': {
      const firstOfDay = countFor(`checkin:${date}:`) === 0
      const isNew = give(awardKey.checkin(date, action.area), 'checkin', rules.awards.checkin, date)
      if (!isNew) break
      if (AREA_IDS.every((area) => have.has(awardKey.checkin(date, area)))) {
        give(awardKey.checkinAll(date), 'checkin_all', rules.awards.checkinAll, date)
      }
      if (firstOfDay) {
        // A new "showed up" day: see if a streak milestone has been reached.
        const all = [...ledger, ...out]
        for (const a of streakAwards(activeDatesFromLedger(all))) give(a.key, a.kind, a.points, a.localDate)
      }
      break
    }
    case 'task': {
      if (!Number.isInteger(action.slot) || action.slot < 1 || action.slot > rules.caps.taskSlots) break
      give(awardKey.task(date, action.slot), 'task', rules.awards.task, date)
      break
    }
    case 'routine': {
      const n = countFor(`routine:${date}:`) + 1
      if (n <= rules.caps.routinesPerDay) give(awardKey.routine(date, n), 'routine', rules.awards.routine, date)
      break
    }
    case 'habit': {
      if (countFor(`habit:${date}:`) < rules.caps.habitsPerDay) {
        give(awardKey.habit(date, action.habitKey), 'habit', rules.awards.habit, date)
      }
      break
    }
    case 'body': {
      give(awardKey.body(date, action.measure), 'body', rules.awards.body, date)
      break
    }
    case 'ausdrisk': {
      give(awardKey.ausdrisk(date), 'ausdrisk', rules.awards.ausdrisk, date)
      break
    }
    case 'snoreCheck': {
      give(awardKey.snoreCheck(date), 'snore_check', rules.awards.snoreCheck, date)
      break
    }
  }
  return out
}

/** A day counts towards the streak when the driver did at least one daily check-in. */
export function activeDatesFromLedger(ledger: readonly Award[]): LocalDate[] {
  const set = new Set<LocalDate>()
  for (const a of ledger) if (a.kind === 'checkin') set.add(a.localDate)
  return [...set].sort()
}

export interface StreakRun {
  start: LocalDate
  lastActive: LocalDate
  /** Number of days the driver showed up (forgiven days are not counted). */
  length: number
  /** Missed days that were forgiven inside this run. */
  forgiven: LocalDate[]
  /** The day each milestone was reached, e.g. { 3: "2026-03-04" }. */
  reached: Record<number, LocalDate>
}

/**
 * Splits the days the driver showed up into runs.
 * One missed day is forgiven, as long as the last forgiven day was at least 7 days earlier.
 * Two missed days in a row always end the run.
 */
export function streakRuns(activeDates: readonly LocalDate[]): StreakRun[] {
  const dates = [...new Set(activeDates)].sort()
  const milestones = new Set(rules.streak.milestones.map((m) => m.days))
  const runs: StreakRun[] = []
  let cur: StreakRun | null = null
  for (const date of dates) {
    if (cur) {
      const missedDays = daysBetween(cur.lastActive, date) - 1
      let carriesOn = missedDays === 0
      if (missedDays === rules.streak.forgivenGapDays) {
        const missed = addDays(cur.lastActive, 1)
        const lastForgiven = cur.forgiven[cur.forgiven.length - 1]
        if (!lastForgiven || daysBetween(lastForgiven, missed) >= rules.streak.forgiveOncePerDays) {
          cur.forgiven.push(missed)
          carriesOn = true
        }
      }
      if (!carriesOn) cur = null
    }
    if (!cur) {
      cur = { start: date, lastActive: date, length: 0, forgiven: [], reached: {} }
      runs.push(cur)
    }
    cur.lastActive = date
    cur.length += 1
    if (milestones.has(cur.length)) cur.reached[cur.length] = date
  }
  return runs
}

/** Every streak bonus earned by these days (the caller drops the ones already in the ledger). */
export function streakAwards(activeDates: readonly LocalDate[]): Award[] {
  const out: Award[] = []
  for (const run of streakRuns(activeDates)) {
    for (const m of rules.streak.milestones) {
      const reachedOn = run.reached[m.days]
      if (reachedOn) out.push({ key: awardKey.streak(run.start, m.days), kind: 'streak', points: m.points, localDate: reachedOn })
    }
  }
  return out
}

export interface StreakNow {
  /** Days in the current streak (0 when there is none). */
  length: number
  /** True when the driver has already checked in today. */
  doneToday: boolean
  /** True when yesterday was missed and is being forgiven (check in today to keep the streak). */
  usingRestDay: boolean
  /** True when a missed day could still be forgiven this week. */
  restDayAvailable: boolean
  longest: number
  nextMilestone: { days: number; points: number } | null
}

export function streakNow(activeDates: readonly LocalDate[], today: LocalDate): StreakNow {
  const runs = streakRuns(activeDates.filter((d) => d <= today))
  const longest = runs.reduce((max, r) => Math.max(max, r.length), 0)
  const last = runs[runs.length - 1]
  const none: StreakNow = {
    length: 0,
    doneToday: false,
    usingRestDay: false,
    restDayAvailable: true,
    longest,
    nextMilestone: rules.streak.milestones[0] ?? null,
  }
  if (!last) return none
  const sinceLast = daysBetween(last.lastActive, today)
  const lastForgiven = last.forgiven[last.forgiven.length - 1]
  const canForgive = (missed: LocalDate) => !lastForgiven || daysBetween(lastForgiven, missed) >= rules.streak.forgiveOncePerDays
  const usingRestDay = sinceLast === 2 && canForgive(addDays(last.lastActive, 1))
  const alive = sinceLast <= 1 || usingRestDay
  if (!alive) return none
  return {
    length: last.length,
    doneToday: sinceLast === 0,
    usingRestDay,
    restDayAvailable: !usingRestDay && canForgive(addDays(today, sinceLast === 0 ? 1 : 0)),
    longest,
    nextMilestone: rules.streak.milestones.find((m) => m.days > last.length) ?? null,
  }
}

export function totalPoints(ledger: readonly Pick<Award, 'points'>[]): number {
  return ledger.reduce((sum, a) => sum + a.points, 0)
}

export type LevelId = (typeof rules.levels)[number]['id']

export interface LevelNow {
  id: string
  index: number
  from: number
  next: { id: string; from: number } | null
  /** 0–1: how far through this level. */
  progress: number
  pointsToNext: number
}

export function levelFor(points: number): LevelNow {
  const levels = rules.levels
  let index = 0
  for (let i = 0; i < levels.length; i++) if (points >= levels[i]!.from) index = i
  const level = levels[index]!
  const next = levels[index + 1] ?? null
  const span = next ? next.from - level.from : 1
  return {
    id: level.id,
    index,
    from: level.from,
    next,
    progress: next ? Math.min(1, (points - level.from) / span) : 1,
    pointsToNext: next ? Math.max(0, next.from - points) : 0,
  }
}
