/**
 * Small geography helpers for the map: distances, and a compact way to store lines.
 * Pure functions: nothing here touches the network, the phone's location or storage.
 */

/** A point as [longitude, latitude], in degrees. */
export type LonLat = readonly [lon: number, lat: number]

const EARTH_RADIUS_KM = 6371.0088
const toRad = (deg: number) => (deg * Math.PI) / 180
const toDeg = (rad: number) => (rad * 180) / Math.PI

/** Straight-line ("as the crow flies") distance between two points, in kilometres. */
export function distanceKm(a: LonLat, b: LonLat): number {
  const dLat = toRad(b[1] - a[1])
  const dLon = toRad(b[0] - a[0])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** The compass direction from a to b, in degrees: 0 is north, 90 is east. */
export function bearingDeg(a: LonLat, b: LonLat): number {
  const y = Math.sin(toRad(b[0] - a[0])) * Math.cos(toRad(b[1]))
  const x = Math.cos(toRad(a[1])) * Math.sin(toRad(b[1])) - Math.sin(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.cos(toRad(b[0] - a[0]))
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

/** The length of a line, in kilometres. */
export function lineLengthKm(points: readonly LonLat[]): number {
  let total = 0
  for (let i = 1; i < points.length; i++) total += distanceKm(points[i - 1]!, points[i]!)
  return total
}

/**
 * The map files store each line as whole numbers: the first point, then the step to each
 * next point, in ten-thousandths of a degree (about 11 metres). This keeps the files small.
 */
export const PACK_SCALE = 10_000

export function packLine(points: readonly LonLat[]): number[] {
  const out: number[] = []
  let px = 0
  let py = 0
  for (const [lon, lat] of points) {
    const x = Math.round(lon * PACK_SCALE)
    const y = Math.round(lat * PACK_SCALE)
    // Two points that round to the same spot add nothing.
    if (out.length > 0 && x === px && y === py) continue
    out.push(x - px, y - py)
    px = x
    py = y
  }
  return out
}

export function unpackLine(packed: readonly number[]): LonLat[] {
  const out: LonLat[] = []
  let x = 0
  let y = 0
  for (let i = 0; i + 1 < packed.length; i += 2) {
    x += packed[i]!
    y += packed[i + 1]!
    out.push([x / PACK_SCALE, y / PACK_SCALE])
  }
  return out
}

export interface PlaceOnLine {
  point: LonLat
  /** Which way the line is heading at that point, in compass degrees. */
  bearing: number
}

/** The point a given share of the way along a line. 0 is the start, 1 is the end. */
export function pointAlongLine(points: readonly LonLat[], share: number): PlaceOnLine | null {
  const first = points[0]
  if (!first) return null
  if (points.length === 1) return { point: first, bearing: 0 }
  const lengths: number[] = []
  let total = 0
  for (let i = 1; i < points.length; i++) {
    const d = distanceKm(points[i - 1]!, points[i]!)
    lengths.push(d)
    total += d
  }
  let target = Math.min(1, Math.max(0, share)) * total
  for (let i = 0; i < lengths.length; i++) {
    const d = lengths[i]!
    const a = points[i]!
    const b = points[i + 1]!
    if (target <= d || i === lengths.length - 1) {
      const t = d === 0 ? 0 : Math.min(1, target / d)
      return { point: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], bearing: bearingDeg(a, b) }
    }
    target -= d
  }
  return null
}

/** The first part of a line, up to a given share of its length. 0 gives just the start, 1 gives the whole line. */
export function lineUpTo(points: readonly LonLat[], share: number): LonLat[] {
  const first = points[0]
  if (!first) return []
  const wanted = Math.min(1, Math.max(0, share)) * lineLengthKm(points)
  const out: LonLat[] = [first]
  let done = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!
    const b = points[i]!
    const d = distanceKm(a, b)
    if (done + d >= wanted) {
      const t = d === 0 ? 0 : (wanted - done) / d
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
      return out
    }
    out.push(b)
    done += d
  }
  return out
}
