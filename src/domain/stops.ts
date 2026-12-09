/**
 * Finding and describing stops on the map.
 * Pure functions: nothing here touches the network, the phone's location or storage.
 */
import { bearingDeg, distanceKm, type LonLat } from './geo.ts'
import { COMPASS, FACILITIES, type Compass, type Facility, type Stop, type Town } from './map-files.ts'

/** The "must have" switches on the Stops screen. */
export const NEEDS = ['trucks', 'toilets', 'food', 'fuel'] as const satisfies readonly Facility[]
export type Need = (typeof NEEDS)[number]

/** Does the stop have everything asked for? Only what the source says it has counts: "not known" is a no. */
export function hasAll(stop: Stop, needs: readonly Facility[]): boolean {
  return needs.every((need) => stop.has.includes(need))
}

/** Which way "to" lies from "from", as one of eight compass points. */
export function compassFrom(from: LonLat, to: LonLat): Compass {
  return COMPASS[Math.round(bearingDeg(from, to) / 45) % 8]!
}

export interface NearStop {
  stop: Stop
  /** Straight-line distance. The drive is always a little longer. */
  km: number
  way: Compass
}

/** The stops closest to a place, nearest first. */
export function nearestStops(stops: readonly Stop[], from: LonLat, limit: number, withinKm = 500): NearStop[] {
  const near: NearStop[] = []
  for (const stop of stops) {
    // A quick first cut in degrees, so the slower distance sum is only done for stops that could be close enough.
    if (Math.abs(stop.at[1] - from[1]) > withinKm / 110) continue
    const km = distanceKm(from, stop.at)
    if (km <= withinKm) near.push({ stop, km, way: compassFrom(from, stop.at) })
  }
  near.sort((a, b) => a.km - b.km)
  return near.slice(0, limit)
}

export interface FacilityFacts {
  /** The source says the stop has these. */
  has: Facility[]
  /** The source says the stop does not have these. */
  hasNot: Facility[]
  /** The source does not say either way about these two, the ones drivers ask about most. */
  notKnown: Facility[]
}

/** What is known about a stop, in the same order every time. */
export function facilityFacts(stop: Stop): FacilityFacts {
  const has = FACILITIES.filter((f) => stop.has.includes(f))
  const hasNot = FACILITIES.filter((f) => stop.hasNot?.includes(f) && !stop.has.includes(f))
  const notKnown = (['trucks', 'toilets'] as const).filter((f) => !has.includes(f) && !hasNot.includes(f))
  return { has, hasNot, notKnown }
}

function plain(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Towns whose name starts with, or has in it, what was typed. Bigger towns first. */
export function searchTowns(towns: readonly Town[], query: string, limit = 6): Town[] {
  const typed = plain(query)
  if (typed.length < 2) return []
  const starts: Town[] = []
  const inside: Town[] = []
  for (const town of towns) {
    const name = plain(town.name)
    if (name.startsWith(typed)) starts.push(town)
    else if (name.includes(typed)) inside.push(town)
  }
  const bySize = (a: Town, b: Town) => b.people - a.people || a.name.localeCompare(b.name)
  return [...starts.sort(bySize), ...inside.sort(bySize)].slice(0, limit)
}

export type Platform = 'android' | 'ios' | 'other'

/** Which kind of phone this is, from what the browser says about itself. Only used to pick the right maps link. */
export function platformOf(userAgent: string): Platform {
  if (/android/i.test(userAgent)) return 'android'
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios'
  return 'other'
}

/**
 * A link that hands a place over to a maps app, so the driver can get directions there.
 * Android opens the phone's own maps app. An iPhone opens Apple Maps. Anything else opens OpenStreetMap.
 */
export function mapsLink(at: LonLat, platform: Platform, label: string): string {
  const lat = at[1].toFixed(5)
  const lon = at[0].toFixed(5)
  const name = encodeURIComponent(label)
  if (platform === 'android') return `geo:${lat},${lon}?q=${lat},${lon}(${name})`
  if (platform === 'ios') return `https://maps.apple.com/?ll=${lat},${lon}&q=${name}`
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=15/${lat}/${lon}`
}

/** "12 km" for most distances, "800 m" under a kilometre. Returns the number, and whether it is in kilometres or metres. */
export function roundDistance(km: number): { value: number; measuredIn: 'km' | 'm' } {
  if (km < 1) return { value: Math.max(50, Math.round((km * 1000) / 50) * 50), measuredIn: 'm' }
  if (km < 10) return { value: Math.round(km * 10) / 10, measuredIn: 'km' }
  return { value: Math.round(km), measuredIn: 'km' }
}

/** The edges of the map: mainland Australia and Tasmania, with a little sea around them. */
export const AUSTRALIA_BOX = { west: 112, south: -44.5, east: 154.5, north: -9 } as const

export function inAustralia(at: LonLat): boolean {
  return at[0] >= AUSTRALIA_BOX.west && at[0] <= AUSTRALIA_BOX.east && at[1] >= AUSTRALIA_BOX.south && at[1] <= AUSTRALIA_BOX.north
}

/** Halfway between two places (near enough, for places a short drive apart). */
export function halfway(a: LonLat, b: LonLat): LonLat {
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
}

/**
 * How far to zoom the map so two places this far apart both fit comfortably on a phone screen.
 * Each zoom level doubles the detail. The answer is kept between "a whole state" and "one town".
 */
export function zoomToShow(km: number, latitude: number): number {
  // At zoom 0 one screen pixel is about 78 km wide at the equator, and less towards the poles.
  const kmPerPixelAtZoom0 = 78.27 * Math.cos((latitude * Math.PI) / 180)
  // Aim for the two places to sit about 120 pixels apart.
  const zoom = Math.log2((kmPerPixelAtZoom0 * 120) / Math.max(km, 0.2))
  return Math.min(12, Math.max(5, Math.round(zoom * 10) / 10))
}
