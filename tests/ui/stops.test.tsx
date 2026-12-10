/**
 * The Stops screen, tapped through the way a driver would.
 *
 * The map picture itself needs a real phone browser to draw (tests/e2e/stops.spec.ts does that).
 * Here the map is swapped for a stand-in, and the rest of the screen is real: the "near me"
 * question, the moving-phone check, the filters, the list, and the links to the food guide.
 *
 * The stops and towns are made up for the test. The phone's location is made up too.
 */
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { useEffect, type ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../src/app/App.tsx'
import { FakeBackend } from '../../src/data/fake-backend.ts'
import type { BaseMapFile, CreditsFile, Stop, StopsFile } from '../../src/domain/map-files.ts'
import type { MapViewProps } from '../../src/features/stops/MapView.tsx'
import type * as MapData from '../../src/lib/map-data.ts'
import { words, wordsAnywhere } from './words.ts'

const stop = (id: string, at: [number, number], extra: Partial<Stop> = {}): Stop => ({ id, kind: 'rest', at, state: 'NSW', has: [], from: 'osm', ...extra })

const STOPS: StopsFile = {
  version: 1,
  built: '2026-01-01',
  stops: [
    stop('servo', [149.7, -34.77], { kind: 'services', name: 'Southside Service Centre', brand: 'BP', has: ['trucks', 'toilets', 'food', 'fuel'], truckBays: 12, from: 'tfnsw', road: 'Hume Highway', near: { town: 'Goulburn', km: 3, way: 'SW' } }),
    stop('bay', [149.8, -34.74], { name: 'Hilltop Rest Area', has: ['trucks'], hasNot: ['toilets'], from: 'tfnsw' }),
    stop('far', [151.2, -33.87], { name: 'Faraway Rest Area', has: ['toilets'] }),
  ],
}
const BASE: BaseMapFile = {
  version: 1,
  built: '2026-01-01',
  land: [],
  roads: [],
  towns: [
    { name: 'Goulburn', state: 'NSW', at: [149.72, -34.75], people: 24000 },
    { name: 'Gundagai', state: 'NSW', at: [148.1, -35.07], people: 2000 },
  ],
}
const CREDITS: CreditsFile = { version: 1, built: '2026-01-01', credits: [{ id: 'osm', what: 'Stops', by: 'Map makers', licence: 'Open', link: 'https://example.test/' }] }

/** A rest area from the national list: bins, no toilets, and nothing said about trucks. */
const NATIONAL_STOP = stop('west', [121.9, -30.9], { state: 'WA', has: ['bins'], hasNot: ['toilets'], from: 'national', road: 'Great Eastern Highway' })
const NATIONAL_CREDIT = { id: 'national', what: 'Rest areas', by: 'The national list', licence: 'To be confirmed', link: 'https://example.test/national' }

/** The map files each test gets. A test can swap in its own. */
const mapFiles = { stops: STOPS, credits: CREDITS }

vi.mock('../../src/lib/map-data.ts', async (importOriginal) => {
  const real = await importOriginal<typeof MapData>()
  return { ...real, loadBaseMap: () => Promise.resolve(BASE), loadStops: () => Promise.resolve(mapFiles.stops), loadCredits: () => Promise.resolve(mapFiles.credits) }
})

/** How the stand-in map behaves in each test. */
const fakeMap = { works: true }

vi.mock('../../src/features/stops/MapView.tsx', () => ({
  default: function FakeMap(props: MapViewProps) {
    const { onFailed } = props
    useEffect(() => {
      if (!fakeMap.works) onFailed()
    }, [onFailed])
    // A stand-in for tapping a pin: one button for each stop the map was given.
    return (
      <div data-testid="fake-map" data-selected={props.selectedId ?? ''} data-streets={String(props.streetDetail)}>
        {props.stops.map((s) => (
          <button key={s.id} type="button" onClick={() => props.onSelect(s.id)}>
            {`pin ${s.id}`}
          </button>
        ))}
      </div>
    )
  },
}))

function Router({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

/** A made-up answer from the phone to "where am I?". Speed is in metres per second. */
function phoneIsAt(latitude: number, longitude: number, speed: number | null = 0) {
  const getCurrentPosition = vi.fn((done: PositionCallback) => done({ coords: { latitude, longitude, speed, accuracy: 20 } } as GeolocationPosition))
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition } })
  return getCurrentPosition
}

