/**
 * Other languages, added later.
 *
 * All text in this folder is written in Australian English. To add another language,
 * add a file in health-content/translations/ that lists only the text to swap, by address:
 *
 *   { "safety.cards.see-gp.title": "…", "tasks.items.eat-water-bottle.text": "…" }
 *
 * The address is: file id, then the path to the text. Items in a list are addressed by
 * their id (or key / area / shift). Numbers and thresholds are never translated, so they
 * cannot drift between languages.
 *
 * Only wording is translated this way. The short codes used behind the scenes (ids, picture
 * names, numbers to dial) must stay as they are, and three things need their own work in
 * each language instead (see README.md): the red-flag word lists, the checks on the AI's
 * replies, and the AI coach's standing instructions. "listWording" below gives exactly the
 * text a translator should translate, and a test checks a translation touches nothing else.
 */
export type Overlay = Readonly<Record<string, string>>

function segmentFor(item: unknown, index: number): string {
  if (item && typeof item === 'object') {
    const o = item as Record<string, unknown>
    for (const key of ['id', 'key', 'area', 'shift', 'starter']) {
      const v = o[key]
      if (typeof v === 'string') return v
    }
  }
  return String(index)
}

function walk(value: unknown, path: string, overlay: Overlay): unknown {
  if (typeof value === 'string') return overlay[path] ?? value
  if (Array.isArray(value)) return value.map((item, i) => walk(item, `${path}.${segmentFor(item, i)}`, overlay))
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) out[k] = k === 'meta' ? v : walk(v, `${path}.${k}`, overlay)
    return out
  }
  return value
}

/** Returns a copy of one content file with any translated text swapped in. */
export function localise<T>(fileId: string, data: T, overlay: Overlay | undefined): T {
  if (!overlay || Object.keys(overlay).length === 0) return data
  return walk(data, fileId, overlay) as T
}

/** Text at these addresses is never translated by swapping: it needs its own work in each language. */
const NOT_SWAPPED = [/^red-flags\.(emergency|mentalHealth|medicine)\.phrases\./, /^red-flags\.replyMustNotMatch\./, /^ai-coach\.systemPrompt$/]

/** True for a short code used behind the scenes: an id, a picture name, a unit, a version, or a number to show or dial. */
function isCode(text: string): boolean {
  return /^[a-z0-9][A-Za-z0-9-]*$/.test(text) || /^[\d\s]*$/.test(text)
}

/** Lists only the wording a translator should translate, with its address. This is the starting point for a translation file. */
export function listWording(fileId: string, data: unknown): Record<string, string> {
  return Object.fromEntries(Object.entries(listText(fileId, data)).filter(([address, text]) => !isCode(text) && !NOT_SWAPPED.some((pattern) => pattern.test(address))))
}

/** Lists every piece of text with its address, codes included. */
export function listText(fileId: string, data: unknown): Record<string, string> {
  const out: Record<string, string> = {}
  const visit = (value: unknown, path: string) => {
    if (typeof value === 'string') out[path] = value
    else if (Array.isArray(value)) value.forEach((item, i) => visit(item, `${path}.${segmentFor(item, i)}`))
    else if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) if (k !== 'meta') visit(v, `${path}.${k}`)
    }
  }
  visit(data, fileId)
  return out
}
