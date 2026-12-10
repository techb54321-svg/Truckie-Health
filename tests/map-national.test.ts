/**
 * The rules for turning the national list of rest areas into stops for the map
 * (scripts/map/national.ts). Every row here is made up.
 */
import { describe, expect, it } from 'vitest'
import type { Feature } from '../scripts/map/arcgis.ts'
import { nationalStops, tidyStopName } from '../scripts/map/national.ts'

let nextNumber = 100

/** One row of the list. Left alone, it is a plain rest area with nothing ticked. */
function row(state: string, at: [number, number], facts: Record<string, string | number | null> = {}): Feature {
  return { properties: { radar_id: nextNumber++, state, provider_type: 'REST AREA', heavy_vehicle_area: 'N', ...facts }, geometry: { type: 'Point', coordinates: at } }
}

const only = (rows: Feature[]) => {
  const result = nationalStops(rows)
  expect(result.stops).toHaveLength(1)
  return result.stops[0]!
}

describe('the national list: which rows become stops', () => {
  it('turns a plain row into a rest area, with its number from the list as its id', () => {
    const stop = only([row('QLD', [146.12345678, -23.4], { radar_id: 4321 })])
    expect(stop).toEqual({ id: 'nat-4321', kind: 'rest', at: [146.12346, -23.4], state: 'QLD', has: [], from: 'national' })
  })

  it('leaves New South Wales to the state’s own list', () => {
    const result = nationalStops([row('NSW', [150, -33]), row('VIC', [145, -37])])
    expect(result.stops.map((stop) => stop.state)).toEqual(['VIC'])
    expect(result.counts.nsw).toBe(1)
  })

  it('leaves out service centres and roadhouses, but remembers where they are', () => {
    const result = nationalStops([
      row('VIC', [145, -37], { provider_type: 'SERVICE CENTRE' }),
      row('WA', [125.4, -32.2], { provider_type: 'Roadhouse', name: 'Private Somewhere' }),
      row('QLD', [152, -26], { provider_type: 'SC' }),
    ])
    expect(result.stops).toEqual([])
    expect(result.serviceCentres).toEqual([[145, -37], [125.4, -32.2], [152, -26]])
    expect(result.counts.services).toBe(3)
  })

  it('leaves out stops whose note says they are closed, gone, private or never built', () => {
    const notes = ['Removed', 'REMOVED 9/11/2020', 'Fac. removed', 'facilities removed, to SS 1/07', 'closed 2/15', 'D2 advice to close Jan 07', 'No Access', 'Private', 'Not Constructed', 'Bypassed by 10E', 'only open Birdsville Races']
    const result = nationalStops(notes.map((comments, i) => row('QLD', [146 + i, -23], { comments })))
    expect(result.stops).toEqual([])
    expect(result.closed).toHaveLength(notes.length)
    expect(result.counts.closed).toBe(notes.length)
  })

  it('keeps a stop that has only lost its toilets or its camping', () => {
    const result = nationalStops(['Toilets removed Jul 05', 'Camping removed', 'No Camping', 'Close to the river'].map((comments, i) => row('QLD', [146 + i, -23], { comments })))
    expect(result.stops).toHaveLength(4)
    expect(result.closed).toEqual([])
  })

  it('leaves out scenic lookouts and camping areas', () => {
    const result = nationalStops([
      row('VIC', [145, -37], { provider_type: 'SCENIC LOOKOUT' }),
      row('VIC', [145.1, -37], { provider_type: 'CAMPING AREA' }),
      row('TAS', [147, -42], { provider_type: 'Lookouts' }),
      row('QLD', [152, -26], { provider_type: 'SS' }),
    ])
    expect(result.stops).toEqual([])
    expect(result.counts.notRestStops).toBe(4)
  })

  it('counts every row once', () => {
    const { counts } = nationalStops([
      row('NSW', [150, -33]),
      row('VIC', [145, -37], { provider_type: 'SERVICE CENTRE' }),
      row('QLD', [146, -23], { comments: 'Removed' }),
      row('TAS', [147, -42], { provider_type: 'Lookouts' }),
      row('WA', [120, -30]),
      row('WA', [120.0001, -30]),
      row('XX', [120, -30]),
      { properties: { radar_id: 9, state: 'WA' }, geometry: null },
    ])
    expect(counts).toEqual({ rows: 8, unusable: 2, nsw: 1, services: 1, closed: 1, notRestStops: 1, sameSpot: 1, kept: 1 })
    expect(counts.unusable + counts.nsw + counts.services + counts.closed + counts.notRestStops + counts.sameSpot + counts.kept).toBe(counts.rows)
  })
})

