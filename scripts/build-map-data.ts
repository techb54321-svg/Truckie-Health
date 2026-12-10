/**
 * Builds the map files in public/map from open data.
 *
 *   npm run map:data
 *
 * What it makes:
 *   base.json     the coast, state borders, highways and towns (Australian Government open data)
 *   stops.json    rest areas, service centres and fuel stops (Transport for NSW, the national list, OpenStreetMap)
 *   lap.json      the lap of Australia: a real drive around the country, town by town
 *   credits.json  who made the data, and its licence
 *
 * It needs the internet. Every answer is kept in .cache/map, so a second run is quick.
 * Delete that folder to fetch fresh data. Behind a company proxy, run it as:
 *   NODE_USE_ENV_PROXY=1 npm run map:data
 *
 * After running it: npm test (tests/map-data.test.ts checks the new files).
 */
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { bearingDeg, distanceKm, lineLengthKm, packLine, type LonLat } from '../src/domain/geo.ts'
import {
  COMPASS,
  type BaseMapFile,
  type CreditsFile,
  type Facility,
  type LapFile,
  type LapTown,
  type RoadKind,
  type StateCode,
  type Stop,
  type StopsFile,
  type Town,
} from '../src/domain/map-files.ts'
import { fetchLayer, type Feature } from './map/arcgis.ts'
import { areaOf, boxOf, joinPieces, nearestOnLine, PointGrid, smoothLine, spotKey, type Area, type Piece } from './map/geometry.ts'
import { LAP_STOPS } from './map/lap-route.ts'
import { RoadNetwork } from './map/route.ts'
import { nationalStops } from './map/national.ts'
import { QUERIES, USE_NATIONAL_REST_AREAS } from './map/sources.ts'
import { round, text, tidyRoadName, titleCase } from './map/words.ts'

const OUT = path.resolve('public/map')
const built = new Date().toISOString().slice(0, 10)

/** A box around the mainland and Tasmania. Far-off islands are left off the map. */
const MAP_BOX = { west: 112.5, south: -44.2, east: 154.2, north: -9.9 }
const inBox = (p: LonLat) => p[0] >= MAP_BOX.west && p[0] <= MAP_BOX.east && p[1] >= MAP_BOX.south && p[1] <= MAP_BOX.north

const STATE_BY_NUMBER: Record<number, StateCode> = { 1: 'NSW', 2: 'VIC', 3: 'QLD', 4: 'SA', 5: 'WA', 6: 'TAS', 7: 'NT', 8: 'ACT' }
const CAPITALS: Record<string, StateCode> = { Sydney: 'NSW', Melbourne: 'VIC', Brisbane: 'QLD', Adelaide: 'SA', Perth: 'WA', Hobart: 'TAS', Darwin: 'NT', Canberra: 'ACT' }

/** One spelling for each fuel brand, so the food guide can match it. Returns '' for "no brand". */
function tidyBrand(value: string): string {
  const brand = value.replace(/\s+/g, ' ').trim()
  const lower = brand.toLowerCase()
  if (!brand || ['independent', 'none', 'no', 'unknown'].includes(lower)) return ''
  if (lower === 'ior') return 'IOR'
  if (lower.startsWith('mobil')) return 'Mobil'
  if (lower.startsWith('metro')) return 'Metro Petroleum'
  if (lower.startsWith('freedom')) return 'Freedom Fuels'
  if (lower.startsWith('bp')) return 'BP'
  if (lower.startsWith('shell')) return 'Shell'
  if (lower.startsWith('caltex')) return 'Caltex'
  if (lower.startsWith('ampol')) return 'Ampol'
  if (lower.startsWith('united')) return 'United'
  if (lower.startsWith('7-eleven') || lower.startsWith('7 eleven')) return '7-Eleven'
  if (lower.startsWith('coles express')) return 'Coles Express'
  return brand
}

function linesOf(feature: Feature): LonLat[][] {
  const g = feature.geometry
  if (!g) return []
  if (g.type === 'LineString') return [g.coordinates as LonLat[]]
  if (g.type === 'MultiLineString') return g.coordinates as LonLat[][]
  return []
}

function polygonsOf(feature: Feature): LonLat[][][] {
  const g = feature.geometry
  if (!g) return []
  if (g.type === 'Polygon') return [g.coordinates as LonLat[][]]
  if (g.type === 'MultiPolygon') return g.coordinates as LonLat[][][]
  return []
}

/** How far it is from corner to corner of an outline, in kilometres. */
function acrossKm(feature: Feature): number {
  const ring = linesOf(feature)[0] ?? polygonsOf(feature)[0]?.[0]
  if (!ring || ring.length < 2) return 0
  const box = boxOf(ring)
  return distanceKm([box[0], box[1]], [box[2], box[3]])
}

