/** Shape helpers for the map data script: smoothing lines, joining road pieces, and "which state is this point in". */
import { distanceKm, type LonLat } from '../../src/domain/geo.ts'

/**
 * Smooths a line by dropping points that sit within "tolerance" degrees of the straight
 * path between their neighbours (the Douglas-Peucker method). The two ends always stay.
 */
export function smoothLine(points: readonly LonLat[], tolerance: number): LonLat[] {
  if (points.length <= 2) return points.slice()
  // East-west degrees are shorter than north-south ones away from the equator.
  const squeeze = Math.cos((points[0]![1] * Math.PI) / 180)
  const keep = new Uint8Array(points.length)
  keep[0] = 1
  keep[points.length - 1] = 1
  const limit = tolerance * tolerance
  const todo: [number, number][] = [[0, points.length - 1]]
  while (todo.length > 0) {
    const [a, b] = todo.pop()!
    const ax = points[a]![0] * squeeze
    const ay = points[a]![1]
    const dx = points[b]![0] * squeeze - ax
    const dy = points[b]![1] - ay
    const length = dx * dx + dy * dy
    let worst = 0
    let worstAt = -1
    for (let i = a + 1; i < b; i++) {
      const px = points[i]![0] * squeeze - ax
      const py = points[i]![1] - ay
      const t = length === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / length))
      const gap = (px - t * dx) ** 2 + (py - t * dy) ** 2
      if (gap > worst) {
        worst = gap
        worstAt = i
      }
    }
    if (worst > limit && worstAt > 0) {
      keep[worstAt] = 1
      todo.push([a, worstAt], [worstAt, b])
    }
  }
  return points.filter((_, i) => keep[i] === 1)
}

/** The nearest spot on a line to a point: which stretch of the line it is on, the spot itself, and how far away it is. */
export function nearestOnLine(point: LonLat, line: readonly LonLat[]): { segment: number; spot: LonLat; km: number } | null {
  if (line.length === 0) return null
  // East-west degrees are shorter than north-south ones away from the equator.
  const squeeze = Math.cos((point[1] * Math.PI) / 180)
  const px = point[0] * squeeze
  const py = point[1]
  let best = Infinity
  let segment = 0
  let spot: LonLat = line[0]!
  for (let i = 0; i < Math.max(1, line.length - 1); i++) {
    const a = line[i]!
    const b = line[i + 1] ?? a
    const ax = a[0] * squeeze
    const dx = b[0] * squeeze - ax
    const dy = b[1] - a[1]
    const length = dx * dx + dy * dy
    const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - a[1]) * dy) / length))
    const gap = (px - ax - t * dx) ** 2 + (py - a[1] - t * dy) ** 2
    if (gap < best) {
      best = gap
      segment = i
      spot = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    }
  }
  return { segment, spot, km: distanceKm(point, spot) }
}

/** A stable name for a spot, so two pieces that end at the same place can be matched. */
export const spotKey = (p: LonLat) => `${p[0].toFixed(5)},${p[1].toFixed(5)}`

export interface Piece {
  /** Pieces are only joined to others with the same key (same road name, number and class). */
  key: string
  points: LonLat[]
}

/** Joins short pieces of the same road, end to end, into long lines. It never joins at a fork. */
export function joinPieces(pieces: readonly Piece[]): Piece[] {
  const meeting = new Map<string, number[]>()
  const note = (key: string, index: number) => {
    const list = meeting.get(key)
    if (list) list.push(index)
    else meeting.set(key, [index])
  }
  pieces.forEach((piece, index) => {
    const first = piece.points[0]
    const last = piece.points.at(-1)
    if (!first || !last) return
    note(`${piece.key}|${spotKey(first)}`, index)
    note(`${piece.key}|${spotKey(last)}`, index)
  })
  const used = new Uint8Array(pieces.length)
  const out: Piece[] = []
  pieces.forEach((start, index) => {
    if (used[index] === 1 || start.points.length < 2) return
    used[index] = 1
    const parts: LonLat[][] = [start.points]
    for (const side of ['tail', 'head'] as const) {
      for (;;) {
        const end = side === 'tail' ? parts.at(-1)!.at(-1)! : parts[0]![0]!
        const here = meeting.get(`${start.key}|${spotKey(end)}`) ?? []
        const free = here.filter((i) => used[i] !== 1)
        // Exactly two pieces of this road meet here, and one of them is still free: join it.
        if (here.length !== 2 || free.length !== 1) break
        const next = pieces[free[0]!]!
        used[free[0]!] = 1
        const startsHere = spotKey(next.points[0]!) === spotKey(end)
        if (side === 'tail') parts.push(startsHere ? next.points : next.points.slice().reverse())
        else parts.unshift(startsHere ? next.points.slice().reverse() : next.points)
      }
    }
    const line: LonLat[] = []
    for (const part of parts) for (const point of part) if (line.length === 0 || spotKey(line.at(-1)!) !== spotKey(point)) line.push(point)
    out.push({ key: start.key, points: line })
  })
  return out
}