function phoneSaysNo() {
  const getCurrentPosition = vi.fn((_done: PositionCallback, failed?: PositionErrorCallback | null) => failed?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError))
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition } })
}

/** Opens the app as the demo driver and goes to the Stops tab. */
async function openStops(stopsOnTheMap = 3): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={new FakeBackend()} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  await user.click(await screen.findByRole('button', { name: words('auth.tryDemo') }))
  await screen.findByRole('heading', { name: words('today.title') })
  await user.click(within(screen.getByRole('navigation', { name: words('nav.label') })).getByRole('link', { name: words('nav.stops') }))
  await screen.findByRole('heading', { level: 1, name: words('stops.title') })
  // The map files have been read once the map (or the list that stands in for it) is showing.
  await waitFor(() => expect(screen.queryByText(words('stops.found_other', { number: stopsOnTheMap })) ?? screen.queryByText(words('stops.noMap'))).not.toBeNull())
  return user
}

async function sayYesToLocation(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: words('stops.nearMe') }))
  const question = await screen.findByRole('dialog', { name: words('stops.location.title') })
  await user.click(within(question).getByRole('button', { name: words('stops.location.yes') }))
}

beforeEach(() => {
  localStorage.clear()
  fakeMap.works = true
  mapFiles.stops = STOPS
  mapFiles.credits = CREDITS
})

afterEach(() => {
  Reflect.deleteProperty(navigator, 'geolocation')
})

describe('Stops: near me', () => {
  it('explains what the location is used for before the phone is asked, and only asks the phone after a yes', async () => {
    const asked = phoneIsAt(-34.75, 149.72)
    const user = await openStops()

    await user.click(screen.getByRole('button', { name: words('stops.nearMe') }))
    const question = await screen.findByRole('dialog', { name: words('stops.location.title') })
    expect(within(question).getByText(words('stops.location.stays'))).toBeInTheDocument()
    expect(asked).not.toHaveBeenCalled()

    // "Not now" leaves the phone alone.
    await user.click(within(question).getByRole('button', { name: words('stops.location.no') }))
    expect(asked).not.toHaveBeenCalled()

    // "Use my location" asks the phone, then opens the closest stop.
    await sayYesToLocation(user)
    expect(asked).toHaveBeenCalledTimes(1)
    const card = await screen.findByRole('region', { name: 'Southside Service Centre' })
    expect(within(card).getByText(wordsAnywhere('stops.fromYou', { distance: words('stops.km', { value: '2.9' }), way: words('stops.way.SW') }))).toBeInTheDocument()
    expect(within(card).getByText(words('stops.truckBays_other', { count: 12 }))).toBeInTheDocument()

    // The explanation is not shown a second time.
    await user.click(within(card).getByRole('button', { name: words('stops.close') }))
    await user.click(screen.getByRole('button', { name: words('stops.nearMe') }))
    expect(screen.queryByRole('dialog', { name: words('stops.location.title') })).toBeNull()
    expect(asked).toHaveBeenCalledTimes(2)
  })

  it('never saves where the driver is', async () => {
    phoneIsAt(-34.75, 149.72)
    const user = await openStops()
    await sayYesToLocation(user)
    await screen.findByRole('region', { name: 'Southside Service Centre' })

    // All that is kept on the phone is that the driver said yes to the question.
    const saved = Object.entries({ ...localStorage }).map(([key, value]) => `${key}=${String(value)}`).join(' ')
    expect(saved).toContain('truckie.map.locationOk=yes')
    expect(saved).not.toMatch(/149\.7|34\.7/)
    expect(JSON.stringify({ ...sessionStorage })).not.toMatch(/149\.7|34\.7/)
  })

  it('asks "Are you parked?" again when the phone says it is moving', async () => {
    // 25 metres a second is 90 km/h.
    phoneIsAt(-34.75, 149.72, 25)
    const user = await openStops()
    await sayYesToLocation(user)

    const parked = await screen.findByRole('dialog', { name: words('parked.title') })
    expect(within(parked).getByText(words('parked.movingText'))).toBeInTheDocument()
    // Answering "I'm driving" locks the app.
    await user.click(within(parked).getByRole('button', { name: words('parked.driving') }))
    expect(await screen.findByRole('heading', { name: words('parked.lockedTitle') })).toBeInTheDocument()
  })

  it('does not keep asking someone who has said they are a passenger', async () => {
    phoneIsAt(-34.75, 149.72, 25)
    const user = await openStops()
    await sayYesToLocation(user)
    const parked = await screen.findByRole('dialog', { name: words('parked.title') })
    await user.click(within(parked).getByRole('button', { name: words('parked.passenger') }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: words('parked.title') })).toBeNull())

    await user.click(within(await screen.findByRole('region', { name: 'Southside Service Centre' })).getByRole('button', { name: words('stops.close') }))
    await user.click(screen.getByRole('button', { name: words('stops.nearMe') }))
    await screen.findByRole('region', { name: 'Southside Service Centre' })
    expect(screen.queryByRole('dialog', { name: words('parked.title') })).toBeNull()
  })

  it('says so plainly when the phone will not share its location, or is outside Australia', async () => {
    phoneSaysNo()
    const user = await openStops()
    await sayYesToLocation(user)
    expect(await screen.findByText(words('stops.location.denied.title'))).toBeInTheDocument()

    // Paris.
    phoneIsAt(48.85, 2.35)
    await user.click(screen.getByRole('button', { name: words('stops.nearMe') }))
    expect(await screen.findByText(words('stops.location.outside.title'))).toBeInTheDocument()
  })
})

