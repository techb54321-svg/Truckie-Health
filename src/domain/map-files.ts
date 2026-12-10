/**
 * The shape of the map files in public/map. They are made by "npm run map:data"
 * (scripts/build-map-data.ts) from open data, and read by the Stops screen.
 * Lines are stored "packed": see packLine in geo.ts.
 */

export const STATES = ['NSW', 'VIC', 'QLD', 'SA', 'WA', 'TAS', 'NT', 'ACT'] as const
export type StateCode = (typeof STATES)[number]

/**
 * motorway = freeway or motorway; national = a numbered national route; state = any other
 * state highway; regional = a signposted regional road (only drawn when the map is zoomed in).
 */
export const ROAD_KINDS = ['motorway', 'national', 'state', 'regional'] as const
export type RoadKind = (typeof ROAD_KINDS)[number]

export interface BaseMapFile {
  version: 1
  /** The day the data was fetched, as YYYY-MM-DD. */
  built: string
  /** Land, one entry for each piece of a state: the outside edge first, then any holes. */
  land: { state: StateCode | 'OT'; rings: number[][] }[]
  roads: { kind: RoadKind; name: string; route: string; line: number[] }[]
  towns: Town[]
}

export interface Town {
  name: string
  state: StateCode
  at: [lon: number, lat: number]
  /** People living there, from the source data. Used to choose which names show first. */
  people: number
  /** A state or territory capital. */
  capital?: true
}

/**
 * rest     = a rest area, stopping bay or truck parking bay beside the road
 * services = a service centre: fuel, food and toilets on one site
 * fuel     = a fuel stop (servo or roadhouse)
 */
export const STOP_KINDS = ['rest', 'services', 'fuel'] as const
export type StopKind = (typeof STOP_KINDS)[number]

/** Things a stop can have. "trucks" means the source says heavy vehicles can use it. */
export const FACILITIES = ['trucks', 'toilets', 'accessibleToilet', 'lights', 'shelter', 'tables', 'bins', 'bbq', 'food', 'fuel', 'open24'] as const
export type Facility = (typeof FACILITIES)[number]

/** Where a stop's details came from. The licence for each is in public/map/credits.json. */
export const STOP_SOURCES = ['tfnsw', 'national', 'osm'] as const
export type StopSource = (typeof STOP_SOURCES)[number]

export const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const
export type Compass = (typeof COMPASS)[number]

export interface Stop {
  id: string
  kind: StopKind
  at: [lon: number, lat: number]
  state: StateCode
  /** The stop's own name, when the source has one. */
  name?: string
  /** The road it is on, when known. */
  road?: string
  /** The nearest town, how far away it is in a straight line, and which way the stop lies from it. */
  near?: { town: string; km: number; way: Compass }
  /** What the source says the stop has. */
  has: Facility[]
  /** What the source says the stop does not have. Anything in neither list is unknown. */
  hasNot?: Facility[]
  /** Parking bays for heavy vehicles, when the source counts them. */
  truckBays?: number
  /** The fuel brand, when the source has one. Used to find the matching page in the food guide. */
  brand?: string
  from: StopSource
}

export interface StopsFile {
  version: 1
  built: string
  stops: Stop[]
}

export interface LapTown {
  name: string
  state: StateCode
  /** Kilometres from the start of the lap, along the road. */
  km: number
  at: [lon: number, lat: number]
  capital?: true
}

export interface LapFile {
  version: 1
  built: string
  /** The length of the whole lap, in kilometres of real road. */
  km: number
  /** The route, packed. Its first and last points are the same place. */
  line: number[]
  /** Towns on the way, in driving order. The first one is the start. */
  towns: LapTown[]
  /** A rough outline of the country (packed rings), for drawing the small lap picture. */
  land: number[][]
}

export interface MapCredit {
  id: string
  /** What the data is. */
  what: string
  /** Who made it. Shown in the app. */
  by: string
  licence: string
  /** Where to read more. */
  link: string
}

export interface CreditsFile {
  version: 1
  built: string
  credits: MapCredit[]
}
