import { describe, expect, it } from 'vitest'
import type { HabitLog } from '../data/types.ts'
import { habitStreak } from './habits.ts'

const log = (localDate: string, done = true, habitKey = 'water-bottle'): HabitLog => ({ localDate, habitKey, done, updatedAt: `${localDate}T08:00:00.000Z` })

describe('habit streaks', () => {
  it('is 0 with no ticks', () => {
    expect(habitStreak([], 'water-bottle', '2026-12-09')).toBe(0)
  })

  it('counts days in a row ending today', () => {
    expect(habitStreak([log('2026-12-07'), log('2026-12-08'), log('2026-12-09')], 'water-bottle', '2026-12-09')).toBe(3)
  })

  it('still shows the run when today is not ticked yet', () => {
    expect(habitStreak([log('2026-12-07'), log('2026-12-08')], 'water-bottle', '2026-12-09')).toBe(2)
  })

  it('stops at a missed day, an un-ticked day, or another habit', () => {
    const logs = [log('2026-12-05'), log('2026-12-07'), log('2026-12-08', false), log('2026-12-09'), log('2026-12-08', true, 'sunscreen')]
    expect(habitStreak(logs, 'water-bottle', '2026-12-09')).toBe(1)
  })

  it('is 0 when the last tick was two or more days ago', () => {
    expect(habitStreak([log('2026-12-06')], 'water-bottle', '2026-12-09')).toBe(0)
  })
})
