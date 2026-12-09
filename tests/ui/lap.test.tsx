/**
 * The lap of Australia, tapped through the way a driver would.
 *
 * The lap here is made up for the test: 1,000 km through four towns. The real one ships with
 * the app (public/map/lap.json). The driver is the made-up demo driver.
 */
import { render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { appSettings } from '../../app.settings.ts'
import { App } from '../../src/app/App.tsx'
import { FakeBackend } from '../../src/data/fake-backend.ts'
import type { LapFile, LapTown } from '../../src/domain/map-files.ts'
import type * as MapData from '../../src/lib/map-data.ts'
import { words, wordsPattern } from './words.ts'

const town = (name: string, km: number, at: [number, number], capital = false): LapTown => ({ name, state: 'NSW', km, at, ...(capital ? { capital: true as const } : {}) })

const LAP: LapFile = {
  version: 1,
  built: '2026-01-01',
  km: 1000,
  // No road or coast is drawn in these tests: the words on the screen are what is checked.
  line: [],
  towns: [town('Startville', 0, [150, -34], true), town('Alphaton', 100, [148, -36]), town('Bravo Bay', 400, [140, -36], true), town('Charlie Creek', 900, [150, -30])],
  land: [],
}

/** Whether the lap file can be read in this test. */
const lapFile = { works: true }

vi.mock('../../src/lib/map-data.ts', async (importOriginal) => {
  const real = await importOriginal<typeof MapData>()
  return { ...real, loadLap: () => (lapFile.works ? Promise.resolve(LAP) : Promise.reject(new Error('No lap file in this test'))) }
})

function Router({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

/** Opens the app as the demo driver, on the Today screen. */
async function openToday(): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={new FakeBackend()} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  await user.click(await screen.findByRole('button', { name: words('auth.tryDemo') }))
  await screen.findByRole('heading', { name: words('today.title') })
  return user
}

/** The demo driver's points, read off the Today screen's own progress button. */
async function pointsOnToday(): Promise<number> {
  const chip = await screen.findByRole('button', { name: wordsPattern('today.progressChip') })
  const found = wordsPattern('today.progressChip').exec(chip.getAttribute('aria-label') ?? '')
  return Number((found?.[2] ?? '').replace(/\D/g, ''))
}

async function openProgress(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: wordsPattern('today.progressChip') }))
  await screen.findByRole('heading', { level: 1, name: words('progress.title') })
}

beforeEach(() => {
  localStorage.clear()
  lapFile.works = true
})

describe('Lap of Australia', () => {
  it('puts the truck as many kilometres round the lap as the driver has points', async () => {
    const user = await openToday()
    const points = await pointsOnToday()
    expect(points).toBeGreaterThan(0)
    const km = (points * appSettings.lap.kmPerPoint) % LAP.km

    await openProgress(user)
    await user.click(await screen.findByRole('button', { name: new RegExp(words('lap.title')) }))
    await screen.findByRole('heading', { level: 1, name: words('lap.title') })

    // The big number is the distance into this lap, and the bar shows the same share.
    expect(screen.getAllByText(words('lap.km', { km: km.toLocaleString('en-AU') })).length).toBeGreaterThan(0)
    expect(screen.getByText(words('lap.ofLap', { total: '1,000' }))).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: words('lap.progress') })).toHaveAttribute('aria-valuenow', String(Math.round((km / LAP.km) * 100)))

    // It says in words what the picture shows.
    expect(screen.getByRole('img', { name: words('lap.picture', { km: km.toLocaleString('en-AU'), total: '1,000' }) })).toBeInTheDocument()

    // It is honest about what moves the truck.
    expect(screen.getByText(words('lap.howPoints', { km: appSettings.lap.kmPerPoint }))).toBeInTheDocument()
    expect(screen.getByText(words('points.principle'))).toBeInTheDocument()
  })

  it('lists the road ahead, then every town when asked', async () => {
    const user = await openToday()
    await openProgress(user)
    await user.click(await screen.findByRole('button', { name: new RegExp(words('lap.title')) }))
    await screen.findByRole('heading', { level: 2, name: words('lap.aheadTitle') })
    const rows = () => within(within(screen.getByRole('main')).getByRole('list')).getAllByRole('listitem')
    expect(within(rows()[0]!).getByText(words('lap.youAreHere'))).toBeInTheDocument()

    const more = screen.getByRole('button', { name: words('lap.everyTown') })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    await user.click(more)
    await screen.findByRole('heading', { level: 2, name: words('lap.townsTitle') })
    // Every town once, the truck, and the run back to the start.
    expect(rows()).toHaveLength(LAP.towns.length + 2)
    expect(within(rows()[0]!).getByText('Startville')).toBeInTheDocument()
    expect(within(rows().at(-1)!).getByText(words('lap.backToStart', { town: 'Startville' }))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: words('lap.fewerTowns') })).toHaveAttribute('aria-expanded', 'true')
  })

  it('leaves the Progress screen working when the lap cannot be read', async () => {
    lapFile.works = false
    const user = await openToday()
    await openProgress(user)
    await screen.findByRole('heading', { level: 2, name: words('progress.trophiesTitle') })
    expect(screen.queryByRole('button', { name: new RegExp(words('lap.title')) })).toBeNull()
  })

  it('offers to try again when the lap cannot be read', async () => {
    const user = await openToday()
    await openProgress(user)
    const card = await screen.findByRole('button', { name: new RegExp(words('lap.title')) })
    lapFile.works = false
    await user.click(card)
    expect(await screen.findByText(words('lap.failed.title'))).toBeInTheDocument()

    lapFile.works = true
    await user.click(screen.getByRole('button', { name: words('lap.failed.retry') }))
    expect(await screen.findByRole('progressbar', { name: words('lap.progress') })).toBeInTheDocument()
  })
})
