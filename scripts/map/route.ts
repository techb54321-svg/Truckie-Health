/** Finds the shortest way along the highway network between two places. Used to draw the lap of Australia. */
import { lineLengthKm, type LonLat } from '../../src/domain/geo.ts'
import { PointGrid, spotKey } from './geometry.ts'

interface Edge {
  to: number
  /** Real length. */
  km: number
  /** Length used when choosing a route: longer than real for minor roads, so highways are preferred. */
  cost: number
  points: LonLat[]
}

export class RoadNetwork {
  private ids = new Map<string, number>()
  private spots: LonLat[] = []
  private edges: Edge[][] = []
  private grid = new PointGrid<number>(0.25)

  private node(point: LonLat): number {
    const key = spotKey(point)
    let id = this.ids.get(key)
    if (id === undefined) {
      id = this.spots.length
      this.ids.set(key, id)
      this.spots.push(point)
      this.edges.push([])
      this.grid.add(point, id)
    }
    return id
  }

  /**
   * Adds a piece of road. It can be driven both ways.
   * "slowness" above 1 makes route-finding avoid the piece unless it saves a lot (used for minor roads).
   */
  add(points: LonLat[], slowness = 1) {
    if (points.length < 2) return
    const a = this.node(points[0]!)
    const b = this.node(points.at(-1)!)
    if (a === b) return
    const km = lineLengthKm(points)
    this.edges[a]!.push({ to: b, km, cost: km * slowness, points })
    this.edges[b]!.push({ to: a, km, cost: km * slowness, points: points.slice().reverse() })
    this.part = null
  }

  get size() {
    return this.spots.length
  }

  /** Which separate "island" of road each junction is on, and how big each island is. Worked out once. */
  private part: { of: Int32Array; sizes: number[]; biggest: number } | null = null

  private parts() {
    if (this.part) return this.part
    const of = new Int32Array(this.spots.length).fill(-1)
    const sizes: number[] = []
    for (let start = 0; start < this.spots.length; start++) {
      if (of[start] !== -1) continue
      let size = 0
      const todo = [start]
      of[start] = sizes.length
      while (todo.length > 0) {
        const at = todo.pop()!
        size++
        for (const edge of this.edges[at]!) {
          if (of[edge.to] === -1) {
            of[edge.to] = sizes.length
            todo.push(edge.to)
          }
        }
      }
      sizes.push(size)
    }
    let biggest = 0
    sizes.forEach((size, index) => {
      if (size > sizes[biggest]!) biggest = index
    })
    this.part = { of, sizes, biggest }
    return this.part
  }

  /** Can you drive from one junction to another in under "limitKm"? Only looks close by, so it is quick. */
  private within(from: number, to: number, limitKm: number): boolean {
    const best = new Map<number, number>([[from, 0]])
    const todo: [number, number][] = [[0, from]]
    while (todo.length > 0) {
      let pick = 0
      for (let i = 1; i < todo.length; i++) if (todo[i]![0] < todo[pick]![0]) pick = i
      const [km, at] = todo.splice(pick, 1)[0]!
      if (at === to) return true
      if (km > (best.get(at) ?? Infinity)) continue
      for (const edge of this.edges[at]!) {
        const next = km + edge.km
        if (next > limitKm || next >= (best.get(edge.to) ?? Infinity)) continue
        best.set(edge.to, next)
        todo.push([next, edge.to])
      }
    }
    return false
  }

  private link(a: number, b: number, km: number) {
    this.edges[a]!.push({ to: b, km, cost: km, points: [this.spots[a]!, this.spots[b]!] })
    this.edges[b]!.push({ to: a, km, cost: km, points: [this.spots[b]!, this.spots[a]!] })
    this.part = null
  }

