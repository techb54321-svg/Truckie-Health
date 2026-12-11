/** Look-and-feel choices kept on this phone: night or day colours, and text size. */
import { appSettings } from '../../app.settings.ts'

export type Theme = 'dark' | 'light'
export type TextSize = 'normal' | 'large' | 'xl'

const THEME_KEY = 'truckie.theme'
const TEXT_KEY = 'truckie.textSize'

function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage blocked (private browsing). The choice lasts for this visit only.
  }
}

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  remember(THEME_KEY, theme)
  // Keep the phone's status bar the same colour as the app.
  const background = getComputedStyle(document.documentElement).getPropertyValue('--c-bg').trim()
  if (background) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background)
}

export function getTextSize(): TextSize {
  const size = document.documentElement.dataset.text
  return size === 'normal' || size === 'xl' ? size : 'large'
}

export function setTextSize(size: TextSize): void {
  document.documentElement.dataset.text = size
  remember(TEXT_KEY, size)
}

// ---- Map choices. Kept on this phone only, and cleared when the driver signs out. ----

const STREET_KEY = 'truckie.map.streetDetail'
const LOCATION_KEY = 'truckie.map.locationOk'

function recall(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function forget(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Storage blocked: there was nothing saved to forget.
  }
}

/** Has the driver switched on street detail for the map? Off until they do. */
export function getStreetDetail(): boolean {
  return recall(STREET_KEY) === 'on'
}

export function setStreetDetail(on: boolean): void {
  if (on) remember(STREET_KEY, 'on')
  else forget(STREET_KEY)
}

/** Has the driver read how their location is used, and said yes? The phone still asks its own question each time. */
export function getLocationOk(): boolean {
  return recall(LOCATION_KEY) === 'yes'
}

export function setLocationOk(ok: boolean): void {
  if (ok) remember(LOCATION_KEY, 'yes')
  else forget(LOCATION_KEY)
}

/** Forgets the map choices. Done when someone signs out, so the next person on this phone starts fresh. */
export function clearMapChoices(): void {
  forget(STREET_KEY)
  forget(LOCATION_KEY)
}

// ---- "Not now" on a card on the Today screen. Kept on this phone only. ----

const NOT_NOW_KEY = 'truckie.notNow'

function readNotNow(saved: string | null): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(saved ?? '{}')
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: Record<string, string> = {}
    for (const [card, until] of Object.entries(parsed)) if (typeof until === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(until)) out[card] = until
    return out
  } catch {
    return {}
  }
}

// The last list read, kept so the same list is handed back until what is saved changes.
// (Two cards on the Today screen watch it, and each must see the other's "Not now" at once.)
let notNowSaved: string | null | undefined
let notNowList: Readonly<Record<string, string>> = {}
const notNowWatchers = new Set<() => void>()

/** The cards the driver has put off, and the day (YYYY-MM-DD) each one may come back. */
export function getNotNow(): Readonly<Record<string, string>> {
  const saved = recall(NOT_NOW_KEY)
  if (saved !== notNowSaved) {
    notNowSaved = saved
    notNowList = readNotNow(saved)
  }
  return notNowList
}

/** Tells a card whenever something is put off or the list is cleared. Returns the way to stop being told. */
export function watchNotNow(changed: () => void): () => void {
  notNowWatchers.add(changed)
  return () => {
    notNowWatchers.delete(changed)
  }
}

export function setNotNow(card: string, until: string): void {
  remember(NOT_NOW_KEY, JSON.stringify({ ...getNotNow(), [card]: until }))
  for (const changed of notNowWatchers) changed()
}

/** Forgets what was put off. Done when someone signs out, so the next person on this phone starts fresh. */
export function clearNotNow(): void {
  forget(NOT_NOW_KEY)
  for (const changed of notNowWatchers) changed()
}

// ---- Which demo this phone last started. Kept on this phone only. ----

const DEMO_TOUR_KEY = 'truckie.demoTour'
/**
 * The demo's first-time path, by name. Change the name when that path changes so much that
 * someone who opened the demo before should be offered a fresh start (see DemoChanged.tsx).
 * With the three lights switched off the path is the earlier one, so it keeps the earlier name.
 */
const DEMO_TOUR = appSettings.features.threeRisks ? 'three-lights' : 'step-by-step'

/** Was the demo on this phone started on the first-time path the app has now? */
export function demoIsCurrent(): boolean {
  return recall(DEMO_TOUR_KEY) === DEMO_TOUR
}

export function markDemoCurrent(): void {
  remember(DEMO_TOUR_KEY, DEMO_TOUR)
}