describe('the national list: truck parking', () => {
  it('lists truck parking where the list marks the stop for heavy vehicles', () => {
    expect(only([row('NT', [133, -20], { heavy_vehicle_area: 'Y' })]).has).toEqual(['trucks'])
  })

  it('says "not known", not "no", for a plain rest area the list does not mark for heavy vehicles', () => {
    const stop = only([row('WA', [120, -30], { provider_type: 'Major Rest Area', heavy_vehicle_area: 'N' })])
    expect(stop.has).toEqual([])
    expect(stop.hasNot).toBeUndefined()
  })

  it('says "no" for a cars-only stop in Victoria', () => {
    expect(only([row('VIC', [145, -37], { provider_type: 'CARS ONLY' })]).hasNot).toEqual(['trucks'])
  })

  it('says "no" where a South Australian note says the stop is signed "No Truck Parking", even if the tick says yes', () => {
    expect(only([row('SA', [138, -34], { comments: 'NO : Signed as No Truck Parking' })]).hasNot).toEqual(['trucks'])
    expect(only([row('SA', [138, -34], { comments: 'THE TANKS - Signed as No truck parking', heavy_vehicle_area: 'Y' })]).hasNot).toEqual(['trucks'])
    // "No Camping" in another state says nothing about trucks.
    expect(only([row('QLD', [146, -23], { comments: 'No Camping' })]).hasNot).toBeUndefined()
  })
})

describe('the national list: what a stop has', () => {
  it('reads the tick boxes: Y is "has", N is "does not have", blank is not known', () => {
    const stop = only([row('VIC', [145, -37], { toilet: 'Y', disabled_toilet: 'Y', lighting: 'N', shelter: null, table_or_chair: 'Y', bin: 'Y', bbq: 'N', water: 'Y' })])
    expect(stop.has).toEqual(['toilets', 'accessibleToilet', 'tables', 'bins'])
    expect(stop.hasNot).toEqual(['lights', 'bbq'])
  })

  it('does not list an accessible toilet where there is no toilet', () => {
    expect(only([row('QLD', [146, -23], { toilet: 'N', disabled_toilet: 'Y' })]).has).toEqual([])
  })
})

describe('the national list: one place listed twice', () => {
  it('makes one stop from two rows on the same spot, with everything either row has', () => {
    const stop = only([
      row('WA', [120, -30], { radar_id: 7, provider_type: 'Major Rest Area', name: 'Munglinup Rest Area', toilet: 'Y', bin: 'N' }),
      row('WA', [120.0001, -30], { radar_id: 8, provider_type: 'Heavy Vehicle Rest Area', heavy_vehicle_area: 'Y', toilet: 'N', bin: 'N' }),
    ])
    expect(stop).toMatchObject({ id: 'nat-7', name: 'Munglinup Rest Area', has: ['trucks', 'toilets'], hasNot: ['bins'] })
  })

  it('adds a lookout’s toilets to the truck bay on the same spot, and keeps the truck bay’s name', () => {
    const stop = only([
      row('TAS', [147, -42], { radar_id: 1, provider_type: 'Lookouts', name: 'Scenic Lookout', toilet: 'Y' }),
      row('TAS', [147, -42], { radar_id: 2, provider_type: 'Heavy Vehicle Parking Areas', heavy_vehicle_area: 'Y', toilet: 'N' }),
    ])
    expect(stop).toMatchObject({ id: 'nat-2', has: ['trucks', 'toilets'] })
    expect(stop.hasNot).toBeUndefined()
  })

  it('keeps two stops that face each other across the road', () => {
    // About 55 metres apart.
    expect(nationalStops([row('NT', [133, -20]), row('NT', [133, -20.0005])]).stops).toHaveLength(2)
  })
})

