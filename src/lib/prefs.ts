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
