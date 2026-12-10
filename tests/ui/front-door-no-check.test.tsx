/**
 * The driver app with only the 2-minute starting check switched OFF in app.settings.ts
 * (startingCheck: false), and the rest of the new front door left on.
 *
 * A visitor to the demo can still start as a new driver, through the short set-up. The two
 * lights still show on Today. The checks are asked for by the "next up" card, as they were before.
 */
import { render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type * as Settings from '../../app.settings.ts'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { App } from '../../src/app/App.tsx'
import { NoBackend } from '../../src/data/backend.ts'
import type { LapFile } from '../../src/domain/map-files.ts'
import type * as MapData from '../../src/lib/map-data.ts'
import { freshPhone } from './fresh.ts'
import { agreeAndSetUp } from './set-up.ts'
import { words } from './words.ts'

vi.mock('../../app.settings.ts', async (importOriginal) => {
  const real = await importOriginal<typeof Settings>()
  return { ...real, appSettings: { ...real.appSettings, features: { ...real.appSettings.features, startingCheck: false } } }
})

const LAP: LapFile = { version: 1, built: '2026-01-01', km: 1000, line: [], towns: [{ name: 'Startville', state: 'NSW', km: 0, at: [150, -34], capital: true }], land: [] }
vi.mock('../../src/lib/map-data.ts', async (importOriginal) => {
  const real = await importOriginal<typeof MapData>()
  return { ...real, loadLap: () => Promise.resolve(LAP) }
})

const door = content.frontDoor

function Router({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

async function openApp(): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={new NoBackend()} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  await screen.findByRole('heading', { level: 1, name: appSettings.name })
  return user
}

beforeEach(freshPhone)

describe('With only the starting check switched off', () => {
  it('has that one switch off for this test', () => {
    const f = appSettings.features
    expect([f.startingCheck, f.whereYouStand, f.tiredNow, f.demoFreshStart]).toEqual([false, true, true, true])
  })

  it('a visitor can still start as a new driver, through the short set-up', async () => {
    const user = await openApp()
    // The button does not promise a check that is switched off.
    expect(screen.queryByRole('button', { name: words('auth.startCheck') })).toBeNull()
    await user.click(screen.getByRole('button', { name: words('auth.startFresh') }))
    await screen.findByRole('heading', { name: words('onboarding.consent.title') })
    expect(screen.getByText(words('auth.demoFreshWarning'))).toBeInTheDocument()
    await agreeAndSetUp(user, { roster: 'day' })

    // Today: the two lights are there, with nothing checked yet. No starting-checks card.
    expect(screen.getByText(words('common.demoStripFresh'))).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 2, name: door.report.title })).toBeInTheDocument()
    for (const goal of door.goals) expect(within(await screen.findByRole('button', { name: new RegExp(`^${goal.name}`) })).getByText(words('body.light.none'))).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: door.starting.title })).toBeNull()
    // The snore check is asked for by the "next up" card instead.
    expect(await screen.findByRole('heading', { level: 2, name: content.longHaul.yearly.snoreCheck.title })).toBeInTheDocument()
  })
})