function pointOf(feature: Feature): LonLat | null {
  const g = feature.geometry
  if (!g) return null
  if (g.type === 'Point') return g.coordinates as LonLat
  // An outline: use its middle.
  const ring = linesOf(feature)[0] ?? polygonsOf(feature)[0]?.[0]
  if (!ring || ring.length === 0) return null
  const box = boxOf(ring)
  return [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]
}

// ---------------------------------------------------------------------------------------
// Land and state borders
// ---------------------------------------------------------------------------------------

async function buildLand() {
  const rows = await fetchLayer(QUERIES.states)
  const areas: Area[] = []
  const land: BaseMapFile['land'] = []
  /** A rough outline of the bigger pieces of land, for the small lap picture. */
  const rough: number[][] = []
  for (const row of rows) {
    const code = text(row.properties.state_abbrev)
    for (const polygon of polygonsOf(row)) {
      const outer = polygon[0]
      if (!outer || outer.length < 4) continue
      const box = boxOf(outer)
      if (box[2] < MAP_BOX.west || box[0] > MAP_BOX.east || box[3] < MAP_BOX.south || box[1] > MAP_BOX.north) continue
      areas.push({ code, rings: polygon, box })
      const rings = polygon.map((ring) => packLine(smoothLine(ring, 0.002))).filter((ring) => ring.length >= 8)
      if (rings.length > 0) land.push({ state: code as StateCode | 'OT', rings })
      // Islands smaller than about 40 km across are left off the small picture.
      if ((box[2] - box[0]) * (box[3] - box[1]) > 0.15) rough.push(packLine(smoothLine(outer, 0.03)))
    }
  }
  // Biggest first, so "which state is this point in" tries the mainland states first.
  const size = (area: Area) => (area.box[2] - area.box[0]) * (area.box[3] - area.box[1])
  areas.sort((a, b) => size(b) - size(a))
  return { areas, land, rough }
}

// ---------------------------------------------------------------------------------------
// Highways
// ---------------------------------------------------------------------------------------

interface RoadPiece {
  kind: RoadKind
  name: string
  route: string
  points: LonLat[]
  /** Ramps, roundabouts and town streets are used to find routes, but are not drawn. */
  drawn: boolean
}

const HIGHWAY_NAME = /\b(Highway|Freeway|Motorway|Expressway)\b/

/**
 * Every main road, from two layers of the same government data set:
 *   "highways"  are drawn as motorways, national routes or state highways;
 *   "arterials" are main regional roads. The ones with a route number or a highway name are
 *               drawn as "regional". The rest are town streets: kept only so routes join up.
 */
async function readRoads(): Promise<RoadPiece[]> {
  const pieces: RoadPiece[] = []
  const read = (rows: Feature[], regional: boolean) => {
    for (const row of rows) {
      const p = row.properties
      const national = text(p.national_route)
      const route = national || text(p.state_route)
      const name = titleCase(text(p.full_street_name))
      const featureType = text(p.feature_type)
      const subtype = text(p.subtype)
      const slip = ['RAMP', 'ROUNDABOUT'].includes(featureType) || ['RAMP', 'ROUNDABOUT'].includes(subtype)
      const kind: RoadKind = regional ? 'regional' : featureType === 'MOTORWAY' || /^M\d/.test(route) ? 'motorway' : national ? 'national' : 'state'
      const drawn = !slip && (!regional || route !== '' || HIGHWAY_NAME.test(name))
      for (const points of linesOf(row)) {
        // Roads on far-off islands (Christmas Island, Cocos, Norfolk) are left off the map.
        if (points.length >= 2 && inBox(points[0]!) && inBox(points.at(-1)!)) pieces.push({ kind, name, route, points, drawn })
      }
    }
  }
  read(await fetchLayer(QUERIES.highways), false)
  read(await fetchLayer(QUERIES.arterials), true)
  read(await fetchLayer(QUERIES.routedStreets), true)
  return pieces
}

/**
 * The source data has a few holes: a highway stops, then starts again a little further on
 * (one is 850 metres of the Augusta Highway, north of Port Wakefield). Where two dead ends
 * of the same named road are within 1.5 km of each other, a straight link is added.
 * The link to the nearest dead end is drawn. The others only help routes join up.
 */
