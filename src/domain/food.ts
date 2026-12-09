/** Search for the roadhouse food guide. Typing "kfc" or "salad" both work. */
import type { Content } from '../../health-content/index.ts'
import type { Light } from '../../health-content/schema.ts'
import type { Stop } from './map-files.ts'

type Guide = Content['foodGuide']
export type Venue = Guide['venues'][number]
export type FoodItem = Venue['items'][number]

export interface FoodMatch {
  venue: Venue
  items: FoodItem[]
}

function norm(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['`\u2018\u2019]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export interface FoodFilter {
  query?: string
  type?: string | null
  light?: Light | null
}

const ORDER: Record<Light, number> = { green: 0, amber: 1, red: 2 }

export function searchFood(guide: Guide, filter: FoodFilter): FoodMatch[] {
  const words = norm(filter.query ?? '').split(' ').filter(Boolean)
  const out: FoodMatch[] = []
  for (const venue of guide.venues) {
    if (filter.type && venue.type !== filter.type) continue
    const venueText = norm(venue.name)
    const venueHit = words.length > 0 && words.every((w) => venueText.includes(w))
    const items = venue.items
      .filter((item) => !filter.light || item.light === filter.light)
      .filter((item) => {
        if (words.length === 0 || venueHit) return true
        const text = norm(`${venue.name} ${item.name} ${item.tip}`)
        return words.every((w) => text.includes(w))
      })
      .slice()
      .sort((a, b) => ORDER[a.light] - ORDER[b.light])
    if (items.length > 0) out.push({ venue, items })
  }
  return out
}

/** Where in the food guide to send a driver from a place on the Stops map. */
export interface StopFood {
  /** What to call it on the button: "BP truck stops", or "Servo shops". */
  name: string
  /** Words to put in the guide's search box, when the guide has a page for this brand. */
  query?: string
  /** The kind of place to show, when it does not. */
  type?: string
}

/** "Coles Express" on a sign becomes "coles-express", the way the food guide lists it. */
function signOf(brand: string): string {
  return norm(brand).replace(/ /g, '-')
}

/**
 * The part of the food guide that fits a stop: the brand's own page when the guide has one,
 * otherwise the general page for that kind of place. Nothing for a rest area with no food or fuel.
 */
export function foodForStop(guide: Guide, stop: Pick<Stop, 'kind' | 'brand' | 'has'>): StopFood | null {
  if (stop.kind === 'rest' && !stop.has.includes('food') && !stop.has.includes('fuel')) return null
  const sign = signOf(stop.brand ?? '')
  const listed = guide.atStops.brands.find((b) => b.sign === sign)
  const venue = listed ? guide.venues.find((v) => v.id === listed.venue) : undefined
  if (venue) return { name: venue.name, query: venue.name }
  const kind = stop.kind === 'fuel' ? guide.atStops.otherwise.fuel : guide.atStops.otherwise.services
  const type = guide.venueTypes.find((t) => t.id === kind)
  return type ? { name: type.name, type: type.id } : null
}