export interface Area {
  code: string
  /** The outside edge first, then any holes. */
  rings: LonLat[][]
  box: [minLon: number, minLat: number, maxLon: number, maxLat: number]
}

export function boxOf(points: readonly LonLat[]): Area['box'] {
  let minLon = Infinity
  let minLat = Infinity
  let maxLon = -Infinity
  let maxLat = -Infinity
  for (const [lon, lat] of points) {
    if (lon < minLon) minLon = lon
    if (lon > maxLon) maxLon = lon
    if (lat < minLat) minLat = lat
    if (lat > maxLat) maxLat = lat
  }
  return [minLon, minLat, maxLon, maxLat]
}

function insideRing(point: LonLat, ring: readonly LonLat[]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!
    const b = ring[j]!
    if (a[1] > point[1] !== b[1] > point[1] && point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside
  }
  return inside
}

function nearRingKm(point: LonLat, ring: readonly LonLat[]): number {
  let best = Infinity
  for (const vertex of ring) {
    // A quick first cut in degrees, so the slower distance sum is only done for close points.
    if (Math.abs(vertex[0] - point[0]) > 0.2 || Math.abs(vertex[1] - point[1]) > 0.2) continue
    const d = distanceKm(point, vertex)
    if (d < best) best = d
  }
  return best
}

/**
 * Which area (state) a point is in. The outlines are smoothed, so a point right on the
 * coast can fall just outside: it is then given to the nearest outline within "slackKm".
 */
export function areaOf(point: LonLat, areas: readonly Area[], slackKm = 4): string | null {
  for (const area of areas) {
    const [minLon, minLat, maxLon, maxLat] = area.box
    if (point[0] < minLon || point[0] > maxLon || point[1] < minLat || point[1] > maxLat) continue
    if (insideRing(point, area.rings[0]!) && !area.rings.slice(1).some((hole) => insideRing(point, hole))) return area.code
  }
  let best: string | null = null
  let bestKm = slackKm
  for (const area of areas) {
    const [minLon, minLat, maxLon, maxLat] = area.box
    if (point[0] < minLon - 0.1 || point[0] > maxLon + 0.1 || point[1] < minLat - 0.1 || point[1] > maxLat + 0.1) continue
    const d = nearRingKm(point, area.rings[0]!)
    if (d < bestKm) {
      bestKm = d
      best = area.code
    }
  }
  return best
}

/** A grid for quick "what is near here" questions over many points. */
export class PointGrid<T> {
  private cells = new Map<string, { point: LonLat; item: T }[]>()
  constructor(private readonly cellDegrees = 0.05) {}
  private key(x: number, y: number) {
    return `${x}:${y}`
  }
  add(point: LonLat, item: T) {
    const key = this.key(Math.floor(point[0] / this.cellDegrees), Math.floor(point[1] / this.cellDegrees))
    const cell = this.cells.get(key)
    if (cell) cell.push({ point, item })
    else this.cells.set(key, [{ point, item }])
  }
  /** Everything within "km" of the point, nearest first. */
  near(point: LonLat, km: number): { item: T; km: number }[] {
    const reach = Math.ceil(km / 111 / this.cellDegrees / Math.cos((point[1] * Math.PI) / 180)) + 1
    const cx = Math.floor(point[0] / this.cellDegrees)
    const cy = Math.floor(point[1] / this.cellDegrees)
    const out: { item: T; km: number }[] = []
    for (let x = cx - reach; x <= cx + reach; x++) {
      for (let y = cy - reach; y <= cy + reach; y++) {
        for (const entry of this.cells.get(this.key(x, y)) ?? []) {
          const d = distanceKm(point, entry.point)
          if (d <= km) out.push({ item: entry.item, km: d })
        }
      }
    }
    return out.sort((a, b) => a.km - b.km)
  }
}