function mendBreaks(pieces: RoadPiece[]): RoadPiece[] {
  const meets = new Map<string, number>()
  for (const piece of pieces) {
    for (const end of [piece.points[0]!, piece.points.at(-1)!]) meets.set(spotKey(end), (meets.get(spotKey(end)) ?? 0) + 1)
  }
  interface DeadEnd {
    at: LonLat
    piece: RoadPiece
  }
  const grid = new PointGrid<DeadEnd>(0.05)
  const deadEnds: DeadEnd[] = []
  for (const piece of pieces) {
    if (!piece.drawn || !piece.name) continue
    for (const at of [piece.points[0]!, piece.points.at(-1)!]) {
      if (meets.get(spotKey(at)) !== 1) continue
      deadEnds.push({ at, piece })
      grid.add(at, { at, piece })
    }
  }
  const links: RoadPiece[] = []
  const linked = new Set<string>()
  for (const end of deadEnds) {
    const others = grid.near(end.at, 1.5).filter((hit) => hit.item.piece !== end.piece && hit.item.piece.name === end.piece.name && hit.km > 0)
    others.forEach((hit, index) => {
      const pair = [spotKey(end.at), spotKey(hit.item.at)].sort().join(' ')
      if (linked.has(pair)) return
      linked.add(pair)
      links.push({ ...end.piece, points: [end.at, hit.item.at], drawn: index === 0 })
    })
  }
  return links
}

function buildRoads(pieces: RoadPiece[]): BaseMapFile['roads'] {
  const toJoin: Piece[] = pieces.filter((p) => p.drawn).map((p) => ({ key: `${p.kind}|${p.name}|${p.route}`, points: p.points }))
  const roads: BaseMapFile['roads'] = []
  for (const joined of joinPieces(toJoin)) {
    const [kind, name, route] = joined.key.split('|') as [RoadKind, string, string]
    // Regional roads are only seen zoomed in part-way, so they can be a little coarser.
    const points = smoothLine(joined.points, kind === 'regional' ? 0.0012 : 0.0008)
    // Leave out scraps shorter than about 300 metres (one kilometre for regional roads).
    if (lineLengthKm(points) < (kind === 'regional' ? 1 : 0.3)) continue
    const line = packLine(points)
    if (line.length >= 4) roads.push({ kind, name, route, line })
  }
  const order: Record<RoadKind, number> = { motorway: 0, national: 1, state: 2, regional: 3 }
  roads.sort((a, b) => order[a.kind] - order[b.kind] || a.name.localeCompare(b.name) || a.line[0]! - b.line[0]! || a.line[1]! - b.line[1]!)
  return roads
}

// ---------------------------------------------------------------------------------------
// Towns
// ---------------------------------------------------------------------------------------

async function buildTowns(): Promise<Town[]> {
  const rows = await fetchLayer(QUERIES.towns)
  const byKey = new Map<string, Town>()
  for (const row of rows) {
    const at = pointOf(row)
    const state = STATE_BY_NUMBER[Number(row.properties.state)]
    let name = text(row.properties.town_name)
    if (!at || !state || !name || !inBox(at)) continue
    if (name === 'Kingston Se') name = 'Kingston SE'
    const town: Town = { name, state, at: [round(at[0], 4), round(at[1], 4)], people: Number(row.properties.population) || 0 }
    if (CAPITALS[name] === state) town.capital = true
    // The same town can be listed twice. Keep the bigger entry.
    const key = `${name}|${state}`
    const seen = byKey.get(key)
    if (!seen || seen.people < town.people) byKey.set(key, town)
  }
  return [...byKey.values()].sort((a, b) => b.people - a.people || a.name.localeCompare(b.name))
}

// ---------------------------------------------------------------------------------------
// Stops: rest areas, service centres and fuel stops
// ---------------------------------------------------------------------------------------

interface RoadSpot {
  name: string
  kind: RoadKind
}

/** A grid of points along every drawn road, about 150 metres apart, for "is this near a highway". */
function highwayGrid(pieces: RoadPiece[]): PointGrid<RoadSpot> {
  const grid = new PointGrid<RoadSpot>(0.02)
  for (const piece of pieces) {
    if (!piece.drawn) continue
    const spot = { name: piece.name, kind: piece.kind }
    for (let i = 1; i < piece.points.length; i++) {
      const a = piece.points[i - 1]!
      const b = piece.points[i]!
      const steps = Math.max(1, Math.ceil(distanceKm(a, b) / 0.15))
      for (let s = 0; s < steps; s++) grid.add([a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps], spot)
    }
  }
  return grid
}

/**
 * The nearest main road of any kind within "km": a highway drawn on the map, or one of the plainer
 * regional roads that are not drawn. It looks at every road, so it is only used for the few
 * stops that are not beside a drawn road.
 */
