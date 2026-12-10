/**
 * Checks on the map files in public/map (made by "npm run map:data").
 * They catch a bad rebuild: stops in the sea, a lap that does not join up, a missing credit.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { USE_NATIONAL_REST_AREAS } from '../scripts/map/sources.ts'
import { distanceKm, lineLengthKm, unpackLine } from '../src/domain/geo.ts'
import {
  FACILITIES,
  ROAD_KINDS,
  STATES,
  STOP_KINDS,
  STOP_SOURCES,
  type BaseMapFile,
  type CreditsFile,
  type LapFile,
  type StopsFile,
} from '../src/domain/map-files.ts'

const read = <T>(name: string): T => JSON.parse(readFileSync(path.resolve('public/map', name), 'utf8')) as T

const base = read<BaseMapFile>('base.json')
const stops = read<StopsFile>('stops.json').stops
const lap = read<LapFile>('lap.json')
const credits = read<CreditsFile>('credits.json').credits

/** A box around the mainland and Tasmania. */
const inAustralia = ([lon, lat]: readonly [number, number]) => lon >= 112.5 && lon <= 154.2 && lat >= -44.2 && lat <= -9.9

describe('the base map', () => {
  it('has land for every state and territory', () => {
    const seen = new Set(base.land.map((piece) => piece.state))
    for (const state of STATES) expect(seen, `no land for ${state}`).toContain(state)
  })

  it('has highways of each kind, all inside Australia', () => {
    expect(base.roads.length).toBeGreaterThan(3000)
    for (const kind of ROAD_KINDS) expect(base.roads.some((road) => road.kind === kind), `no ${kind} roads`).toBe(true)
    for (const road of base.roads) {
      expect(ROAD_KINDS).toContain(road.kind)
      const points = unpackLine(road.line)
      expect(points.length).toBeGreaterThanOrEqual(2)
      expect(inAustralia(points[0]!) && inAustralia(points.at(-1)!), `${road.name} leaves the map`).toBe(true)
    }
  })

  it('knows the big highways by name', () => {
    const names = new Set(base.roads.map((road) => road.name))
    for (const name of ['Hume Highway', 'Pacific Highway', 'Bruce Highway', 'Stuart Highway', 'Eyre Highway', 'Great Northern Highway', 'Princes Highway']) {
      expect(names, `${name} is missing`).toContain(name)
    }
  })

  it('has towns, with all eight capitals', () => {
    expect(base.towns.length).toBeGreaterThan(1500)
    expect(base.towns.filter((town) => town.capital).map((town) => town.name).sort()).toEqual(['Adelaide', 'Brisbane', 'Canberra', 'Darwin', 'Hobart', 'Melbourne', 'Perth', 'Sydney'])
    for (const town of base.towns) expect(inAustralia(town.at), `${town.name} is off the map`).toBe(true)
  })
})

describe('the stops', () => {
  it('has thousands of stops, each with its own id', () => {
    expect(stops.length).toBeGreaterThan(3000)
    expect(new Set(stops.map((stop) => stop.id)).size).toBe(stops.length)
  })

  it('has stops in every state and territory', () => {
    for (const state of STATES) expect(stops.some((stop) => stop.state === state), `no stops in ${state}`).toBe(true)
  })

  it('only uses the kinds, facilities and sources the app knows', () => {
    for (const stop of stops) {
      expect(STOP_KINDS).toContain(stop.kind)
      expect(STOP_SOURCES).toContain(stop.from)
      expect(STATES).toContain(stop.state)
      expect(inAustralia(stop.at), `${stop.id} is off the map`).toBe(true)
      for (const facility of [...stop.has, ...(stop.hasNot ?? [])]) expect(FACILITIES).toContain(facility)
    }
  })

  it('never says a stop both has and does not have the same thing', () => {
    for (const stop of stops) {
      for (const facility of stop.hasNot ?? []) expect(stop.has, `${stop.id} has and has not ${facility}`).not.toContain(facility)
    }
  })

  it('says every fuel stop and service centre has fuel', () => {
    for (const stop of stops.filter((x) => x.kind === 'fuel')) expect(stop.has).toContain('fuel')
  })

  it('keeps truck bay counts sensible', () => {
    for (const stop of stops) {
      if (stop.truckBays === undefined) continue
      expect(stop.truckBays).toBeGreaterThan(0)
      expect(stop.truckBays).toBeLessThan(300)
      expect(stop.has).toContain('trucks')
    }
  })

  it('does not list a business name on a rest area as a brand', () => {
    for (const stop of stops.filter((x) => x.kind === 'rest')) expect(stop.brand).toBeUndefined()
  })

  it('takes rest areas outside New South Wales from the national list, when that list is switched on', () => {
    const national = stops.filter((stop) => stop.from === 'national')
    if (!USE_NATIONAL_REST_AREAS) {
      // Switched off in scripts/map/sources.ts: nothing from the list, and no credit for it.
      expect(national).toEqual([])
      expect(credits.map((credit) => credit.id)).not.toContain('national')
      return
    }
    expect(national.length).toBeGreaterThan(3000)
    for (const state of ['VIC', 'QLD', 'SA', 'WA', 'TAS', 'NT'] as const) {
      expect(national.some((stop) => stop.state === state), `no national-list stops in ${state}`).toBe(true)
      expect(national.some((stop) => stop.state === state && stop.has.includes('trucks')), `no truck parking listed in ${state}`).toBe(true)
    }
    for (const stop of national) {
      // Service centres and roadhouses are not taken from this list, and New South Wales has its own.
      expect(stop.kind, stop.id).toBe('rest')
      expect(stop.state, stop.id).not.toBe('NSW')
    }
  })

  it('does not show a rest area twice: none from OpenStreetMap sits on one from a government list', () => {
    const listed = stops.filter((stop) => stop.from !== 'osm' && stop.kind !== 'fuel')
    for (const stop of stops.filter((x) => x.from === 'osm' && x.kind === 'rest')) {
      const twin = listed.find((other) => Math.abs(other.at[1] - stop.at[1]) < 0.003 && distanceKm(other.at, stop.at) < 0.25)
      expect(twin?.id, `${stop.id} is on top of ${twin?.id}`).toBeUndefined()
    }
  })

  it('has the roadhouses across the Nullarbor, which mappers drew as outlines, not points', () => {
    const places = stops.filter((stop) => stop.kind !== 'rest')
    for (const name of ['Balladonia', 'Caiguna', 'Cocklebiddy', 'Madura', 'Mundrabilla', 'Eucla']) {
      expect(places.some((stop) => stop.name?.includes(name)), `${name} roadhouse is missing`).toBe(true)
    }
  })

  it('does not call a town servo a service centre: there are far more fuel stops than service centres', () => {
    const centres = stops.filter((stop) => stop.kind === 'services')
    expect(centres.length).toBeGreaterThan(100)
    expect(centres.length).toBeLessThan(stops.filter((stop) => stop.kind === 'fuel').length / 10)
    // A service centre from OpenStreetMap always sells fuel: that is how it is told from a rest area.
    for (const stop of centres.filter((x) => x.from === 'osm')) expect(stop.has, stop.id).toContain('fuel')
  })
})

