/** Habit helpers. */
import type { HabitLog } from '../data/types.ts'
import { addDays, type LocalDate } from './dates.ts'

/**
 * Days in a row a habit has been ticked, counting back from today.
 * If today is not ticked yet, the run up to yesterday still shows, so the driver sees what they are keeping alive.
 */
export function habitStreak(logs: readonly HabitLog[], habitKey: string, today: LocalDate): number {
  const done = new Set(logs.filter((l) => l.habitKey === habitKey && l.done).map((l) => l.localDate))
  let day = done.has(today) ? today : addDays(today, -1)
  let count = 0
  while (done.has(day)) {
    count += 1
    day = addDays(day, -1)
  }
  return count
}
