/** Look-and-feel choices kept on this phone: night or day colours, and text size. */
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