function nearestRoad(at: LonLat, boxed: { piece: RoadPiece; box: Area['box'] }[], km: number): { name: string; km: number } | null {
  const reach = km / 80
  let best: { name: string; km: number } | null = null
  for (const { piece, box } of boxed) {
    if (at[0] < box[0] - reach || at[0] > box[2] + reach || at[1] < box[1] - reach || at[1] > box[3] + reach) continue
    const hit = nearestOnLine(at, piece.points)
    if (hit && hit.km <= km && (!best || hit.km < best.km)) best = { name: piece.name, km: hit.km }
  }
  return best
}

function nswStops(rows: Feature[]): Stop[] {
  const stops: Stop[] = []
  for (const row of rows) {
    const p = row.properties
    const at = pointOf(row)
    if (!at) continue
    const yes = (field: string) => text(p[field]).toUpperCase() === 'TRUE'
    const no = (field: string) => text(p[field]).toUpperCase() === 'FALSE'
    const has: Facility[] = []
    const hasNot: Facility[] = []
    const flag = (facility: Facility, field: string) => {
      if (yes(field)) has.push(facility)
      else if (no(field)) hasNot.push(facility)
    }
    const bays = Number(text(p.vehicles_heavy)) || 0
    const type = text(p.type)
    if (bays > 0 || type === 'H' || type === 'B') has.push('trucks')
    else if (type === 'L') hasNot.push('trucks')
    flag('toilets', 'has_toilets')
    if (yes('has_toilets') && yes('has_disabled_toilet')) has.push('accessibleToilet')
    flag('lights', 'has_lighting')
    flag('shelter', 'has_shelter')
    flag('tables', 'has_picnic_table')
    flag('bins', 'has_litter_bins')
    flag('bbq', 'has_bbq')
    flag('food', 'food_available')
    flag('fuel', 'fuel_available')
    const serviceCentre = text(p.map_pin_type) === 'SC' || text(p.category) === 'SCT'
    const stop: Stop = {
      id: `nsw-${text(p.rest_area_number) || text(p.OBJECTID)}`,
      kind: serviceCentre ? 'services' : 'rest',
      at: [round(at[0], 5), round(at[1], 5)],
      state: 'NSW',
      has,
      from: 'tfnsw',
    }
    const name = text(p.rest_area_name).replace(/\s+/g, ' ')
    if (name) stop.name = name
    const road = tidyRoadName(text(p.road_name))
    if (road) stop.road = road
    if (hasNot.length > 0) stop.hasNot = hasNot
    if (bays > 0) stop.truckBays = bays
    stops.push(stop)
  }
  return stops
}

/** Rest stops on walking and cycling trails carry the same label as roadside rest areas. They are left out. */
const NOT_FOR_TRUCKS = /rail trail|bike|cycle|cycling|walking|bushwalk|hiking|canoe/i
const SERVICE_CENTRE_NAME = /service|roadhouse|road house|truck ?stop|travel|servo|express|fuel|petrol|centre|\b(bp|shell|caltex|ampol|united|mobil|puma|liberty)\b/i
const REST_NAME = /rest area|rest stop|parking bay|truck bay/i
/** A service centre is a big site. An outline smaller than this from corner to corner is a servo. */
const SERVICE_CENTRE_KM = 0.15
/** Which side of the road a name says it is on: "Seymour Northbound" -> "north", "Officer South Outbound" -> "out". */
function sideOf(name: string | undefined): string | undefined {
  return name
    ?.toLowerCase()
    .match(/\b(northbound|southbound|eastbound|westbound|inbound|outbound|north|south|east|west)\b/g)
    ?.at(-1)
    ?.replace('bound', '')
}

const OPEN_ALL_HOURS = /^(24\/7|((PH,)?Mo-Su )?00:00-24:00)$/

function osmStops(rows: Feature[], idPrefix: string, kind: (row: Feature) => Stop['kind'] | null): Omit<Stop, 'state'>[] {
  const stops: Omit<Stop, 'state'>[] = []
  for (const row of rows) {
    const p = row.properties
    const at = pointOf(row)
    const stopKind = kind(row)
    const access = text(p.access)
    if (!at || !stopKind || !inBox(at) || access === 'no' || access === 'private') continue
    const has: Facility[] = []
    const hasNot: Facility[] = []
    const hgv = text(p.hgv)
    if (hgv === 'yes' || hgv === 'designated') has.push('trucks')
    else if (hgv === 'no' || hgv === 'unsuitable') hasNot.push('trucks')
    if (text(p.amenity) === 'toilets') has.push('toilets')
    if (stopKind === 'fuel') has.push('fuel')
    if (OPEN_ALL_HOURS.test(text(p.opening_hours))) has.push('open24')
    const stop: Omit<Stop, 'state'> = { id: `osm-${idPrefix}${text(p.osm_id2)}`, kind: stopKind, at: [round(at[0], 5), round(at[1], 5)], has, from: 'osm' }
    const name = text(p.name).replace(/\s+/g, ' ')
    if (name) stop.name = name
    if (hasNot.length > 0) stop.hasNot = hasNot
    const brand = tidyBrand(text(p.brand) || (stopKind === 'fuel' ? text(p.operator) : ''))
    if (brand && stopKind !== 'rest') stop.brand = brand
    stops.push(stop)
  }
  return stops
}