  /**
   * Mends small breaks in the source data with short straight links, in two passes:
   *   1. a dead end within "withinKm" of a junction on a different island of road;
   *   2. two dead ends within "withinKm" of each other that are more than 3 km apart by road.
   * Returns how many links each pass added.
   */
  bridgeGaps(withinKm: number): { betweenIslands: number; facingDeadEnds: number } {
    // A finer grid than the one used for towns, so busy city areas stay quick.
    const { of } = this.parts()
    const fine = new PointGrid<number>(0.01)
    this.spots.forEach((spot, id) => fine.add(spot, id))
    let betweenIslands = 0
    for (let id = 0; id < this.spots.length; id++) {
      if (this.edges[id]!.length !== 1) continue
      const hit = fine.near(this.spots[id]!, withinKm).find((near) => of[near.item] !== of[id])
      if (!hit) continue
      this.link(id, hit.item, hit.km)
      betweenIslands++
    }
    const deadEnds = new PointGrid<number>(0.01)
    this.spots.forEach((spot, id) => {
      if (this.edges[id]!.length === 1) deadEnds.add(spot, id)
    })
    let facingDeadEnds = 0
    for (let id = 0; id < this.spots.length; id++) {
      if (this.edges[id]!.length !== 1) continue
      for (const hit of deadEnds.near(this.spots[id]!, withinKm)) {
        if (hit.item <= id || this.edges[hit.item]!.length !== 1 || this.within(id, hit.item, 3)) continue
        this.link(id, hit.item, hit.km)
        facingDeadEnds++
        break
      }
    }
    return { betweenIslands, facingDeadEnds }
  }

  /** Is this spot a junction on the biggest island (the mainland network)? */
  onMainland(point: LonLat): boolean {
    const id = this.ids.get(spotKey(point))
    const { of, biggest } = this.parts()
    return id !== undefined && of[id] === biggest
  }

  /** The junction at a spot, if there is one. */
  junctionAt(point: LonLat): number | undefined {
    return this.ids.get(spotKey(point))
  }

  /** Sizes of the separate "islands" of road, biggest first. One big island means the network joins up. */
  islands(): number[] {
    return this.parts().sizes.slice().sort((x, y) => y - x)
  }

  /** The junctions near a place that are on the biggest island (the mainland network), nearest first. */
  nearest(point: LonLat, withinKm: number): { id: number; km: number }[] {
    const { of, biggest } = this.parts()
    return this.grid
      .near(point, withinKm)
      .filter((hit) => of[hit.item] === biggest)
      .map((hit) => ({ id: hit.item, km: hit.km }))
  }

  /** The shortest drive from one junction to another, or null if they do not join up. */
  shortest(from: number, to: number): { km: number; points: LonLat[] } | null {
    const best = new Float64Array(this.spots.length).fill(Infinity)
    const cameFrom = new Int32Array(this.spots.length).fill(-1)
    const cameBy: (Edge | null)[] = new Array<Edge | null>(this.spots.length).fill(null)
    // A small "nearest first" queue.
    const heap: [number, number][] = [[0, from]]
    best[from] = 0
    const push = (item: [number, number]) => {
      heap.push(item)
      let i = heap.length - 1
      while (i > 0) {
        const parent = (i - 1) >> 1
        if (heap[parent]![0] <= heap[i]![0]) break
        ;[heap[parent], heap[i]] = [heap[i]!, heap[parent]!]
        i = parent
      }
    }
    const pop = (): [number, number] => {
      const top = heap[0]!
      const last = heap.pop()!
      if (heap.length > 0) {
        heap[0] = last
        let i = 0
        for (;;) {
          const left = 2 * i + 1
          const right = left + 1
          let small = i
          if (left < heap.length && heap[left]![0] < heap[small]![0]) small = left
          if (right < heap.length && heap[right]![0] < heap[small]![0]) small = right
          if (small === i) break
          ;[heap[small], heap[i]] = [heap[i]!, heap[small]!]
          i = small
        }
      }
      return top
    }
    while (heap.length > 0) {
      const [cost, at] = pop()
      if (at === to) break
      if (cost > best[at]!) continue
      for (const edge of this.edges[at]!) {
        const next = cost + edge.cost
        if (next < best[edge.to]!) {
          best[edge.to] = next
          cameFrom[edge.to] = at
          cameBy[edge.to] = edge
          push([next, edge.to])
        }
      }
    }
    if (best[to] === Infinity) return null
    const legs: Edge[] = []
    for (let at = to; at !== from; at = cameFrom[at]!) legs.push(cameBy[at]!)
    legs.reverse()
    const points: LonLat[] = []
    let km = 0
    for (const leg of legs) {
      km += leg.km
      for (const point of leg.points) if (points.length === 0 || spotKey(points.at(-1)!) !== spotKey(point)) points.push(point)
    }
    return { km, points }
  }
}
