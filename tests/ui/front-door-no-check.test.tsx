/**
 * The driver app with only the 2-minute starting check switched OFF in app.settings.ts
 * (startingCheck: false), and the rest of the new front door left on.
 *
 * A visitor to the demo can still start as a new driver, through the short set-up. Today still
 * leads with the three lights, none of them checked yet, and the first check is on offer under
 * them. Body check says the same.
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
    expect(screen.queryByRole('button', { name: words('auth.startCheckThree') })).toBeNull()
    await user.click(screen.getByRole('button', { name: words('auth.startFresh') }))
    await screen.findByRole('heading', { name: words('onboarding.consent.title') })
    expect(screen.getByText(words('auth.demoFreshWarning'))).toBeInTheDocument()
    await agreeAndSetUp(user, { roster: 'day' })

    // Today: the three lights first. None has been checked, and each row says so.
    expect(screen.getByText(words('common.demoStripFresh'))).toBeInTheDocument()
    const box = await screen.findByRole('region', { name: words('today.three.checksTitle') })
    expect(within(box).getByText(words('today.steps.count', { done: 0, total: door.goals.length }))).toBeInTheDocument()
    for (const goal of door.goals) expect(within(box).getByText(goal.name).closest('button')).toHaveTextContent(words('today.three.notChecked'))
    // Under them, the first check on offer is sleep: the whole of it, as set-up asked nothing.
    const sleepGoal = door.goals[0]
    const next = within(await screen.findByRole('region', { name: words('today.three.nextCheck', { name: sleepGoal.name }) }))
    expect(next.getByText(sleepGoal.check.text)).toBeInTheDocument()
    expect(next.getByText(new RegExp(door.starting.title))).toBeInTheDocument()
    expect(next.getByRole('button', { name: words('common.start') }).className).toContain('bg-brand')
    // Body check says the same: no light yet for any of the three.
    await user.click(within(screen.getByRole('navigation', { name: words('nav.label') })).getByRole('link', { name: words('nav.body') }))
    await screen.findByRole('heading', { level: 1, name: words('body.title') })
    for (const goal of door.goals) {
      const heading = within(await screen.findByRole('region', { name: goal.name })).getByRole('heading', { level: 2, name: goal.name }).parentElement!
      expect(within(heading).getByText(words('body.light.none'))).toBeInTheDocument()
    }
  })
})