async function buildStops(areas: Area[], pieces: RoadPiece[], towns: Town[]): Promise<{ stops: Stop[]; notes: string[] }> {
  const notes: string[] = []
  const roads = highwayGrid(pieces)
  const nsw = nswStops(await fetchLayer(QUERIES.nswRestAreas))
  const restKind = (row: Feature) => (text(row.properties.highway) === 'services' ? 'services' : 'rest')
  const restShapes = await fetchLayer(QUERIES.osmRestAreaShapes)
  const osmRest = [...osmStops(restShapes, 'w', restKind), ...osmStops(await fetchLayer(QUERIES.osmRestAreaPoints), 'n', restKind)]
  const siteSize = new Map(restShapes.map((row) => [`osm-w${text(row.properties.osm_id2)}`, acrossKm(row)]))
  // Fuel stops drawn as a point come first, so a servo drawn both ways keeps its fuller record.
  const osmFuel = [...osmStops(await fetchLayer(QUERIES.osmFuel), 'n', () => 'fuel'), ...osmStops(await fetchLayer(QUERIES.osmFuelShapes), 'w', () => 'fuel')]
  const fuelGrid = new PointGrid<true>(0.02)
  for (const fuel of osmFuel) fuelGrid.add(fuel.at, true)

  const kept: Stop[] = []
  const grid = new PointGrid<Stop>(0.02)
  const keep = (stop: Stop) => {
    kept.push(stop)
    grid.add(stop.at, stop)
  }
  nsw.forEach(keep)

  // The national list: rest stops in the other states. Many are on regional roads that the map
  // does not draw, so "beside a main road" here means any main road, drawn or not. One that the
  // list marks for trucks is kept wherever it is.
  const closedSpots = new PointGrid<true>(0.02)
  /** Where the national list has a service centre or roadhouse. "used" = a stop on the map already stands for it. */
  const centreSpots = new PointGrid<{ used: boolean }>(0.02)
  const everyRoad = pieces.map((piece) => ({ piece, box: boxOf(piece.points) }))
  if (USE_NATIONAL_REST_AREAS) {
    const national = nationalStops(await fetchLayer(QUERIES.nationalRestAreas))
    for (const spot of national.closed) closedSpots.add(spot, true)
    for (const spot of national.serviceCentres) centreSpots.add(spot, { used: false })
    let offRoad = 0
    let listed = 0
    for (const stop of national.stops) {
      if (!inBox(stop.at)) continue
      if (!stop.has.includes('trucks') && roads.near(stop.at, 0.6).length === 0 && !nearestRoad(stop.at, everyRoad, 0.6)) offRoad++
      else if (grid.near(stop.at, 0.1).some((hit) => hit.item.from === 'tfnsw')) listed++
      else keep(stop)
    }
    const c = national.counts
    notes.push(
      `National list of rest areas: ${c.rows} rows read. Left out: ${c.nsw} in New South Wales (Transport for NSW's list is used), ${c.services} service centres and roadhouses (OpenStreetMap's are used), ` +
        `${c.notRestStops} lookouts and camping areas, ${c.closed} closed or removed, ${c.unusable} unusable. ${c.sameSpot} were a second row for the same spot. ` +
        `Of the ${c.kept} rest stops left, ${offRoad} are not beside a main road and ${listed} are in the New South Wales list: ${c.kept - offRoad - listed} kept`,
    )
  }

  // OpenStreetMap rest areas and service centres: Australia only, beside a main road, and not
  // ones a government list already has. The "service centre" label is often put on a town servo
  // or another business by mistake. One is kept only if there is a fuel stop on the same site,
  // its name fits, and its outline is big enough or the national list has a service centre there.
  let outside = 0
  let doubled = 0
  let offRoad = 0
  let notACentre = 0
  let closed = 0
  for (const candidate of osmRest) {
    const state = areaOf(candidate.at, areas) as StateCode | 'OT' | null
    if (!state || state === 'OT') {
      outside++
      continue
    }
    if (roads.near(candidate.at, 0.6).length === 0 || NOT_FOR_TRUCKS.test(candidate.name ?? '')) {
      offRoad++
      continue
    }
    if (candidate.kind === 'rest' && closedSpots.near(candidate.at, 0.25).length > 0) {
      closed++
      continue
    }
    const inNationalList = centreSpots.near(candidate.at, 0.35)
    if (candidate.kind === 'services') {
      const hasFuel = fuelGrid.near(candidate.at, 0.35).length > 0
      const nameFits = !candidate.name || SERVICE_CENTRE_NAME.test(candidate.name)
      const bigEnough = (siteSize.get(candidate.id) ?? SERVICE_CENTRE_KM) >= SERVICE_CENTRE_KM || inNationalList.length > 0
      if (!hasFuel && REST_NAME.test(candidate.name ?? '')) candidate.kind = 'rest'
      else if (!hasFuel || !nameFits || !bigEnough) {
        notACentre++
        continue
      }
    }
    const services = candidate.kind === 'services'
    const alreadyListed = grid.near(candidate.at, services ? 0.4 : 0.25).some(({ item }) => {
      if (item.kind === 'fuel') return false
      if (!services) return true
      // The national list's stops on the map are never service centres, so one next door does not stand in for this one.
      if (item.from === 'national') return false
      // "Seymour Northbound" and "Seymour Southbound" are a pair, one each side of a freeway.
      const side = sideOf(candidate.name)
      const otherSide = sideOf(item.name)
      return !(item.kind === 'services' && side !== undefined && otherSide !== undefined && side !== otherSide)
    })
    if (alreadyListed) {
      doubled++
      continue
    }
    if (services) for (const spot of inNationalList) spot.item.used = true
    keep({ ...candidate, state })
  }
  notes.push(
    `OpenStreetMap rest areas and service centres: ${osmRest.length} read, ${outside} outside Australia, ${offRoad} not beside a main road, ` +
      `${notACentre} labelled "services" but not a service centre, ${doubled} already listed, ${closed} where the national list says the stop is closed`,
  )

  // Fuel stops: on a highway, in Australia. One at a service centre is folded into that centre.
  // One where the national list has a service centre or roadhouse is shown as a service centre.
  let offHighway = 0
  let folded = 0
  let centres = 0
  outside = 0
  doubled = 0
  for (const candidate of osmFuel) {
    const onRoad = roads.near(candidate.at, 0.35)[0]
    if (!onRoad) {
      offHighway++
      continue
    }
    const state = areaOf(candidate.at, areas) as StateCode | 'OT' | null
    if (!state || state === 'OT') {
      outside++
      continue
    }
    const centre = grid.near(candidate.at, 0.35).find((hit) => hit.item.kind === 'services')
    if (centre) {
      folded++
      if (!centre.item.has.includes('fuel')) centre.item.has.push('fuel')
      centre.item.hasNot = centre.item.hasNot?.filter((f) => f !== 'fuel')
      if (!centre.item.brand && candidate.brand) centre.item.brand = candidate.brand
      if (candidate.has.includes('open24') && !centre.item.has.includes('open24')) centre.item.has.push('open24')
      continue
    }
    // The same servo twice: two records within 80 metres, or an outline within 200 metres of a servo
    // with the same name or brand (a big site often has one roof for cars and one for trucks).
    const outline = candidate.id.startsWith('osm-w')
    const sameSign = (other: Stop) => (candidate.brand !== undefined && candidate.brand === other.brand) || (candidate.name !== undefined && candidate.name === other.name)
    if (grid.near(candidate.at, outline ? 0.2 : 0.08).some((hit) => hit.item.kind === 'fuel' && (hit.km <= 0.08 || sameSign(hit.item)))) {
      doubled++
      continue
    }
    const spot = centreSpots.near(candidate.at, 0.35).find((hit) => !hit.item.used)
    if (spot) {
      spot.item.used = true
      centres++
      keep({ ...candidate, kind: 'services', state })
    } else keep({ ...candidate, state })
  }
  notes.push(
    `OpenStreetMap fuel stops: ${osmFuel.length} read, ${offHighway} not on a highway, ${outside} outside Australia, ${folded} folded into a service centre, ${doubled} listed twice, ` +
      `${centres} shown as a service centre because the national list has one there`,
  )

  // The road each stop is on, and the nearest town.
  const townGrid = new PointGrid<Town>(0.5)
  for (const town of towns) if (town.people >= 200) townGrid.add(town.at, town)
  for (const stop of kept) {
    if (!stop.road) {
      const road = roads.near(stop.at, 0.35).find((hit) => hit.item.name)
      if (road) stop.road = road.item.name
      // A rest stop from the national list can be on a regional road that is not drawn.
      else if (stop.from === 'national') {
        const other = nearestRoad(stop.at, everyRoad, 0.35)
        if (other?.name) stop.road = other.name
      }
    }
    const town = townGrid.near(stop.at, 150)[0]
    if (town) stop.near = { town: town.item.name, km: Math.round(town.km), way: COMPASS[Math.round(bearingDeg(town.item.at, stop.at) / 45) % 8]! }
    if (stop.hasNot && stop.hasNot.length === 0) delete stop.hasNot
  }
  kept.sort((a, b) => a.id.localeCompare(b.id))
  return { stops: kept, notes }
}

