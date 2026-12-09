/**
 * Trophies. Worked out on the phone from the points ledger, so they need no extra storage.
 * Like points, every trophy is for taking part. None depends on a health result.
 */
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
  longestStreak: number
  medicalReady: number
  points: number
}

export function trophyStats(ledger: readonly Award[], extras: { medicalReady: boolean }): TrophyStats {
  const count = (kind: Award['kind']) => ledger.filter((a) => a.kind === kind).length
  const measures = new Set(ledger.filter((a) => a.kind === 'body').map((a) => a.key.split(':')[2]))
  return {
    checkins: count('checkin'),
    allFiveDays: count('checkin_all'),
    tasks: count('task'),
    routines: count('routine'),
    habitTicks: count('habit'),
    bodyLogs: count('body'),
    measuresLogged: measures.size,
    diabetesChecks: count('ausdrisk'),
    longestStreak: streakRuns(activeDatesFromLedger(ledger)).reduce((max, r) => Math.max(max, r.length), 0),
    medicalReady: extras.medicalReady ? 1 : 0,
    points: totalPoints(ledger),
  }
}

export interface TrophyDef {
  id: string
  stat: keyof TrophyStats
  goal: number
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
  { id: 'medical-ready', stat: 'medicalReady', goal: 1 },
]

export interface TrophyNow extends TrophyDef {
  earned: boolean
  value: number
}

export function trophiesNow(stats: TrophyStats): TrophyNow[] {
  return TROPHIES.map((t) => ({ ...t, value: Math.min(stats[t.stat], t.goal), earned: stats[t.stat] >= t.goal }))
}
