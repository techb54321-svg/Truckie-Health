/**
 * Trophies. Worked out on the phone from the points ledger, so they need no extra storage.
 * Like points, every trophy is for taking part. None depends on a health result.
 */
import { bestWeekDays, showedUpDates, weeksActive } from './long-haul.ts'
import { activeDatesFromLedger, streakRuns, totalPoints, type Award } from './points.ts'

export interface TrophyStats {
  checkins: number
  allFiveDays: number
  tasks: number
  routines: number
  habitTicks: number
  bodyLogs: number
  measuresLogged: number
  diabetesChecks: number
  snoreChecks: number
  longestStreak: number
  /** The most days shown up in any one week. */
  bestWeekDays: number
  /** How many different weeks the driver has shown up in. Unlike a streak, it never resets. */
  weeksActive: number
  medicalReady: number
  points: number
}

export function trophyStats(ledger: readonly Award[], extras: { medicalReady: boolean }): TrophyStats {
  const count = (kind: Award['kind']) => ledger.filter((a) => a.kind === kind).length
  const measures = new Set(ledger.filter((a) => a.kind === 'body').map((a) => a.key.split(':')[2]))
  const dates = showedUpDates(ledger)
  return {
    checkins: count('checkin'),
    allFiveDays: count('checkin_all'),
    tasks: count('task'),
    routines: count('routine'),
    habitTicks: count('habit'),
    bodyLogs: count('body'),
    measuresLogged: measures.size,
    diabetesChecks: count('ausdrisk'),
    snoreChecks: count('snore_check'),
    longestStreak: streakRuns(activeDatesFromLedger(ledger)).reduce((max, r) => Math.max(max, r.length), 0),
    bestWeekDays: bestWeekDays(dates),
    weeksActive: weeksActive(dates),
    medicalReady: extras.medicalReady ? 1 : 0,
    points: totalPoints(ledger),
  }
}

export interface TrophyDef {
  id: string
  stat: keyof TrophyStats
  goal: number
  /** The switch in app.settings.ts this trophy belongs to. It is left out when that switch is off. */
  feature?: 'snoreCheck' | 'longHaul'
}

/** Names and descriptions live in src/locales (trophies.<id>.name / .how). */
export const TROPHIES: readonly TrophyDef[] = [
  { id: 'first-checkin', stat: 'checkins', goal: 1 },
  { id: 'all-five', stat: 'allFiveDays', goal: 1 },
  { id: 'streak-3', stat: 'longestStreak', goal: 3 },
  { id: 'streak-7', stat: 'longestStreak', goal: 7 },
  { id: 'streak-30', stat: 'longestStreak', goal: 30 },
  { id: 'tasks-10', stat: 'tasks', goal: 10 },
  { id: 'tasks-50', stat: 'tasks', goal: 50 },
  { id: 'routines-5', stat: 'routines', goal: 5 },
  { id: 'habits-25', stat: 'habitTicks', goal: 25 },
  { id: 'all-five-10', stat: 'allFiveDays', goal: 10 },
  { id: 'know-your-numbers', stat: 'measuresLogged', goal: 4 },
  { id: 'diabetes-check', stat: 'diabetesChecks', goal: 1 },
  { id: 'snore-check', stat: 'snoreChecks', goal: 1, feature: 'snoreCheck' },
  { id: 'medical-ready', stat: 'medicalReady', goal: 1 },
  // For the long haul: these count weeks, not days in a row, so a break never wipes them out.
  { id: 'week-5', stat: 'bestWeekDays', goal: 5, feature: 'longHaul' },
  { id: 'weeks-4', stat: 'weeksActive', goal: 4, feature: 'longHaul' },
  { id: 'weeks-12', stat: 'weeksActive', goal: 12, feature: 'longHaul' },
  { id: 'weeks-26', stat: 'weeksActive', goal: 26, feature: 'longHaul' },
  { id: 'weeks-52', stat: 'weeksActive', goal: 52, feature: 'longHaul' },
]

export interface TrophyNow extends TrophyDef {
  earned: boolean
  value: number
}

export function trophiesNow(stats: TrophyStats): TrophyNow[] {
  return TROPHIES.map((t) => ({ ...t, value: Math.min(stats[t.stat], t.goal), earned: stats[t.stat] >= t.goal }))
}
