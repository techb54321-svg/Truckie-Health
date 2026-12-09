/**
 * The lap of Australia: the driver's points move a truck around a real route.
 * It is only a way of showing points. Points are for taking part, never for health results,
 * so the lap is too. Pure functions: nothing here is saved or sent.
 */
import type { LapFile, LapTown } from './map-files.ts'

export interface LapNow {
  /** Whole laps finished. */
  laps: number
  /** Kilometres into this lap. */
  km: number
  /** How far round this lap: 0 at the start, 1 back at the start. */
  share: number
  /** The length of one lap, in kilometres. */
  lapKm: number
  /** The last town reached on this lap. Just setting out, it is the start town. */
  last: LapTown
  /** Kilometres driven since that town. */
  sinceLast: number
  /** The next town. After the last town of the lap, it is the start town again. */
  next: LapTown
  /** Kilometres to go to the next town. */
  toNext: number
  /** How many towns have been reached on this lap, counting the start. */
  townsReached: number
}

type LapRoute = Pick<LapFile, 'km' | 'towns'>

/** Where the truck is, for a number of points. */
export function lapNow(lap: LapRoute, points: number, kmPerPoint: number): LapNow | null {
  const start = lap.towns[0]
  if (!start || lap.km <= 0) return null
  const driven = Math.max(0, points) * Math.max(0, kmPerPoint)
  const laps = Math.floor(driven / lap.km)
  const km = driven - laps * lap.km
  let index = 0
  for (let i = 0; i < lap.towns.length; i++) if (lap.towns[i]!.km <= km) index = i
  const last = lap.towns[index]!
  const after = lap.towns[index + 1]
  return {
    laps,
    km,
    share: km / lap.km,
    lapKm: lap.km,
    last,
    sinceLast: km - last.km,
    next: after ?? start,
    toNext: (after ? after.km : lap.km) - km,
    townsReached: index + 1,
  }
}

export interface TownAhead {
  town: LapTown
  /** Kilometres from where the truck is now. */
  km: number
}

/** The next few towns on the road, nearest first. Stops at the end of the lap. */
export function townsAhead(lap: LapRoute, now: LapNow, count: number): TownAhead[] {
  return lap.towns
    .filter((town) => town.km > now.km)
    .slice(0, count)
    .map((town) => ({ town, km: town.km - now.km }))
}

/** The next capital city on the road. Past the last one, it is the start town again, when that is a capital. */
export function capitalAhead(lap: LapRoute, now: LapNow): TownAhead | null {
  const ahead = lap.towns.find((town) => town.capital && town.km > now.km)
  if (ahead) return { town: ahead, km: ahead.km - now.km }
  const start = lap.towns[0]
  return start?.capital ? { town: start, km: lap.km - now.km } : null
}
