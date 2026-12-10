/**
 * The Stops map in a real phone browser: it draws, it finds the closest stop, and street
 * detail stays off until the driver asks for it.
 *
 * The phone's location here is made up: a spot beside the Hume Highway near Goulburn.
 */
import { expect, test, type Page } from '@playwright/test'
import { appSettings } from '../../app.settings.ts'
import { enterDemo, openTab, words } from './helpers.ts'

const NEAR_GOULBURN = { latitude: -34.75, longitude: 149.72 }
/** The street-picture service named in the settings file. */
const TILE_HOST = new URL(appSettings.links.streetTiles.replace(/[{}]/g, '')).origin
/** The smallest possible picture, handed back in place of a real street picture. */
const BLANK_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

/** The map, once it has finished drawing for the first time. */
function drawnMap(page: Page) {
  return page.locator('[data-testid="stops-map"][data-ready="true"]')
}

async function openStops(page: Page) {
  await enterDemo(page)
  await openTab(page, 'stops')
  await expect(drawnMap(page)).toBeVisible({ timeout: 30_000 })
}

async function nearMe(page: Page) {
  await page.getByRole('button', { name: words('stops.nearMe') }).click()
  await page.getByRole('dialog', { name: words('stops.location.title') }).getByRole('button', { name: words('stops.location.yes') }).click()
}

/** The card for the stop that is open. */
function stopCard(page: Page) {
  return page.getByRole('region').filter({ has: page.getByRole('link', { name: words('stops.openInMaps') }) })
}

test.describe('Stops map', () => {
  test.use({ geolocation: NEAR_GOULBURN, permissions: ['geolocation'] })

  test('draws the real map and finds the closest stop', async ({ page }) => {
    await openStops(page)
    // Thousands of real stops are on it.
    await expect(page.getByRole('status').filter({ hasText: /\d,\d{3}/ })).toBeVisible()

    await nearMe(page)
    const card = stopCard(page)
    await expect(card).toBeVisible()
    await expect(card.getByText(new RegExp(words('stops.fromYou', { distance: '.+', way: '.+' })))).toBeVisible()
    // On an Android phone the link hands the place to the phone's own maps app.
    await expect(card.getByRole('link', { name: words('stops.openInMaps') })).toHaveAttribute('href', /^geo:-3\d\.\d+,1\d\d\.\d+/)

    // The details say what is there and where the facts came from.
    await card.getByRole('button', { name: words('stops.details') }).click()
    const details = page.getByRole('dialog')
    await expect(details.getByText(words('stops.checkSigns'), { exact: false })).toBeVisible()
    await details.getByRole('button', { name: words('common.close') }).click()

    // Stepping to the next closest stop opens a different one.
    const first = await card.getByRole('heading').textContent()
    await card.getByRole('button', { name: words('stops.nextClosest') }).click()
    await expect(card.getByRole('heading')).not.toHaveText(first ?? '')

    // The same stops as a list.
    await card.getByRole('button', { name: words('stops.close'), exact: true }).click()
    await page.getByRole('button', { name: words('stops.showList') }).click()
    await expect(page.getByRole('heading', { name: words('stops.closestToYou') })).toBeVisible()
    expect(await page.getByRole('main').getByRole('listitem').count()).toBeGreaterThan(10)
  })

  test('finds a town by name and filters by what the driver needs', async ({ page }) => {
    await openStops(page)
    const all = await page.getByRole('status').filter({ hasText: /\d/ }).first().textContent()
    await page.getByLabel(words('stops.search.label')).fill('gunda')
    await page.getByRole('button', { name: /Gundagai/ }).click()
    await expect(page.getByLabel(words('stops.search.label'))).toHaveValue('Gundagai')

    await page.getByRole('button', { name: words('stops.needs.trucks') }).click()
    await expect(page.getByText(words('stops.needs.note'))).toBeVisible()
    await expect(page.getByRole('status').filter({ hasText: /\d/ }).first()).not.toHaveText(all ?? '')

    await page.getByRole('button', { name: words('stops.showList') }).click()
    await expect(page.getByRole('heading', { name: words('stops.closestToTown', { town: 'Gundagai' }) })).toBeVisible()
  })

  test('brings a stop picked from the list into view, clear of its card', async ({ page }) => {
    await openStops(page)
    await page.getByLabel(words('stops.search.label')).fill('gunda')
    await page.getByRole('button', { name: /Gundagai/ }).click()
    await page.getByRole('button', { name: words('stops.showList') }).click()
    // A stop north of the town: the one that used to end up off the top of the map.
    const northerly = `(${words('stops.way.N')}|${words('stops.way.NE')}|${words('stops.way.NW')})`
    const north = new RegExp(words('stops.nearTown', { distance: '.+', way: northerly, town: 'Gundagai' }))
    await page.getByRole('main').getByRole('listitem').filter({ hasText: north }).first().getByRole('button').click()

    const card = stopCard(page)
    await expect(card).toBeVisible()
    const map = page.getByTestId('stops-map')
    const edge = 24
    await expect
      .poll(async () => {
        const [x, y] = ((await map.getAttribute('data-picked')) ?? '').split(',').map(Number)
        const mapBox = await map.boundingBox()
        const cardBox = await card.boundingBox()
        if (x === undefined || y === undefined || !mapBox || !cardBox) return 'not drawn yet'
        const clearHeight = cardBox.y - mapBox.y
        return x > edge && x < mapBox.width - edge && y > edge && y < clearHeight - edge ? 'in view' : `at ${x},${y} of ${mapBox.width} by ${clearHeight}`
      })
      .toBe('in view')
  })

  test('fetches street pictures only after the driver switches street detail on', async ({ page }) => {
    // No real street pictures are fetched in this test: a blank one is handed back instead.
    let streetPictures = 0
    await page.route(`${TILE_HOST}/**`, async (route) => {
      streetPictures += 1
      await route.fulfill({ contentType: 'image/png', body: BLANK_PNG })
    })

    await openStops(page)
    await nearMe(page)
    await expect(stopCard(page)).toBeVisible()
    // Zoomed right in on the stop, with street detail off: nothing is fetched.
    await page.waitForLoadState('networkidle')
    expect(streetPictures).toBe(0)

    await stopCard(page).getByRole('button', { name: words('stops.close'), exact: true }).click()
    await page.getByRole('button', { name: words('stops.street.offer') }).click()
    const about = page.getByRole('dialog', { name: words('stops.about') })
    await expect(about.getByText(words('stops.street.text'))).toBeVisible()
    await about.getByRole('switch', { name: words('stops.street.label') }).click()
    await expect.poll(() => streetPictures).toBeGreaterThan(0)

    // Switching it off again stops the fetching.
    await about.getByRole('switch', { name: words('stops.street.label') }).click()
    await about.getByRole('button', { name: words('common.close') }).click()
    await page.waitForLoadState('networkidle')
    const before = streetPictures
    await page.getByRole('button', { name: words('stops.zoomOut') }).click()
    await page.getByRole('button', { name: words('stops.zoomIn') }).click()
    await page.waitForLoadState('networkidle')
    expect(streetPictures).toBe(before)
  })
})
