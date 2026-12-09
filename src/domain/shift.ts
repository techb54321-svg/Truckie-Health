/**
 * Shift-aware helpers: what shift is the driver on today, and which three tasks fit it.
 */
import type { Content } from '../../health-content/index.ts'
import type { Roster, ShiftDay, ShiftType } from '../data/types.ts'
import { daysBetween, weekdayIndex, type LocalDate } from './dates.ts'

export const DEFAULT_ROSTER: Roster = { pattern: ['day', 'day', 'day', 'day', 'day', 'off', 'off'] }

/** Today's shift: a one-day change if there is one, otherwise the normal weekly roster. */
export function shiftFor(date: LocalDate, roster: Roster | null | undefined, changes: readonly ShiftDay[] = []): ShiftType {
  const change = changes.find((c) => c.localDate === date)
  if (change) return change.shift
  const pattern = roster?.pattern?.length === 7 ? roster.pattern : DEFAULT_ROSTER.pattern
  return pattern[weekdayIndex(date)] ?? 'day'
}

type Task = Content['tasks']['items'][number]
type Program = Content['programs']['items'][number]

export function findProgram(c: Content['programs'], programId: string | null | undefined): Program {
  return c.items.find((p) => p.id === programId) ?? c.items.find((p) => p.id === c.defaultProgramId) ?? c.items[0]
}

/** Day 0 is the day the program started. Never negative. */
export function programDayIndex(startedOn: LocalDate | null | undefined, date: LocalDate): number {
  if (!startedOn) return 0
  return Math.max(0, daysBetween(startedOn, date))
}

/**
 * Picks today's three tasks. Same inputs always give the same three tasks,
 * so the list is stable all day and identical on every device.
 */
export function pickTasks(
  program: Program,
  tasks: Content['tasks'],
  shift: ShiftType,
  dayIndex: number,
): [Task, Task, Task] {
  const fits = (t: Task) => (t.shifts as readonly string[]).includes(shift)
  const plan = program.plan[dayIndex % program.plan.length] ?? program.plan[0]
  const used = new Set<string>()
  const picked: Task[] = []
  for (let slot = 0; slot < 3; slot++) {
    const area = plan[slot]
    let pool = tasks.items.filter((t) => t.area === area && fits(t) && !used.has(t.id))
    if (pool.length === 0) pool = tasks.items.filter((t) => fits(t) && !used.has(t.id))
    if (pool.length === 0) pool = tasks.items.filter((t) => !used.has(t.id))
    const task = pool[(dayIndex + slot) % pool.length]!
    used.add(task.id)
    picked.push(task)
  }
  return picked as [Task, Task, Task]
}

export function findTask(tasks: Content['tasks'], taskId: string): Task | undefined {
  return tasks.items.find((t) => t.id === taskId)
}

/** One tip for today's shift. Changes each day, same all day. */
export function tipOfTheDay(c: Content['shiftTips'], shift: ShiftType, date: LocalDate) {
  const block = c.shifts.find((s) => s.shift === shift) ?? c.shifts[0]
  const index = Math.abs(daysBetween('2026-01-01', date)) % block.tips.length
  return { block, tip: block.tips[index]! }
}
