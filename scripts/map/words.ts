/** Small helpers for tidying the names and facts that come out of the open data. */

/** Whatever the data holds, as trimmed text. Nothing, or anything that is not text or a number, becomes ''. */
export const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '')

export const round = (value: number, places: number) => Number(value.toFixed(places))

/** "HUME HIGHWAY" -> "Hume Highway", "MCIVOR HIGHWAY" -> "McIvor Highway". */
export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((word, index) => {
      if (index > 0 && ['of', 'the', 'and', 'to'].includes(word)) return word
      if (/^mc[a-z]{3,}/.test(word)) return `Mc${word[2]!.toUpperCase()}${word.slice(3)}`
      return word
        .split('-')
        .map((part) => (part ? part[0]!.toUpperCase() + part.slice(1) : part))
        .join('-')
    })
    .join(' ')
}

const SHORT_WORDS: Record<string, string> = { St: 'Street', Rd: 'Road', Hwy: 'Highway', Mwy: 'Motorway', Fwy: 'Freeway', Dr: 'Drive', Ave: 'Avenue', Nr: 'near', Nth: 'North', Sth: 'South' }

/** "N/b Hume Highway" -> "Hume Highway", "Pacific Hwy" -> "Pacific Highway", "Hume Hwy S/bound" -> "Hume Highway". */
export function tidyRoadName(value: string): string {
  return titleCase(value)
    .replace(/\b[NSEW]\/b(ound)?\b/gi, '')
    .replace(/\(.*?\)/g, '')
    .split(' ')
    .filter(Boolean)
    .map((word) => SHORT_WORDS[word] ?? word)
    .join(' ')
    .replace(/\b(Street|Road)\/(\w)/g, (_, a: string, b: string) => `${a} / ${b.toUpperCase()}`)
}