// ---------------------------------------------------------------------------------------
// The lap of Australia
// ---------------------------------------------------------------------------------------

function buildLap(pieces: RoadPiece[], towns: Town[], land: number[][]): { lap: LapFile; notes: string[] } {
  const notes: string[] = []
  const network = new RoadNetwork()
  // Highways are preferred. A regional road is used only when it saves a good deal of distance.
  const slowness = (piece: RoadPiece) => (piece.kind === 'regional' ? (piece.drawn ? 1.2 : 1.6) : 1)
  for (const piece of pieces) network.add(piece.points, slowness(piece))
  // The source data has breaks of a few metres, and one of 250 metres at Ceduna that cuts the
  // Nullarbor off from the east. Breaks shorter than 300 metres are joined up.
  const before = network.islands()
  const bridges = network.bridgeGaps(0.3)
  const islands = network.islands()
  notes.push(
    `Road network: ${network.size} junctions. Small breaks joined up: ${bridges.betweenIslands} between separate parts, ${bridges.facingDeadEnds} between facing dead ends. ` +
      `${before.length} separate parts became ${islands.length}; the biggest has ${islands[0]} junctions`,
  )

  const places = LAP_STOPS.map((stop) => {
    if (stop.at) return { stop, at: stop.at as LonLat }
    const town = towns.find((x) => x.name === stop.name && x.state === stop.state)
    if (!town) throw new Error(`The lap town "${stop.name}" (${stop.state}) is not in the town data. Fix its name in scripts/map/lap-route.ts.`)
    return { stop, at: town.at as LonLat }
  })

  // Each town is tied to the nearest spot on a drawn road of the mainland network.
  // That spot becomes a junction, so a route can start and end there.
  const mainland = pieces.filter((piece) => piece.drawn && network.onMainland(piece.points[0]!)).map((piece) => ({ piece, box: boxOf(piece.points) }))
  const junctions = places.map(({ stop, at }) => {
    const reach = 0.4
    let best: { piece: RoadPiece; segment: number; spot: LonLat; km: number } | null = null
    for (const { piece, box } of mainland) {
      if (at[0] < box[0] - reach || at[0] > box[2] + reach || at[1] < box[1] - reach || at[1] > box[3] + reach) continue
      const hit = nearestOnLine(at, piece.points)
      if (hit && (!best || hit.km < best.km)) best = { piece, ...hit }
    }
    if (!best || best.km > 25) throw new Error(`No main road within 25 km of the lap town "${stop.name}".`)
    if (best.km > 5) notes.push(`CHECK: the lap town ${stop.name} is ${best.km.toFixed(1)} km from the nearest main road`)
    const { piece, segment, spot } = best
    network.add([...piece.points.slice(0, segment + 1), spot], slowness(piece))
    network.add([spot, ...piece.points.slice(segment + 1)], slowness(piece))
    const id = network.junctionAt(spot)
    if (id === undefined) throw new Error(`Could not tie the lap town "${stop.name}" to a road.`)
    return id
  })

  const lapTowns: LapTown[] = []
  let line: LonLat[] = []
  let km = 0
  for (let i = 0; i < places.length; i++) {
    const { stop } = places[i]!
    if (i > 0) {
      const leg = network.shortest(junctions[i - 1]!, junctions[i]!)
      if (!leg) throw new Error(`No road found from "${places[i - 1]!.stop.name}" to "${stop.name}".`)
      const crow = distanceKm(places[i - 1]!.at, places[i]!.at)
      if (leg.km > crow * 1.6 + 30) notes.push(`CHECK: ${places[i - 1]!.stop.name} to ${stop.name} is ${Math.round(leg.km)} km by road but ${Math.round(crow)} km in a straight line`)
      line = line.length === 0 ? leg.points : line.concat(leg.points.slice(1))
      km += leg.km
    }
    // The last stop is the start again, so it is not listed twice.
    if (i < places.length - 1) {
      const town: LapTown = { name: stop.name, state: stop.state, km: Math.round(km), at: [round(places[i]!.at[0], 4), round(places[i]!.at[1], 4)] }
      if (stop.capital) town.capital = true
      lapTowns.push(town)
    }
  }
  const smooth = smoothLine(line, 0.002)
  notes.push(`Lap: ${Math.round(km)} km through ${lapTowns.length} towns; the line has ${smooth.length} points`)
  return { lap: { version: 1, built, km: Math.round(km), line: packLine(smooth), towns: lapTowns, land }, notes }
}

