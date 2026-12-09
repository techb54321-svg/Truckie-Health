import { appSettings } from '../../app.settings.ts'
import { themeCss } from './theme-css'

describe('theme from the settings file', () => {
  it('writes night and day colours from app.settings.ts', () => {
    const css = themeCss(appSettings)
    expect(css).toContain(`--c-bg:${appSettings.colours.dark.background}`)
    expect(css).toContain(`[data-theme="light"]`)
    expect(css).toContain(`--c-brand:${appSettings.colours.light.brand}`)
  })

  it('keeps traffic-light colours apart from the five area colours', () => {
    const lights = Object.values(appSettings.colours.lights).flatMap((l) => [l.dark, l.light])
    const areas = Object.values(appSettings.colours.areas).flatMap((a) => [a.dark, a.light])
    for (const colour of areas) expect(lights).not.toContain(colour)
  })
})