describe('Stops: finding a stop', () => {
  it('only shows stops that list what the driver asked for', async () => {
    const user = await openStops()
    expect(screen.getAllByRole('button', { name: /^pin / })).toHaveLength(3)

    await user.click(screen.getByRole('button', { name: words('stops.needs.trucks') }))
    expect(await screen.findByText(words('stops.found_other', { number: 2 }))).toBeInTheDocument()
    expect(screen.getByText(words('stops.needs.note'))).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: words('stops.needs.toilets') }))
    expect(await screen.findByText(words('stops.found_one', { number: 1 }))).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^pin / })).toHaveLength(1)
  })

  it('finds a town and lists the stops closest to it', async () => {
    const user = await openStops()
    await user.type(screen.getByLabelText(words('stops.search.label')), 'goul')
    await user.click(await screen.findByRole('button', { name: /Goulburn/ }))

    await user.click(screen.getByRole('button', { name: words('stops.showList') }))
    expect(await screen.findByRole('heading', { name: words('stops.closestToTown', { town: 'Goulburn' }) })).toBeInTheDocument()
    const rows = screen.getAllByRole('listitem').filter((row) => within(row).queryByText(/Service Centre|Rest Area/))
    expect(rows.map((row) => within(row).getByText(/Service Centre|Rest Area/).textContent)).toEqual(['Southside Service Centre', 'Hilltop Rest Area', 'Faraway Rest Area'])
  })

  it('says where a stop is once, not twice, when the driver searched for the town it is near', async () => {
    const user = await openStops()
    const near = (km: string) => words('stops.nearTown', { distance: words('stops.km', { value: km }), way: words('stops.way.SW'), town: 'Goulburn' })

    // With no town searched for, the card says which town the stop is near.
    await user.click(screen.getByRole('button', { name: 'pin servo' }))
    expect(within(await screen.findByRole('region', { name: 'Southside Service Centre' })).getByText(near('3'))).toBeInTheDocument()

    // After a search for that town, the distance from it is the only line that names the town.
    await user.type(screen.getByLabelText(words('stops.search.label')), 'goul')
    await user.click(await screen.findByRole('button', { name: /Goulburn/ }))
    await user.click(screen.getByRole('button', { name: 'pin servo' }))
    const card = await screen.findByRole('region', { name: 'Southside Service Centre' })
    expect(within(card).getAllByText(/Goulburn/).map((line) => line.textContent)).toEqual([near('2.9')])

    await user.click(within(card).getByRole('button', { name: words('stops.details') }))
    const details = await screen.findByRole('dialog', { name: 'Southside Service Centre' })
    expect(within(details).getAllByText(/Goulburn/)).toHaveLength(1)
  })

  it('shows what a tapped stop has, what it does not have, and where the facts came from', async () => {
    const user = await openStops()
    await user.click(screen.getByRole('button', { name: 'pin bay' }))
    const card = await screen.findByRole('region', { name: 'Hilltop Rest Area' })
    expect(within(card).getByText(words('stops.facility.trucks'))).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: words('stops.openInMaps') })).toHaveAttribute('href', expect.stringContaining('-34.74000'))

    await user.click(within(card).getByRole('button', { name: words('stops.details') }))
    const details = await screen.findByRole('dialog', { name: 'Hilltop Rest Area' })
    expect(within(details).getByRole('heading', { name: words('stops.facts.hasNot') })).toBeInTheDocument()
    expect(within(details).getByText(wordsAnywhere('stops.source.tfnsw'))).toBeInTheDocument()
    expect(within(details).getByText(wordsAnywhere('stops.checkSigns'))).toBeInTheDocument()
    // A rest area with no food or fuel has no food-guide link.
    expect(within(details).queryByText(words('stops.healthy.food.title'))).toBeNull()
  })

  it('links a service centre to the right page of the food guide', async () => {
    const user = await openStops()
    await user.click(screen.getByRole('button', { name: 'pin servo' }))
    await user.click(within(await screen.findByRole('region', { name: 'Southside Service Centre' })).getByRole('button', { name: words('stops.details') }))
    const details = await screen.findByRole('dialog', { name: 'Southside Service Centre' })
    await user.click(within(details).getByRole('button', { name: wordsAnywhere('stops.healthy.food.title') }))

    // The food guide opens with the brand already in the search box.
    await screen.findByRole('heading', { level: 1, name: words('food.title') })
    expect(screen.getByLabelText(words('food.searchLabel'))).toHaveValue('BP truck stops')
    expect(screen.getByRole('heading', { level: 2, name: 'BP truck stops' })).toBeInTheDocument()
  })

  it('falls back to a list when the phone cannot draw the map', async () => {
    fakeMap.works = false
    phoneIsAt(-34.75, 149.72)
    const user = await openStops()
    expect(await screen.findByText(words('stops.noMap'))).toBeInTheDocument()
    expect(screen.getByText(words('stops.list.pickTitle'))).toBeInTheDocument()

    await sayYesToLocation(user)
    expect(await screen.findByRole('heading', { name: words('stops.closestToYou') })).toBeInTheDocument()
    // Tapping a row opens the stop's details straight away.
    await user.click(screen.getByRole('button', { name: /Hilltop Rest Area/ }))
    expect(await screen.findByRole('dialog', { name: 'Hilltop Rest Area' })).toBeInTheDocument()
  })
})

