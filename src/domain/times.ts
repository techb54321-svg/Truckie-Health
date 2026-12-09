/**
 * Moments in time, saved as text.
 *
 * Every saved moment has one fixed shape:  2026-12-09T10:00:00.123456Z
 * (world time, down to a millionth of a second, always the same length).
 * The database stamps rows that finely, so the phone keeps the same detail.
 * Because the shape never varies, sorting the text is the same as sorting by time.
 *
 * This file imports nothing, so the server code can use the very same copy.
 */

/** A moment in the fixed shape. */
export function toStamp(date: Date): string {
  return date.toISOString().replace('Z', '000Z')
}

const PARTS = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}(?::?\d{2})?)$/i

/**
 * Tidies a time written another way into the fixed shape, keeping every decimal it has.
 * "2026-12-09 10:00:00.12+00" becomes "2026-12-09T10:00:00.120000Z".
 * Text that is not a time is handed back unchanged.
 */
export function fixStamp(value: string): string {
  const m = PARTS.exec(value.trim())
  if (!m) {
    const ms = Date.parse(value)
    return Number.isNaN(ms) ? value : toStamp(new Date(ms))
  }
  const decimals = (m[3] ?? '').slice(0, 6).padEnd(6, '0')
  const zone = m[4]!.toUpperCase()
  const offset = zone === 'Z' ? 'Z' : `${zone.slice(0, 3)}:${zone.replace(':', '').slice(3).padEnd(2, '0')}`
  const ms = Date.parse(`${m[1]}T${m[2]}.${decimals.slice(0, 3)}${offset}`)
  if (Number.isNaN(ms)) return value
  // Time zones only ever move whole minutes, so the last three decimals carry straight over.
  return `${new Date(ms).toISOString().slice(0, 23)}${decimals.slice(3)}Z`
}

/** Thousandths of a second since 1970, for showing a time on screen. NaN if the text is not a time. */
export function stampMs(value: string): number {
  return Date.parse(fixStamp(value).replace(/(\.\d{3})\d+Z$/, '$1Z'))
}

/** Millionths of a second since 1970. NaN if the text is not a time. */
export function stampMicros(value: string): number {
  const fixed = fixStamp(value)
  const ms = Date.parse(fixed.replace(/(\.\d{3})\d+Z$/, '$1Z'))
  return ms * 1000 + Number(fixed.slice(23, 26))
}

/** The fixed shape for a count of millionths of a second since 1970. */
export function microsToStamp(micros: number): string {
  const ms = Math.floor(micros / 1000)
  return `${new Date(ms).toISOString().slice(0, 23)}${String(micros - ms * 1000).padStart(3, '0')}Z`
}

/**
 * The time to put on a new row so that it sorts after `newest`,
 * even when this phone's clock is slow (or the row before it was stamped by the server).
 */
export function stampAfter(now: Date, newest: string | null | undefined): string {
  const before = newest ? stampMs(newest) : Number.NaN
  return toStamp(new Date(Number.isNaN(before) ? now.getTime() : Math.max(now.getTime(), before + 1)))
}
