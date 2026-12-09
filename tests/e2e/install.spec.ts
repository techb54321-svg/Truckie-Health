/**
 * Installing on an Android phone: Chrome offers "Add to Home screen" when the app has a
 * name, icons, a start address and its own file store.
 */
import { expect, test } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'

interface Manifest {
  name: string
  short_name: string
  display: string
  start_url: string
  lang: string
  theme_color: string
  icons: { src: string; sizes: string; type: string; purpose?: string }[]
}

test.describe('Installing the app', () => {
  test('has what Chrome on Android needs to offer "Add to Home screen"', async ({ page, request }) => {
    await page.goto('./')
    const link = await page.locator('link[rel="manifest"]').getAttribute('href')
    expect(link).toBeTruthy()
    const manifestUrl = new URL(link!, page.url())
    const manifest = (await (await request.get(manifestUrl.toString())).json()) as Manifest

    // The name and colours come from the one settings file.
    expect(manifest.name).toBe(appSettings.name)
    expect(manifest.short_name).toBe(appSettings.shortName)
    expect(manifest.short_name.length).toBeLessThanOrEqual(12)
    expect(manifest.display).toBe('standalone')
    expect(manifest.start_url).toBeTruthy()
    expect(manifest.lang).toBe(appSettings.defaultLocale)
    expect(manifest.theme_color.toLowerCase()).toBe(appSettings.colours.dark.background.toLowerCase())

    // A small icon, a big icon, and one Android can crop into a circle. Each one really is there.
    expect(manifest.icons.some((i) => i.sizes === '192x192')).toBe(true)
    expect(manifest.icons.some((i) => i.sizes === '512x512' && !i.purpose)).toBe(true)
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true)
    for (const icon of manifest.icons) {
      const picture = await request.get(new URL(icon.src, manifestUrl).toString())
      expect(picture.ok(), icon.src).toBe(true)
      expect(picture.headers()['content-type'], icon.src).toContain('image/png')
    }

    // Its own file store (a "service worker"), which is what lets it open with no signal.
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
    expect(scope).toBe(new URL('./', page.url()).toString())
  })

  test('fits a phone screen and lets the driver zoom in', async ({ page }) => {
    await page.goto('./')
    const viewport = (await page.locator('meta[name="viewport"]').getAttribute('content')) ?? ''
    expect(viewport).toContain('width=device-width')
    // Pinch-zoom must stay available for people who need bigger text.
    expect(viewport).not.toMatch(/user-scalable\s*=\s*(no|0)/)
    expect(viewport).not.toMatch(/maximum-scale\s*=\s*1(\.0)?\b/)
    await expect(page.locator('html')).toHaveAttribute('lang', appSettings.defaultLocale)
  })
})
