/**
 * "This demo has changed": asked ONCE of someone who comes back to a demo that an earlier
 * version of the app left on their phone, so they can see the new first-time path from the start.
 *
 * What these tests hold the app to:
 *   - a demo started on this version never asks
 *   - a demo left by an earlier version asks once, after the "Are you parked?" check
 *   - "Keep going" changes nothing, and the question does not come back
 *   - "Start from the beginning" clears the demo and goes back to the welcome screen
 *   - someone still in set-up is not asked, and neither is anyone where sign-in is switched on
 */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { appSettings } from '../../app.settings.ts'
import { App } from '../../src/app/App.tsx'
import { NoBackend, type Backend } from '../../src/data/backend.ts'
import { DEMO_DB } from '../../src/data/db.ts'
import { FakeBackend } from '../../src/data/fake-backend.ts'
import { demoIsCurrent } from '../../src/lib/prefs.ts'
import { freshPhone } from './fresh.ts'
import { words } from './words.ts'

/** Where the phone keeps which demo it last started (see src/lib/prefs.ts). */
const STAMP = 'truckie.demoTour'

function Router({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

/** Opens the app and says "I'm parked". */
async function open(backend: Backend = new NoBackend()): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={backend} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  return user
}

/** Starts the made-up driver's demo and waits for the Today screen. */
async function startDemo(backend?: Backend): Promise<UserEvent> {
  const user = await open(backend)
  await user.click(await screen.findByRole('button', { name: words('auth.tryDemo') }))
  await todayIsDrawn()
  return user
}

async function todayIsDrawn() {
  await screen.findByRole('heading', { level: 1, name: words('today.title') })
  await waitFor(() => expect(screen.getByRole('main').querySelectorAll('ol > li > button[aria-pressed]')).toHaveLength(3))
}

/** Closes the app, and makes the phone look the way an earlier version of the demo left it. */
function closeAsEarlierVersion(stamp: string | null = null) {
  cleanup()
  if (stamp === null) localStorage.removeItem(STAMP)
  else localStorage.setItem(STAMP, stamp)
}

const prompt = () => screen.queryByRole('dialog', { name: words('auth.demoChanged.title') })

beforeEach(freshPhone)

describe('"This demo has changed"', () => {
  it('has the switch on for this test', () => {
    expect(appSettings.features.demoFreshStart).toBe(true)
  })

  it('is not asked of someone starting the demo on this version, or coming back to it', async () => {
    await startDemo()
    expect(prompt()).toBeNull()
    expect(demoIsCurrent()).toBe(true)

    cleanup()
    await open()
    await todayIsDrawn()
    expect(prompt()).toBeNull()
  })

  it('is asked once of someone coming back to an earlier demo, and "Keep going" changes nothing', async () => {
    const user = await startDemo()
    // Tick one small thing, so there is something of theirs to keep.
    const toDo = [...screen.getByRole('main').querySelectorAll<HTMLElement>('ol > li > button[aria-pressed="false"]')]
    expect(toDo.length).toBeGreaterThan(0)
    await user.click(toDo[0]!)
    await waitFor(() => expect(screen.getByRole('main').querySelectorAll('ol > li > button[aria-pressed="false"]')).toHaveLength(toDo.length - 1))

    closeAsEarlierVersion()
    const again = userEvent.setup()
    render(<App backend={new NoBackend()} Router={Router} />)
    // "Are you parked?" still comes first.
    const parked = await screen.findByRole('button', { name: words('parked.yes') })
    await again.click(parked)

    const sheet = within(await screen.findByRole('dialog', { name: words('auth.demoChanged.title') }))
    expect(sheet.getByText(words('auth.demoChanged.text'))).toBeInTheDocument()
    // It says plainly what starting again does.
    expect(sheet.getByText(words('auth.demoChanged.clears'))).toBeInTheDocument()
    expect(sheet.getByRole('button', { name: words('auth.demoChanged.restart') })).toBeInTheDocument()

    await again.click(sheet.getByRole('button', { name: words('auth.demoChanged.keep') }))
    await waitFor(() => expect(prompt()).toBeNull())
    // Still on Today, with the tick from before.
    await todayIsDrawn()
    expect(screen.getByRole('main').querySelectorAll('ol > li > button[aria-pressed="false"]')).toHaveLength(toDo.length - 1)
    expect(demoIsCurrent()).toBe(true)

    // Asked once. Opening the app again does not ask again.
    cleanup()
    await open()
    await todayIsDrawn()
    expect(prompt()).toBeNull()
  })

  it('"Start from the beginning" clears the demo and goes back to the welcome screen', async () => {
    await startDemo()
    closeAsEarlierVersion('an-earlier-tour')
    const user = await open()
    const sheet = within(await screen.findByRole('dialog', { name: words('auth.demoChanged.title') }))
    await user.click(sheet.getByRole('button', { name: words('auth.demoChanged.restart') }))

    // Back at the welcome screen, with the way in for a new driver.
    await screen.findByRole('heading', { level: 1, name: appSettings.name })
    expect(await screen.findByRole('button', { name: words('auth.startCheck') })).toBeInTheDocument()
    expect(prompt()).toBeNull()
    // What the demo saved on this phone is gone.
    await waitFor(async () => expect((await indexedDB.databases()).map((d) => d.name)).not.toContain(DEMO_DB))

    // And the app opens on the welcome screen next time, not in the old demo.
    cleanup()
    await open()
    await screen.findByRole('heading', { level: 1, name: appSettings.name })
    expect(screen.queryByRole('heading', { level: 1, name: words('today.title') })).toBeNull()
  })

  it('is not asked of someone who is still in set-up', async () => {
    const user = await open()
    await user.click(await screen.findByRole('button', { name: words('auth.startCheck') }))
    await screen.findByRole('heading', { name: words('onboarding.consent.title') })

    closeAsEarlierVersion()
    await open()
    // They are at the start already, so there is nothing to offer.
    await screen.findByRole('heading', { name: words('onboarding.consent.title') })
    expect(prompt()).toBeNull()
    expect(demoIsCurrent()).toBe(true)
  })

  it('is not asked where sign-in is switched on, because the welcome screen there has no new-driver demo', async () => {
    const backend = new FakeBackend()
    expect(backend.configured).toBe(true)
    await startDemo(backend)
    closeAsEarlierVersion()
    await open(new FakeBackend())
    await todayIsDrawn()
    expect(prompt()).toBeNull()
  })
})