describe('Stops: rest areas from the national list', () => {
  it('says where the facts came from, and that truck parking is not known unless the list marks it', async () => {
    mapFiles.stops = { ...STOPS, stops: [...STOPS.stops, NATIONAL_STOP] }
    const user = await openStops(4)
    await user.click(screen.getByRole('button', { name: 'pin west' }))
    // The list has no name for it, so it goes by what it is.
    const card = await screen.findByRole('region', { name: words('stops.kind.rest') })
    await user.click(within(card).getByRole('button', { name: words('stops.details') }))
    const details = await screen.findByRole('dialog', { name: words('stops.kind.rest') })
    expect(within(details).getByText('Great Eastern Highway')).toBeInTheDocument()
    expect(within(details).getByText(wordsAnywhere('stops.source.national'))).toBeInTheDocument()

    const listUnder = (heading: string) => within(details).getByRole('heading', { name: heading }).nextElementSibling
    expect(listUnder(words('stops.facts.has'))).toHaveTextContent(words('stops.facility.bins'))
    expect(listUnder(words('stops.facts.hasNot'))).toHaveTextContent(words('stops.facility.toilets'))
    // "Not known" is not the same as "no": the list just does not mark this stop for heavy vehicles.
    expect(listUnder(words('stops.facts.hasNot'))).not.toHaveTextContent(words('stops.facility.trucks'))
    expect(listUnder(words('stops.facts.notKnown'))).toHaveTextContent(words('stops.facility.trucks'))
  })

  it('is left out when the driver asks for truck parking, because the list does not mark it', async () => {
    mapFiles.stops = { ...STOPS, stops: [...STOPS.stops, NATIONAL_STOP] }
    const user = await openStops(4)
    await user.click(screen.getByRole('button', { name: words('stops.needs.trucks') }))
    expect(await screen.findByText(words('stops.found_other', { number: 2 }))).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'pin west' })).toBeNull()
  })

  it('says on the About sheet which lists the rest areas come from', async () => {
    mapFiles.credits = { ...CREDITS, credits: [NATIONAL_CREDIT, ...CREDITS.credits] }
    const user = await openStops()
    await user.click(screen.getByRole('button', { name: words('stops.about') }))
    const about = await screen.findByRole('dialog', { name: words('stops.about') })
    expect(await within(about).findByText('The national list')).toBeInTheDocument()
    expect(within(about).getByText(wordsAnywhere('stops.coverage.national'))).toBeInTheDocument()
    expect(within(about).getByText(wordsAnywhere('stops.licence', { licence: 'To be confirmed' }))).toBeInTheDocument()
  })

  it('does not mention the national list on the About sheet when the map was built without it', async () => {
    const user = await openStops()
    await user.click(screen.getByRole('button', { name: words('stops.about') }))
    const about = await screen.findByRole('dialog', { name: words('stops.about') })
    expect(await within(about).findByText('Map makers')).toBeInTheDocument()
    expect(await within(about).findByText(wordsAnywhere('stops.coverage.plain'))).toBeInTheDocument()
    expect(within(about).queryByText(wordsAnywhere('stops.coverage.national'))).toBeNull()
  })
})