// ---------------------------------------------------------------------------------------

const CREDITS: CreditsFile = {
  version: 1,
  built,
  credits: [
    {
      id: 'roads',
      what: 'Highways and main roads',
      by: 'Geoscience Australia, Digital Atlas of Australia (National Roads). Incorporates or developed using Geoscape Roads © Geoscape Australia.',
      licence: 'Creative Commons Attribution 4.0 International',
      link: 'https://digital.atlas.gov.au/',
    },
    {
      id: 'boundaries',
      what: 'Coast, state borders and towns',
      by: 'Incorporates or developed using Administrative Boundaries © Geoscape Australia, licensed by the Commonwealth of Australia.',
      licence: 'Creative Commons Attribution 4.0 International',
      link: 'https://digital.atlas.gov.au/',
    },
    {
      id: 'tfnsw',
      what: 'Rest areas in New South Wales',
      by: '© State of New South Wales (Transport for NSW), NSW Rest Areas.',
      licence: 'Creative Commons Attribution',
      link: 'https://opendata.transport.nsw.gov.au/',
    },
    {
      id: 'national',
      what: 'Rest areas in the other states and the Northern Territory',
      by: 'National Formal Rest Areas, from the National Freight Data Hub (Australian Government). Source: State and Territories of the Commonwealth of Australia.',
      licence: 'None is written on the list. Re-use is to be confirmed with the Hub before launch.',
      link: 'https://data.gov.au/data/dataset/national-formal-rest-areas',
    },
    {
      id: 'osm',
      what: 'Other rest areas, service centres and fuel stops',
      by: '© OpenStreetMap contributors.',
      licence: 'Open Database Licence (ODbL) 1.0',
      link: 'https://www.openstreetmap.org/copyright',
    },
  ],
}