describe('the national list: names and roads', () => {
  it('tidies names written in capitals', () => {
    expect(tidyStopName('NOONAMAH ROADHOUSE  ', 'NT')).toBe('Noonamah Roadhouse')
    expect(tidyStopName('PINE CREEK LHS', 'NT')).toBe('Pine Creek')
    expect(tidyStopName('LAJAMANU T/O', 'NT')).toBe('Lajamanu Turn-Off')
    expect(tidyStopName('NT/SA BORDER', 'NT')).toBe('NT/SA Border')
    expect(tidyStopName('DD SMITH', 'NT')).toBe('DD Smith')
    expect(tidyStopName('CENTRAL MT STUART', 'NT')).toBe('Central Mt Stuart')
    expect(tidyStopName('MCCONVILLE', 'NT')).toBe('McConville')
    expect(tidyStopName('LITCHFIELD (ACACIA)', 'NT')).toBe('Litchfield (Acacia)')
    expect(tidyStopName('TROPIC OF CAPRICORN', 'NT')).toBe('Tropic of Capricorn')
    expect(tidyStopName('WUBIN RTAA', 'WA')).toBe('Wubin Road Train Assembly Area')
  })

  it('gives small letters a capital, and leaves the rest of a name alone', () => {
    expect(tidyStopName('fence road rest area', 'WA')).toBe('Fence Road Rest Area')
    expect(tidyStopName('Pallinup river rest Area', 'WA')).toBe('Pallinup River Rest Area')
    expect(tidyStopName('Nyabing CBH Rest Area', 'WA')).toBe('Nyabing CBH Rest Area')
    expect(tidyStopName('Tropic of Capricorn', 'WA')).toBe('Tropic of Capricorn')
  })

  it('drops notes, codes and distances that sit where a name should be', () => {
    for (const notAName of ['UN-NAMED', 'TRUCK PARKING BAY', 'CH543.59', 'CH787.85KM', 'PRP 21', '5KM STH OF PRP 9', 'SPARE ASSET ID TO US', '1KM STH BONNEY WELL']) expect(tidyStopName(notAName, 'NT'), notAName).toBe('')
    for (const notAName of ['Upgraded 2023', 'Shire Maintained', 'Shire of Ashburton', 'City of Karratha', 'BP Roadhouse managed', 'Recycling Station', '']) expect(tidyStopName(notAName, 'WA'), notAName).toBe('')
    expect(tidyStopName('41 MILE BORE', 'NT')).toBe('41 Mile Bore')
  })

  it('drops a Northern Territory name that may have been cut off at 20 letters', () => {
    expect(tidyStopName('KAKADU RANGER STATIO', 'NT')).toBe('')
    expect(tidyStopName('KAKADU RANGER STATIO', 'WA')).toBe('Kakadu Ranger Statio')
  })

  it('reads the road, and writes it out in full', () => {
    expect(only([row('VIC', [145, -37], { road_name: 'PRINCES HIGHWAY WEST' })]).road).toBe('Princes Highway West')
    expect(only([row('WA', [120, -30], { road_name: 'Albany Hwy', reported_location: 'Chester Pass Rd' })]).road).toBe('Albany Highway')
    expect(only([row('WA', [120, -30], { road_name: 'Marble Bar', reported_location: 'Marble Bar Rd' })]).road).toBe('Marble Bar Road')
    expect(only([row('WA', [120, -30], { road_name: 'Hv Weigh Site On Kwinana Fwy (Southbound) (South of Karnup Rd)' })]).road).toBe('Kwinana Freeway')
    expect(only([row('TAS', [147, -42], { road_name: 'Bridport MR' })]).road).toBe('Bridport Main Road')
  })

  it('leaves the road empty when the list has none, so the map’s own roads can fill it in', () => {
    // Queensland's column holds a place, not a road: "St" here is Saint George, not a street.
    expect(only([row('QLD', [148.5, -28], { reported_location: '0.5km N St George' })]).road).toBeUndefined()
    expect(only([row('NT', [133, -20], { road_name: 'KUNAPULA ACCESS' })]).road).toBeUndefined()
  })
})
