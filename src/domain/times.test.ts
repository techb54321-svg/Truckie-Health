import { describe, expect, it } from 'vitest'
import { fixStamp, microsToStamp, stampAfter, stampMicros, stampMs, toStamp } from './times.ts'

describe('Saved times', () => {
  it('always have the same shape, so sorting the text sorts by time', () => {
    const stamp = toStamp(new Date(Date.UTC(2026, 11, 9, 10, 0, 0, 7)))
    expect(stamp).toBe('2026-12-09T10:00:00.007000Z')
    expect(stamp).toHaveLength(27)
  })

  it('tidies every way the database writes a time into that shape', () => {
    expect(fixStamp('2026-12-09T10:00:00.123456+00:00')).toBe('2026-12-09T10:00:00.123456Z')
    expect(fixStamp('2026-12-09 10:00:00.12+00')).toBe('2026-12-09T10:00:00.120000Z')
    expect(fixStamp('2026-12-09T10:00:00Z')).toBe('2026-12-09T10:00:00.000000Z')
    expect(fixStamp('2026-12-09T10:00:00.5Z')).toBe('2026-12-09T10:00:00.500000Z')
    expect(fixStamp('2026-12-09T10:00:00.123Z')).toBe('2026-12-09T10:00:00.123000Z')
    expect(fixStamp('2026-12-09T10:00:00.123456789Z')).toBe('2026-12-09T10:00:00.123456Z')
  })

  it('moves a time written in another time zone to world time, keeping the fine detail', () => {
    expect(fixStamp('2026-12-09T21:00:00.123456+11:00')).toBe('2026-12-09T10:00:00.123456Z')
    expect(fixStamp('2026-12-09T04:30:00.000001-0530')).toBe('2026-12-09T10:00:00.000001Z')
    expect(fixStamp('2026-12-09T21:00:00.9+11')).toBe('2026-12-09T10:00:00.900000Z')
  })

  it('leaves a tidy time exactly as it is', () => {
    const stamp = '2026-12-09T10:00:00.123456Z'
    expect(fixStamp(stamp)).toBe(stamp)
    expect(fixStamp(fixStamp('2026-12-09 10:00:00.12+00'))).toBe('2026-12-09T10:00:00.120000Z')
  })

  it('hands back text that is not a time unchanged', () => {
    expect(fixStamp('')).toBe('')
    expect(fixStamp('not a time')).toBe('not a time')
  })

  it('keeps two database times that are a millionth of a second apart in the right order', () => {
    const first = fixStamp('2026-12-09T10:00:00.123456+00:00')
    const second = fixStamp('2026-12-09T10:00:00.123457+00:00')
    expect(first < second).toBe(true)
    // A time from the phone in the same thousandth of a second still sorts correctly against both.
    const phone = toStamp(new Date('2026-12-09T10:00:00.123Z'))
    expect(phone < first).toBe(true)
  })

  it('reads a time back for showing on screen', () => {
    expect(stampMs('2026-12-09T10:00:00.123456Z')).toBe(Date.UTC(2026, 11, 9, 10, 0, 0, 123))
    expect(stampMs('2026-12-09T10:00:00.123Z')).toBe(Date.UTC(2026, 11, 9, 10, 0, 0, 123))
    expect(stampMs('2026-12-09T21:00:00+11:00')).toBe(Date.UTC(2026, 11, 9, 10, 0, 0, 0))
    expect(Number.isNaN(stampMs('not a time'))).toBe(true)
  })

  it('counts in millionths of a second without losing any, there and back', () => {
    const stamp = '2026-12-09T10:00:00.123456Z'
    expect(stampMicros(stamp)).toBe(Date.UTC(2026, 11, 9, 10, 0, 0, 123) * 1000 + 456)
    expect(microsToStamp(stampMicros(stamp))).toBe(stamp)
    expect(microsToStamp(stampMicros(stamp) - 457)).toBe('2026-12-09T10:00:00.122999Z')
    expect(microsToStamp(stampMicros('2026-12-09T10:00:00.000000Z') - 1)).toBe('2026-12-09T09:59:59.999999Z')
    expect(Number.isNaN(stampMicros('not a time'))).toBe(true)
  })

  describe('a new row is always stamped after the newest one already there', () => {
    const now = new Date('2026-12-09T10:00:00.000Z')

    it('uses the clock when nothing is there yet', () => {
      expect(stampAfter(now, null)).toBe('2026-12-09T10:00:00.000000Z')
      expect(stampAfter(now, undefined)).toBe('2026-12-09T10:00:00.000000Z')
      expect(stampAfter(now, 'not a time')).toBe('2026-12-09T10:00:00.000000Z')
    })

    it('uses the clock when the clock is ahead', () => {
      expect(stampAfter(now, '2026-12-09T09:59:59.999999Z')).toBe('2026-12-09T10:00:00.000000Z')
    })

    it('steps past the newest row when this phone’s clock is slow', () => {
      const newest = '2026-12-09T10:02:00.123456Z'
      const next = stampAfter(now, newest)
      expect(next).toBe('2026-12-09T10:02:00.124000Z')
      expect(next > newest).toBe(true)
    })

    it('never gives the same time twice in a row', () => {
      let newest: string | null = null
      const seen = new Set<string>()
      for (let i = 0; i < 50; i++) {
        const next: string = stampAfter(now, newest)
        expect(seen.has(next)).toBe(false)
        if (newest) expect(next > newest).toBe(true)
        seen.add(next)
        newest = next
      }
    })
  })
})
