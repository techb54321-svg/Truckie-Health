/**
 * The driver app with every part of the upgrade switched OFF in app.settings.ts:
 * no Stops map, no guided stretch (the "pitStop" switch), no lap of Australia, and pictures that stand still.
 *
 * Each new part has its own switch, so it can be taken out without breaking anything else.
 * This test flips them all for itself, so it runs whichever way they are set.
 */
import { render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type * as Settings from '../../app.settings.ts'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { App } from '../../src/app/App.tsx'
import { FakeBackend } from '../../src/data/fake-backend.ts'
import type { LapFile } from '../../src/domain/map-files.ts'
import type * as MapData from '../../src/lib/map-data.ts'
import { freshPhone } from './fresh.ts'
import { words } from './words.ts'

vi.mock('../../app.settings.ts', async (importOriginal) => {
  const real = await importOriginal<typeof Settings>()
  const off = { stopsMap: false, nearMe: false, onlineStreetDetail: false, pitStop: false, lapOfAustralia: false, animatedRoutines: false }
  return { ...real, appSettings: { ...real.appSettings, features: { ...real.appSettings.features, ...off } } }
})

// A lap file that loads at once. With the lap switched on, its card would show on Today and Progress.
const LAP: LapFile = { version: 1, built: '2026-01-01', km: 1000, line: [], towns: [{ name: 'Startville', state: 'NSW', km: 0, at: [150, -34], capital: true }], land: [] }
vi.mock('../../src/lib/map-data.ts', async (importOriginal) => {
  const real = await importOriginal<typeof MapData>()
  return { ...real, loadLap: () => Promise.resolve(LAP) }
})

function Router({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

async function openDemo(): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={new FakeBackend()} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  await user.click(await screen.findByRole('button', { name: words('auth.tryDemo') }))
  await screen.findByRole('heading', { name: words('today.title') })
  return user
}

async function openFromMore(user: UserEvent, row: 'programs' | 'progress' | 'privacy') {
  await user.click(screen.getByRole('button', { name: words('nav.more') }))
  await user.click(await screen.findByRole('button', { name: new RegExp(words(`more.${row}.title`)) }))
}

beforeEach(freshPhone)
afterEach(() => {
  vi.restoreAllMocks()
})

describe('With every part of the upgrade switched off', () => {
  it('has the switches off for this test', () => {
    const f = appSettings.features
    expect([f.stopsMap, f.nearMe, f.onlineStreetDetail, f.pitStop, f.lapOfAustralia, f.animatedRoutines]).toEqual([false, false, false, false, false, false])
  })

  it('the day still has the check-in and the three small things, with no stretch step and no lap', async () => {
    const user = await openDemo()
    // With the three lights on, the day's steps are one tap from Today, under "More for today". The row does not promise a stretch.
    if (appSettings.features.threeRisks) {
      const row = await screen.findByRole('button', { name: new RegExp(`^${words('today.three.more.title')}`) })
      expect(row).toHaveTextContent(words('today.three.more.textNoStretch'))
      await user.click(row)
      await screen.findByRole('heading', { level: 1, name: words('today.three.more.title') })
    }
    const main = screen.getByRole('main')
    expect(await within(main).findAllByRole('button', { pressed: false })).not.toHaveLength(0)
    expect(main.querySelectorAll('ol > li > button[aria-pressed]')).toHaveLength(3)
    // The check-in is answered right on that screen, inside step 1.
    const step = (number: number, name: string) => words('today.steps.stepName', { number, name: words(`today.steps.${name}.title`) })
    const checkin = within(screen.getByRole('region', { name: step(1, 'checkin') }))
    const firstQuestion = content.checkins.items.find((item) => item.area === 'move')!.question
    expect(await checkin.findByRole('group', { name: firstQuestion })).toBeInTheDocument()

    // The day has four steps, not five: there is no stretch step, and nothing opens a guided screen.
    expect(screen.getByText(words('today.steps.count', { done: 1, total: 4 }))).toBeInTheDocument()
    expect(screen.queryByText(words('today.steps.stretch.title'))).toBeNull()
    expect(checkin.queryByRole('button', { name: words('common.start') })).toBeNull()
    expect(screen.queryByRole('button', { name: words('today.steps.carryOn') })).toBeNull()
    // No step has a main button, because nothing is walked through. (The check on offer under the steps keeps a quiet "Start".)
    expect(main.querySelectorAll('button.bg-brand')).toHaveLength(0)
    // With no finish screen, the day's tip sits under the steps.
    expect(screen.getByRole('heading', { name: words('today.tipTitle') })).toBeInTheDocument()
    expect(screen.queryByText(words('lap.title'))).toBeNull()
  })

  it('has no Stops tab, and the other tabs are still there', async () => {
    await openDemo()
    const tabs = within(screen.getByRole('navigation', { name: words('nav.label') }))
    expect(tabs.queryByRole('link', { name: words('nav.stops') })).toBeNull()
    for (const tab of ['today', 'body', 'coach']) expect(tabs.getByRole('link', { name: words(`nav.${tab}`) })).toBeInTheDocument()
  })

  it('shows no lap on the Progress screen', async () => {
    const user = await openDemo()
    await openFromMore(user, 'progress')
    await screen.findByRole('heading', { level: 1, name: words('progress.title') })
    expect(screen.queryByText(words('lap.title'))).toBeNull()
  })

  it('shows no map or location switches on the Privacy screen', async () => {
    const user = await openDemo()
    await openFromMore(user, 'privacy')
    await screen.findByRole('heading', { level: 1, name: words('privacy.title') })
    expect(screen.queryByText(words('privacy.map.title'))).toBeNull()
    expect(screen.queryByRole('switch', { name: words('privacy.map.locationLabel') })).toBeNull()
    expect(screen.queryByRole('switch', { name: words('stops.street.label') })).toBeNull()
  })

  it('still plays a routine, with a picture that stands still', async () => {
    const user = await openDemo()
    await openFromMore(user, 'programs')
    const routine = content.routines.items[0]!
    await user.click(await screen.findByRole('button', { name: new RegExp(routine.name) }))
    const frames = vi.spyOn(window, 'requestAnimationFrame')
    await user.click(await screen.findByRole('button', { name: words('programs.startRoutine') }))
    await screen.findByRole('timer')
    const shows = (content.routinePictures.items as Record<string, { shows: string }>)[routine.steps[0]!.picture]!.shows
    expect(screen.getByRole('img', { name: shows })).toBeInTheDocument()
    expect(frames).not.toHaveBeenCalled()
  })
})
