/**
 * Turns the national list of rest areas into stops for the map.
 *
 * The list is "National Formal Rest Areas". The Australian Government's National Freight Data Hub
 * puts it together from the road agency of each state and territory. Each state fills it in its
 * own way, so a few of the rules below are for one state only.
 *
 * What is kept: places to pull over and rest, outside New South Wales.
 *
 * What is left out, and why:
 *   - New South Wales rows. The map reads Transport for NSW's own list, which says more.
 *   - Service centres and roadhouses. The list's ticks describe the bay beside the road, not the
 *     business (it says "no toilets" at roadhouses). The map takes these from OpenStreetMap, and
 *     uses the list only to tell which of OpenStreetMap's fuel stops is a service centre.
 *   - Scenic lookouts and camping areas. They are not rest stops for a truck.
 *   - Rows whose note says the stop is closed, removed, private, bypassed or was never built.
 *
 * Rows less than 30 metres apart are one place listed twice: often a truck bay and a picnic area
 * on the same site. They become one stop that has everything either row has.
 */
import type { LonLat } from '../../src/domain/geo.ts'
import { FACILITIES, STATES, type Facility, type StateCode, type Stop } from '../../src/domain/map-files.ts'
import type { Feature } from './arcgis.ts'
import { PointGrid } from './geometry.ts'
import { round, text, tidyRoadName, titleCase } from './words.ts'

/** What a state calls the stop, in capitals. SC is Queensland's code for a service centre. */
const SERVICE_TYPES = new Set(['SERVICE CENTRE', 'ROADHOUSE', 'SC'])
/** SS is Queensland's code for a scenic stop. */
const NOT_REST_STOPS = new Set(['CAMPING AREA', 'SCENIC LOOKOUT', 'LOOKOUTS', 'SS'])

/**
 * Notes that say the stop is gone, or is not open to everyone.
 * "Toilets removed" and "Camping removed" are not among them: the stop is still there.
 */
const CLOSED_NOTE = /^removed\b|\bfac(\.|ilities) removed\b|\bclosed\b|\bclose\b(?! (to|by)\b)|^no access$|^private$|\bnot constructed\b|^bypassed\b|\bonly open\b/i

/** A note, a code or a distance where the name should be: "Upgraded 2023", "CH543.59", "5KM EAST OF OCTOBER". */
const NOT_A_NAME =
  /^(un-?named|unknown|tba|n\/a|truck parking bay|rest area|historical marker)$|^ch ?\d|\bprp ?\d|^spare asset|^\d+(\.\d+)? ?km\b|^upgraded\b|^shire\b|^city of\b|\bmanaged$|^recycling station$/i

const ROAD_WORD = /\b(highway|hwy|freeway|fwy|motorway|mwy|road|rd|way|drive|dr|street|st|track|bypass|avenue|ave|av|outlet|terrace|tce|parade|crescent|lane|link)\b/i

/** Short words with no vowel that are words, not initials: "Mt Short", not "MT Short". */
const SHORT_WORDS = new Set(['Mt', 'St', 'Rd', 'Dr', 'Ck', 'Nth', 'Sth', 'Mr', 'Mrs', 'Jnr', 'Snr'])
const JOINING_WORDS = new Set(['of', 'the', 'and', 'to', 'at', 'on'])
const STATE_PAIR = /\b(nt|sa|wa|qld|nsw|vic)\/(nt|sa|wa|qld|nsw|vic)\b/gi

/** The tick boxes in the list, and what the app calls each one. */
const TICKS: [field: string, facility: Facility][] = [
  ['toilet', 'toilets'],
  ['lighting', 'lights'],
  ['shelter', 'shelter'],
  ['table_or_chair', 'tables'],
  ['bin', 'bins'],
  ['bbq', 'bbq'],
]