describe('Stops: street detail', () => {
  it('is off until the driver switches it on, and the switch says what it shares', async () => {
    const user = await openStops()
    expect(screen.getByTestId('fake-map')).toHaveAttribute('data-streets', 'false')

    await user.click(screen.getByRole('button', { name: words('stops.about') }))
    const about = await screen.findByRole('dialog', { name: words('stops.about') })
    expect(within(about).getByText(words('stops.street.text'))).toBeInTheDocument()
    const toggle = within(about).getByRole('switch', { name: words('stops.street.label') })
    expect(toggle).toHaveAttribute('aria-checked', 'false')

    await user.click(toggle)
    expect(screen.getByTestId('fake-map')).toHaveAttribute('data-streets', 'true')
    expect(localStorage.getItem('truckie.map.streetDetail')).toBe('on')
    // The credits for the map data are on the same sheet.
    expect(await within(about).findByText('Map makers')).toBeInTheDocument()
  })
})

describe('Stops: the same choices on the Privacy screen', () => {
  const openPrivacy = async (user: UserEvent) => {
    await user.click(screen.getByRole('button', { name: words('nav.more') }))
    await user.click(await screen.findByRole('button', { name: new RegExp(words('more.privacy.title')) }))
    await screen.findByRole('heading', { level: 1, name: words('privacy.title') })
  }

  it('shows both map switches, off until the driver turns them on, and says what each one shares', async () => {
    const user = await openStops()
    await openPrivacy(user)
    expect(screen.getByText(words('privacy.map.own'))).toBeInTheDocument()
    expect(screen.getByText(words('privacy.map.locationText'))).toBeInTheDocument()
    expect(screen.getByText(words('stops.street.text'))).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: words('privacy.map.locationLabel') })).toHaveAttribute('aria-checked', 'false')
    const streets = screen.getByRole('switch', { name: words('stops.street.label') })
    expect(streets).toHaveAttribute('aria-checked', 'false')

    await user.click(streets)
    expect(streets).toHaveAttribute('aria-checked', 'true')
    expect(localStorage.getItem('truckie.map.streetDetail')).toBe('on')
    await user.click(streets)
    expect(localStorage.getItem('truckie.map.streetDetail')).toBeNull()
  })

  it('lets the driver take back their yes to location: the app then asks again before using it', async () => {
    const asked = phoneIsAt(-34.75, 149.72)
    const user = await openStops()
    await sayYesToLocation(user)
    await screen.findByRole('region', { name: 'Southside Service Centre' })
    expect(asked).toHaveBeenCalledTimes(1)

    await openPrivacy(user)
    const location = screen.getByRole('switch', { name: words('privacy.map.locationLabel') })
    expect(location).toHaveAttribute('aria-checked', 'true')
    await user.click(location)
    expect(location).toHaveAttribute('aria-checked', 'false')
    expect(localStorage.getItem('truckie.map.locationOk')).toBeNull()

    // Back on the map, "Near me" explains itself again and leaves the phone alone until a yes.
    await user.click(within(screen.getByRole('navigation', { name: words('nav.label') })).getByRole('link', { name: words('nav.stops') }))
    await user.click(await screen.findByRole('button', { name: words('stops.nearMe') }))
    expect(await screen.findByRole('dialog', { name: words('stops.location.title') })).toBeInTheDocument()
    expect(asked).toHaveBeenCalledTimes(1)
  })
})
