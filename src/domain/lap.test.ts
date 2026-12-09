import { describe, expect, it } from 'vitest'
import { lineLengthKm, lineUpTo, type LonLat } from './geo.ts'
import { capitalAhead, lapNow, townsAhead } from './lap.ts'
import type { LapTown } from './map-files.ts'

const town = (name: string, km: number): LapTown => ({ name, state: 'NSW', km, at: [150, -34] })
/** A made-up lap: 1,000 km through four towns, back to the start. */
const LAP = { km: 1000, towns: [town('Start', 0), town('Alpha', 100), town('Bravo', 400), town('Charlie', 900)] }

describe('the lap of Australia', () => {
  it('starts in the start town with no points', () => {
    const now = lapNow(LAP, 0, 1)!
    expect(now).toMatchObject({ laps: 0, km: 0, share: 0, sinceLast: 0, toNext: 100, townsReached: 1 })
    expect(now.last.name).toBe('Start')
    expect(now.next.name).toBe('Alpha')
  })

  it('moves one step for every point, by the distance in the settings file', () => {
    expect(lapNow(LAP, 150, 1)!.km).toBe(150)
    expect(lapNow(LAP, 150, 2)!.km).toBe(300)
    const now = lapNow(LAP, 150, 1)!
    expect(now.last.name).toBe('Alpha')
    expect(now.sinceLast).toBe(50)
    expect(now.next.name).toBe('Bravo')
    expect(now.toNext).toBe(250)
    expect(now.townsReached).toBe(2)
  })

  it('counts a town as reached the moment the truck gets there', () => {
    const now = lapNow(LAP, 400, 1)!
    expect(now.last.name).toBe('Bravo')
    expect(now.sinceLast).toBe(0)
  })

  it('heads back to the start after the last town, then begins the next lap', () => {
    const nearly = lapNow(LAP, 950, 1)!
    expect(nearly.last.name).toBe('Charlie')
    expect(nearly.next.name).toBe('Start')
    expect(nearly.toNext).toBe(50)

    const again = lapNow(LAP, 2150, 1)!
    expect(again.laps).toBe(2)
    expect(again.km).toBe(150)
    expect(again.last.name).toBe('Alpha')
  })

  it('never goes backwards or breaks on odd numbers', () => {
    expect(lapNow(LAP, -20, 1)!.km).toBe(0)
    expect(lapNow({ km: 0, towns: [] }, 50, 1)).toBeNull()
  })

  it('lists the towns still ahead on this lap, nearest first', () => {
    const now = lapNow(LAP, 150, 1)!
    expect(townsAhead(LAP, now, 5).map((a) => [a.town.name, a.km])).toEqual([
      ['Bravo', 250],
      ['Charlie', 750],
    ])
    expect(townsAhead(LAP, now, 1)).toHaveLength(1)
  })
})

describe('the driven part of a line', () => {
  const line: LonLat[] = [
    [150, -34],
    [151, -34],
    [152, -34],
  ]

  it('is the right share of the whole length', () => {
    const half = lineUpTo(line, 0.5)
    expect(lineLengthKm(half) / lineLengthKm(line)).toBeCloseTo(0.5, 5)
    expect(half.at(-1)![0]).toBeCloseTo(151, 3)
    expect(lineLengthKm(lineUpTo(line, 0.25)) / lineLengthKm(line)).toBeCloseTo(0.25, 5)
  })

  it('is just the start for nothing, and the whole line for everything', () => {
    expect(lineLengthKm(lineUpTo(line, 0))).toBe(0)
    expect(lineUpTo(line, 1)).toEqual(line)
    expect(lineUpTo(line, 7)).toEqual(line)
    expect(lineUpTo([], 0.5)).toEqual([])
  })

  it('finds the next capital city, and heads for the start when there are no more on this lap', () => {
    const capitals = { km: 1000, towns: [{ ...town('Start', 0), capital: true as const }, town('Alpha', 100), { ...town('Bravo', 400), capital: true as const }, town('Charlie', 900)] }
    const early = capitalAhead(capitals, lapNow(capitals, 150, 1)!)!
    expect(early.town.name).toBe('Bravo')
    expect(early.km).toBe(250)
    const late = capitalAhead(capitals, lapNow(capitals, 950, 1)!)!
    expect(late.town.name).toBe('Start')
    expect(late.km).toBe(50)
    // A lap with no capitals at all has none to head for.
    expect(capitalAhead(LAP, lapNow(LAP, 950, 1)!)).toBeNull()
  })
})
