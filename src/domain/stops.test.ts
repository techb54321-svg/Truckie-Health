import { describe, expect, it } from 'vitest'
import type { Stop, Town } from './map-files.ts'
import { compassFrom, facilityFacts, hasAll, mapsLink, nearestStops, platformOf, roundDistance, searchTowns } from './stops.ts'

const stop = (id: string, at: [number, number], extra: Partial<Stop> = {}): Stop => ({ id, kind: 'rest', at, state: 'NSW', has: [], from: 'osm', ...extra })

const GOULBURN: [number, number] = [149.72, -34.75]

describe('finding stops', () => {
  const stops = [
    stop('far', [151.2, -33.87], { has: ['trucks', 'toilets'] }),
    stop('near', [149.8, -34.74], { has: ['trucks'] }),
    stop('nearest', [149.73, -34.75], { has: ['toilets'], hasNot: ['trucks'] }),
    stop('perth', [115.86, -31.95]),
  ]

  it('lists the closest stops first, with the distance and direction', () => {
    const near = nearestStops(stops, GOULBURN, 3)
    expect(near.map((n) => n.stop.id)).toEqual(['nearest', 'near', 'far'])
    expect(near[0]!.km).toBeLessThan(2)
    expect(near[1]!.way).toBe('E')
    expect(near[2]!.km).toBeGreaterThan(150)
  })

  it('leaves out stops that are too far away to matter', () => {
    expect(nearestStops(stops, GOULBURN, 10).map((n) => n.stop.id)).not.toContain('perth')
    expect(nearestStops(stops, GOULBURN, 10, 20).map((n) => n.stop.id)).toEqual(['nearest', 'near'])
  })

  it('only counts what the source says a stop has', () => {
    expect(hasAll(stops[0]!, ['trucks', 'toilets'])).toBe(true)
    expect(hasAll(stops[1]!, ['trucks', 'toilets'])).toBe(false)
    expect(hasAll(stops[3]!, [])).toBe(true)
  })

  it('says which way a place lies', () => {
    expect(compassFrom([150, -34], [150, -33])).toBe('N')
    expect(compassFrom([150, -34], [151, -34])).toBe('E')
    expect(compassFrom([150, -34], [149, -35])).toBe('SW')
  })
})

describe('what is known about a stop', () => {
  it('sorts facilities into has, has not and not known', () => {
    const facts = facilityFacts(stop('a', GOULBURN, { has: ['bins', 'toilets'], hasNot: ['bbq', 'lights'] }))
    expect(facts.has).toEqual(['toilets', 'bins'])
    expect(facts.hasNot).toEqual(['lights', 'bbq'])
    expect(facts.notKnown).toEqual(['trucks'])
  })

  it('says truck parking and toilets are not known when the source is silent', () => {
    expect(facilityFacts(stop('b', GOULBURN)).notKnown).toEqual(['trucks', 'toilets'])
  })
})

describe('searching for a town', () => {
  const town = (name: string, people: number): Town => ({ name, state: 'NSW', at: [150, -34], people })
  const towns = [town('Goulburn', 23000), town('Gundagai', 2000), town('Gunning', 700), town('Nagambie', 1500), town('Port Macquarie', 47000)]

  it('needs at least two letters', () => {
    expect(searchTowns(towns, 'g')).toEqual([])
  })

  it('puts names that start with the letters first, bigger towns first', () => {
    expect(searchTowns(towns, 'gu').map((t) => t.name)).toEqual(['Gundagai', 'Gunning'])
    expect(searchTowns(towns, 'GO').map((t) => t.name)).toEqual(['Goulburn'])
  })

  it('also finds the letters inside a name', () => {
    expect(searchTowns(towns, 'mac').map((t) => t.name)).toEqual(['Port Macquarie'])
    expect(searchTowns(towns, 'ga').map((t) => t.name)).toEqual(['Gundagai', 'Nagambie'])
  })
})

describe('handing a place to a maps app', () => {
  it('uses the right kind of link for each phone', () => {
    expect(mapsLink(GOULBURN, 'android', 'Rest area')).toBe('geo:-34.75000,149.72000?q=-34.75000,149.72000(Rest%20area)')
    expect(mapsLink(GOULBURN, 'ios', 'Rest area')).toBe('https://maps.apple.com/?ll=-34.75000,149.72000&q=Rest%20area')
    expect(mapsLink(GOULBURN, 'other', 'Rest area')).toContain('openstreetmap.org/?mlat=-34.75000&mlon=149.72000')
  })

  it('tells the phones apart', () => {
    expect(platformOf('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile')).toBe('android')
    expect(platformOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('ios')
    expect(platformOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('other')
  })
})

describe('writing a distance', () => {
  it('uses metres under a kilometre and whole kilometres from ten up', () => {
    expect(roundDistance(0.04)).toEqual({ value: 50, measuredIn: 'm' })
    expect(roundDistance(0.42)).toEqual({ value: 400, measuredIn: 'm' })
    expect(roundDistance(3.26)).toEqual({ value: 3.3, measuredIn: 'km' })
    expect(roundDistance(118.4)).toEqual({ value: 118, measuredIn: 'km' })
  })
})