describe('the lap of Australia', () => {
  const line = unpackLine(lap.line)

  it('is a real lap: about 15,000 km, and it ends where it starts', () => {
    expect(lap.km).toBeGreaterThan(13_000)
    expect(lap.km).toBeLessThan(17_000)
    expect(distanceKm(line[0]!, line.at(-1)!)).toBeLessThan(1)
    // The drawn line is smoothed, so it is a little shorter than the real road.
    const drawn = lineLengthKm(line)
    expect(drawn).toBeGreaterThan(lap.km * 0.95)
    expect(drawn).toBeLessThanOrEqual(lap.km * 1.001)
  })

  it('starts in Sydney and passes every mainland capital in driving order', () => {
    expect(lap.towns[0]).toMatchObject({ name: 'Sydney', km: 0 })
    const capitals = lap.towns.filter((town) => town.capital).map((town) => town.name)
    expect(capitals).toEqual(['Sydney', 'Melbourne', 'Adelaide', 'Perth', 'Darwin', 'Brisbane'])
  })

  it('lists the towns in order, each further along than the last', () => {
    for (let i = 1; i < lap.towns.length; i++) {
      expect(lap.towns[i]!.km, `${lap.towns[i]!.name} is not after ${lap.towns[i - 1]!.name}`).toBeGreaterThan(lap.towns[i - 1]!.km)
    }
    expect(lap.towns.at(-1)!.km).toBeLessThan(lap.km)
  })

  it('never jumps: no leg is wildly longer than the straight line between its towns', () => {
    for (let i = 1; i < lap.towns.length; i++) {
      const a = lap.towns[i - 1]!
      const b = lap.towns[i]!
      const road = b.km - a.km
      const crow = distanceKm(a.at, b.at)
      expect(road, `${a.name} to ${b.name}`).toBeGreaterThanOrEqual(Math.floor(crow) - 12)
      expect(road, `${a.name} to ${b.name}`).toBeLessThan(crow * 1.6 + 30)
    }
  })

  it('has a rough outline of the country for the small picture', () => {
    expect(lap.land.length).toBeGreaterThan(5)
    for (const ring of lap.land) expect(unpackLine(ring).every(inAustralia)).toBe(true)
  })
})

describe('the map credits', () => {
  it('names the maker and licence of every source', () => {
    for (const credit of credits) {
      expect(credit.by.length).toBeGreaterThan(10)
      expect(credit.licence.length).toBeGreaterThan(5)
      expect(credit.link).toMatch(/^https:\/\//)
    }
  })

  it('has a credit for every source a stop comes from', () => {
    const ids = new Set(credits.map((credit) => credit.id))
    for (const source of new Set(stops.map((stop) => stop.from))) expect(ids, `no credit for ${source}`).toContain(source)
    expect(ids).toContain('roads')
    expect(ids).toContain('boundaries')
  })
})
