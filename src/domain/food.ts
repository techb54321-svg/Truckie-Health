/** Search for the roadhouse food guide. Typing "kfc" or "salad" both work. */
import type { Content } from '../../health-content/index.ts'
import type { Light } from '../../health-content/schema.ts'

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
