import type { AppSettings } from '../../app.settings.ts'

/**
 * Turns the colours in app.settings.ts into CSS variables.
 * The night theme is the default. The day theme applies when the page has data-theme="light".
 */
export function themeCss(settings: AppSettings): string {
  const c = settings.colours
  const vars = (theme: 'dark' | 'light') => {
    const base = c[theme]
    const brand = theme === 'light' ? c.light.brand : c.brand
    const onBrand = theme === 'light' ? c.light.onBrand : c.onBrand
    const lines = [
      `--c-bg:${base.background}`,
      `--c-surface:${base.surface}`,
      `--c-raised:${base.surfaceRaised}`,
      `--c-border:${base.border}`,
      `--c-text:${base.text}`,
      `--c-muted:${base.textMuted}`,
      `--c-brand:${brand}`,
      `--c-on-brand:${onBrand}`,
      `--c-green:${c.lights.green[theme]}`,
      `--c-amber:${c.lights.amber[theme]}`,
      `--c-red:${c.lights.red[theme]}`,
      `--c-none:${c.lights.none[theme]}`,
      // Text that sits on top of a traffic-light colour.
      `--c-on-light:${theme === 'dark' ? c.dark.background : '#FFFFFF'}`,
      `--c-series-1:${c.chart.series1[theme]}`,
      `--c-series-2:${c.chart.series2[theme]}`,
      ...Object.entries(c.areas).map(([id, v]) => `--c-area-${id}:${v[theme]}`),
      ...Object.entries(c.map).map(([id, v]) => `--c-map-${id}:${v[theme]}`),
      `color-scheme:${theme}`,
    ]
    return lines.join(';')
  }
  return `:root{${vars('dark')}}[data-theme="light"]{${vars('light')}}`
}