async function save(name: string, data: unknown) {
  const file = path.join(OUT, name)
  const json = JSON.stringify(data)
  await writeFile(file, json)
  console.log(`  wrote public/map/${name}  (${(json.length / 1024).toFixed(0)} KB)`)
}

async function main() {
  await mkdir(OUT, { recursive: true })
  console.log('Reading open data (kept in .cache/map)...')
  const { areas, land, rough } = await buildLand()
  const pieces = await readRoads()
  const mends = mendBreaks(pieces)
  pieces.push(...mends)
  const towns = await buildTowns()
  const roads = buildRoads(pieces)
  const { stops, notes: stopNotes } = await buildStops(areas, pieces, towns)
  const { lap, notes: lapNotes } = buildLap(pieces, towns, rough)

  console.log('\nWriting the map files...')
  const base: BaseMapFile = { version: 1, built, land, roads, towns }
  const stopsFile: StopsFile = { version: 1, built, stops }
  await save('base.json', base)
  await save('stops.json', stopsFile)
  await save('lap.json', lap)
  await save('credits.json', { ...CREDITS, credits: CREDITS.credits.filter((credit) => credit.id !== 'national' || USE_NATIONAL_REST_AREAS) } satisfies CreditsFile)

  const count = (test: (stop: Stop) => boolean) => stops.filter(test).length
  console.log('\nWhat is in them:')
  console.log(`  land: ${land.length} pieces; roads: ${roads.length} lines; towns: ${towns.length}`)
  console.log(`  stops: ${stops.length} = ${count((s) => s.kind === 'rest')} rest areas + ${count((s) => s.kind === 'services')} service centres + ${count((s) => s.kind === 'fuel')} fuel stops`)
  console.log(`  stops that list truck parking: ${count((s) => s.has.includes('trucks'))}; with toilets: ${count((s) => s.has.includes('toilets'))}`)
  for (const state of ['NSW', 'VIC', 'QLD', 'SA', 'WA', 'TAS', 'NT', 'ACT']) {
    const inState = (s: Stop) => s.state === state
    console.log(`    ${state}: ${count(inState)} = ${count((s) => inState(s) && s.kind === 'rest')} rest areas (${count((s) => inState(s) && s.has.includes('trucks'))} list truck parking) + ${count((s) => inState(s) && s.kind === 'services')} service centres + ${count((s) => inState(s) && s.kind === 'fuel')} fuel stops`)
  }
  console.log(`  by source: ${['tfnsw', 'national', 'osm'].map((from) => `${from} ${count((s) => s.from === from)}`).join(', ')}`)
  console.log(`  holes in named roads mended with a straight link: ${mends.filter((m) => m.drawn).length}`)
  for (const note of [...stopNotes, ...lapNotes]) console.log(`  ${note}`)
}

await main()
