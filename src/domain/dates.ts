/**
 * Dates are kept as plain text like "2026-03-09" (the driver's own calendar day).
 * All maths is done on whole days, so daylight saving can never shift a day.
 */
export type LocalDate = string

const DAY_MS = 86_400_000

function toUtcMs(date: LocalDate): number {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return Date.UTC(y, m - 1, d)
}

function fromUtcMs(ms: number): LocalDate {
  const d = new Date(ms)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${String(y).padStart(4, '0')}-${m}-${day}`
}

export function isLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  return fromUtcMs(toUtcMs(value)) === value
}

/** The calendar day on this phone right now. */
export function toLocalDate(d: Date = new Date()): LocalDate {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return fromUtcMs(toUtcMs(date) + days * DAY_MS)
}

/** How many days from `from` to `to`. Positive when `to` is later. */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS)
}

/** Monday = 0 … Sunday = 6. */
export function weekdayIndex(date: LocalDate): number {
  return (new Date(toUtcMs(date)).getUTCDay() + 6) % 7
}

export function yearOf(date: LocalDate): number {
  return Number(date.slice(0, 4))
}

/** ISO week label like "2026-W11" (weeks start on Monday). Matches Postgres to_char(d, 'IYYY-"W"IW'). */
export function isoWeek(date: LocalDate): string {
  const ms = toUtcMs(date)
  // Thursday of this week decides the ISO year.
  const thursday = ms + (3 - weekdayIndex(date)) * DAY_MS
  const isoYear = new Date(thursday).getUTCFullYear()
  const jan4 = Date.UTC(isoYear, 0, 4)
  const week1Monday = jan4 - weekdayIndex(fromUtcMs(jan4)) * DAY_MS
  const week = Math.floor((ms - week1Monday) / (7 * DAY_MS)) + 1
  return `${isoYear}-W${String(week).padStart(2, '0')}`
}

/** A list of days ending at `end`, oldest first. */
export function lastDays(end: LocalDate, count: number): LocalDate[] {
  return Array.from({ length: count }, (_, i) => addDays(end, i - (count - 1)))
}

export type TimeOfDay = 'early' | 'morning' | 'afternoon' | 'evening' | 'night'

export function timeOfDay(d: Date = new Date()): TimeOfDay {
  const h = d.getHours()
  if (h < 5) return 'night'
  if (h < 8) return 'early'
  if (h < 12) return 'morning'
  if (h < 17) return 'afternoon'
  if (h < 21) return 'evening'
  return 'night'
}