/** "PINE CREEK LHS" -> "Pine Creek", "fence road rest area" -> "Fence Road Rest Area", "UN-NAMED" -> "". */
export function tidyStopName(value: string, state: StateCode): string {
  let name = value.replace(/\s+/g, ' ').trim()
  // The Northern Territory's names are cut off at 20 letters, so a name that long may be missing its end.
  if (!name || NOT_A_NAME.test(name) || (state === 'NT' && name.length >= 20)) return ''
  name = name.replace(/ (LHS|RHS)$/i, '')
  if (!/[a-z]/.test(name)) {
    // All capitals. Initials and state codes stay in capitals: "DD Smith", "NT/SA Border".
    return titleCase(name.replace(/\bT\/O\b/g, 'TURN-OFF'))
      .replace(/\((\w)/g, (_, letter: string) => `(${letter.toUpperCase()}`)
      .replace(STATE_PAIR, (pair) => pair.toUpperCase())
      .replace(/\b[B-DF-HJ-NP-TV-XZ][b-df-hj-np-tv-xz]{1,2}\b/g, (word) => (SHORT_WORDS.has(word) ? word : word.toUpperCase()))
      .replace(/\bRtaa\b/, 'Road Train Assembly Area')
  }
  return name
    .split(' ')
    .map((word, index) => (/^[a-z]/.test(word) && !(index > 0 && JOINING_WORDS.has(word)) ? word[0]!.toUpperCase() + word.slice(1) : word))
    .join(' ')
}

/** The road the list gives. Western Australia writes "Marble Bar" in one column and "Marble Bar Rd" in another. */
function roadOf(p: Feature['properties'], state: StateCode): string {
  for (const field of state === 'WA' ? ['road_name', 'reported_location'] : ['road_name']) {
    // "Hv Weigh Site On Kwinana Fwy (Southbound)" -> "Kwinana Fwy (Southbound)"
    let value = text(p[field]).replace(/^.*\bsite on\s+/i, '')
    if (state === 'TAS') value = value.replace(/\bMR$/, 'Main Road').replace(/\bSR$/, 'Secondary Road')
    if (ROAD_WORD.test(value)) return tidyRoadName(value)
  }
  return ''
}

interface Row {
  id: number
  at: LonLat
  state: StateCode
  /** A place to rest, not a lookout or a camping area. */
  rest: boolean
  name: string
  road: string
  /** "unknown" = the list does not mark it for heavy vehicles, and does not say they are kept out. */
  trucks: 'yes' | 'no' | 'unknown'
  has: Facility[]
  hasNot: Facility[]
}

export interface NationalStops {
  /** Rest stops for the map, in the order of their numbers in the list. */
  stops: Stop[]
  /** Where the list says a stop is closed or gone. Another source's rest area at the same spot is left off too. */
  closed: LonLat[]
  /** Where the list has a service centre or a roadhouse. */
  serviceCentres: LonLat[]
  /** How many rows went where. They add up to "rows". */
  counts: { rows: number; unusable: number; nsw: number; services: number; closed: number; notRestStops: number; sameSpot: number; kept: number }
}

function readRow(feature: Feature): Row | 'unusable' | 'nsw' | { servicesAt: LonLat } | { closedAt: LonLat } {
  const p = feature.properties
  const g = feature.geometry
  const state = text(p.state).toUpperCase() as StateCode
  const id = Number(p.radar_id)
  if (!g || g.type !== 'Point' || !STATES.includes(state) || !Number.isInteger(id)) return 'unusable'
  if (state === 'NSW') return 'nsw'
  const at = g.coordinates as LonLat
  const type = text(p.provider_type).toUpperCase()
  const note = text(p.comments)
  if (CLOSED_NOTE.test(note)) return { closedAt: at }
  if (SERVICE_TYPES.has(type)) return { servicesAt: at }

  const tick = (field: string) => text(p[field]).toUpperCase()
  const has: Facility[] = []
  const hasNot: Facility[] = []
  for (const [field, facility] of TICKS) {
    if (tick(field) === 'Y') has.push(facility)
    else if (tick(field) === 'N') hasNot.push(facility)
  }
  if (tick('toilet') === 'Y' && tick('disabled_toilet') === 'Y') has.push('accessibleToilet')

  // "Y" means the list marks the stop for heavy vehicles. "N" mostly means only that it does not:
  // many plain rest areas are marked "N". It is a real "no" in two cases: Victoria's "cars only"
  // stops, and South Australian stops whose note starts with "NO" or says they are signed
  // "No Truck Parking". A sign that says no wins over a "Y" in the tick box.
  const signedNoTrucks = type === 'CARS ONLY' || /\bno truck/i.test(note) || (state === 'SA' && /^no\b/i.test(note))
  const trucks = signedNoTrucks ? 'no' : tick('heavy_vehicle_area') === 'Y' ? 'yes' : 'unknown'

  return { id, at, state, rest: !NOT_REST_STOPS.has(type), name: tidyStopName(text(p.name), state), road: roadOf(p, state), trucks, has, hasNot }
}

export function nationalStops(features: Feature[]): NationalStops {
  const counts: NationalStops['counts'] = { rows: features.length, unusable: 0, nsw: 0, services: 0, closed: 0, notRestStops: 0, sameSpot: 0, kept: 0 }
  const closed: LonLat[] = []
  const serviceCentres: LonLat[] = []
  const rows: Row[] = []
  for (const feature of features) {
    const row = readRow(feature)
    if (row === 'unusable') counts.unusable++
    else if (row === 'nsw') counts.nsw++
    else if ('servicesAt' in row) {
      counts.services++
      serviceCentres.push(row.servicesAt)
    } else if ('closedAt' in row) {
      counts.closed++
      closed.push(row.closedAt)
    } else rows.push(row)
  }
  rows.sort((a, b) => a.id - b.id)

  // Put rows less than 30 metres apart into one group.
  const grid = new PointGrid<number>(0.01)
  rows.forEach((row, index) => grid.add(row.at, index))
  const leader = rows.map((_, index) => index)
  const leaderOf = (index: number): number => {
    while (leader[index] !== index) index = leader[index] = leader[leader[index]!]!
    return index
  }
  rows.forEach((row, index) => {
    for (const hit of grid.near(row.at, 0.03)) {
      const a = leaderOf(index)
      const b = leaderOf(hit.item)
      if (a !== b) leader[Math.max(a, b)] = Math.min(a, b)
    }
  })
  const groups = new Map<number, Row[]>()
  rows.forEach((row, index) => {
    const key = leaderOf(index)
    groups.set(key, [...(groups.get(key) ?? []), row])
  })

  const stops: Stop[] = []
  for (const group of groups.values()) {
    const places = group.filter((row) => row.rest)
    const first = places[0]
    if (!first) {
      counts.notRestStops += group.length
      continue
    }
    counts.sameSpot += group.length - 1
    counts.kept++
    // The rest stop's own facts come first, then anything else listed at the same spot.
    const all = [...places, ...group.filter((row) => !row.rest)]
    const has = new Set<Facility>(all.flatMap((row) => row.has))
    if (all.some((row) => row.trucks === 'yes')) has.add('trucks')
    const hasNot = new Set<Facility>(all.flatMap((row) => row.hasNot).filter((facility) => !has.has(facility)))
    if (!has.has('trucks') && all.some((row) => row.trucks === 'no')) hasNot.add('trucks')
    const stop: Stop = {
      id: `nat-${first.id}`,
      kind: 'rest',
      at: [round(first.at[0], 5), round(first.at[1], 5)],
      state: first.state,
      has: FACILITIES.filter((facility) => has.has(facility)),
      from: 'national',
    }
    const name = all.find((row) => row.name)?.name
    if (name) stop.name = name
    const road = all.find((row) => row.road)?.road
    if (road) stop.road = road
    if (hasNot.size > 0) stop.hasNot = FACILITIES.filter((facility) => hasNot.has(facility))
    stops.push(stop)
  }
  return { stops, closed, serviceCentres, counts }
}
