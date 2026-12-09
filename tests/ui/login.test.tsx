/**
 * Login tests, done the way a driver would do it: tapping through the real screens.
 *
 * The server here is a pretend one that lives in memory (src/data/fake-backend.ts).
 * The same rules are tested against a real database in tests/db.
 */
import { render, screen, waitFor } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { App } from '../../src/app/App.tsx'
import { TruckieDb, dbNameForUser } from '../../src/data/db.ts'
import { FakeBackend } from '../../src/data/fake-backend.ts'

/** Made up for the tests. Not a real person or a real password. */
const EMAIL = 'test.driver@example.test'
const PASSWORD = 'made-up-password-123'
const HEALTH_TABLES = ['settings', 'shiftDays', 'checkins', 'taskDone', 'routineDone', 'habits', 'habitLogs', 'bodyEntries', 'ausdrisk', 'coachMessages']

function Router({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

/** Opens the app and answers "Are you parked?". */
async function openApp(backend: FakeBackend): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={backend} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: "Yes, I'm parked" }))
  return user
}

async function fillSignUp(user: UserEvent, password = PASSWORD) {
  await user.click(await screen.findByRole('button', { name: 'Create account' }))
  await user.type(screen.getByLabelText('What should we call you?'), 'Testy')
  await user.type(screen.getByLabelText('Email'), EMAIL)
  await user.type(screen.getByLabelText('Password'), password)
}

async function enterCode(user: UserEvent, code: string) {
  const box = await screen.findByLabelText('Access code')
  await user.clear(box)
  await user.type(box, code)
  await user.click(screen.getByRole('button', { name: 'Continue' }))
}

async function agreeAndSetUp(user: UserEvent) {
  await screen.findByRole('heading', { name: 'Before you start' })
  await user.click(screen.getByRole('switch', { name: 'I am 18 or over' }))
  await user.click(screen.getByRole('switch', { name: /keeping my health information/ }))
  await user.click(screen.getByRole('button', { name: 'I agree. Continue' }))
  await user.click(await screen.findByRole('radio', { name: /Night shifts/ }))
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  await user.click(await screen.findByRole('button', { name: 'Start' }))
  await screen.findByRole('heading', { name: 'Today' })
}

/** Sign-up, access code, consent and set-up, all the way to the Today screen. */
async function newDriver(backend: FakeBackend): Promise<UserEvent> {
  const user = await openApp(backend)
  await fillSignUp(user)
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  await enterCode(user, 'TEST-CODE')
  await agreeAndSetUp(user)
  return user
}

beforeEach(() => {
  localStorage.clear()
})

describe('Are you parked?', () => {
  it('blocks the whole app until the driver answers', async () => {
    render(<App backend={new FakeBackend()} Router={Router} />)
    await screen.findByRole('heading', { name: 'Are you parked?' })
    // The app underneath cannot be reached.
    expect(screen.queryByRole('button', { name: 'Try the demo' })).toBeNull()
  })

  it('locks the app when the driver says they are driving, until they have parked', async () => {
    const user = userEvent.setup()
    render(<App backend={new FakeBackend()} Router={Router} />)
    await user.click(await screen.findByRole('button', { name: "No, I'm driving" }))
    await screen.findByRole('heading', { name: 'Eyes on the road' })
    expect(screen.queryByRole('button', { name: 'Try the demo' })).toBeNull()

    await user.click(screen.getByRole('button', { name: "I'm parked now" }))
    expect(await screen.findByRole('button', { name: 'Try the demo' })).toBeInTheDocument()
  })
})

describe('Creating an account', () => {
  it('takes a new driver from sign-up, through the access code and consent, to Today', async () => {
    const backend = new FakeBackend()
    const user = await openApp(backend)
    await fillSignUp(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    // A wrong code does not let them in.
    await enterCode(user, 'WRONG-CODE')
    expect(await screen.findByText('That code did not work. Check it and try again.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Before you start' })).toBeNull()

    // The right code does, and the first thing they see is the consent screen.
    await enterCode(user, 'TEST-CODE')
    await screen.findByRole('heading', { name: 'Before you start' })

    // They cannot go on without ticking both boxes.
    expect(screen.getByRole('button', { name: 'I agree. Continue' })).toBeDisabled()
    // Nothing about their health has gone to the server before they agree.
    expect(backend.pushes.filter((p) => HEALTH_TABLES.includes(p.table))).toEqual([])
    expect(backend.serverRows(EMAIL, 'consents')).toEqual([])

    await agreeAndSetUp(user)
    expect(await screen.findByText("G'day, Testy")).toBeInTheDocument()

    // Their "yes" is recorded on the server, with the date.
    await waitFor(() => expect(backend.serverRows(EMAIL, 'consents').some((row) => row.kind === 'core' && row.granted === true)).toBe(true), { timeout: 10_000 })
  })

  it('does not accept a short password', async () => {
    const backend = new FakeBackend()
    const user = await openApp(backend)
    await fillSignUp(user, 'short')
    expect(screen.getByRole('button', { name: 'Create account' })).toBeDisabled()
    expect(await backend.getSession()).toBeNull()
  })

  it('lets someone say "No thanks" at the consent screen, and keeps nothing', async () => {
    const backend = new FakeBackend()
    const user = await openApp(backend)
    await fillSignUp(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await enterCode(user, 'TEST-CODE')
    await screen.findByRole('heading', { name: 'Before you start' })

    await user.click(screen.getByRole('button', { name: 'No thanks' }))
    await screen.findByRole('button', { name: 'Try the demo' })
    expect(await backend.getSession()).toBeNull()
    expect(backend.serverRows(EMAIL, 'consents')).toEqual([])
    expect(backend.pushes.filter((p) => HEALTH_TABLES.includes(p.table))).toEqual([])
  })
})

describe('Signing in', () => {
  it('refuses a wrong password, then lets the driver in with the right one', async () => {
    const backend = new FakeBackend()
    await backend.signUp({ email: EMAIL, password: PASSWORD, displayName: 'Testy' })
    await backend.redeemAccessCode('TEST-CODE')
    await backend.signOut()

    const user = await openApp(backend)
    await user.click(await screen.findByRole('button', { name: 'Sign in' }))
    await user.type(screen.getByLabelText('Email'), EMAIL)
    await user.type(screen.getByLabelText('Password'), 'not-the-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('That email or password is not right.')
    expect(await backend.getSession()).toBeNull()

    await user.clear(screen.getByLabelText('Password'))
    await user.type(screen.getByLabelText('Password'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await screen.findByRole('heading', { name: 'Before you start' })
  })

  it('asks for the access code when an account has not used one yet', async () => {
    const backend = new FakeBackend()
    await backend.signUp({ email: EMAIL, password: PASSWORD, displayName: 'Testy' })
    await backend.signOut()

    const user = await openApp(backend)
    await user.click(await screen.findByRole('button', { name: 'Sign in' }))
    await user.type(screen.getByLabelText('Email'), EMAIL)
    await user.type(screen.getByLabelText('Password'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await screen.findByRole('heading', { name: 'Enter your access code' })
  })
})

describe('Signing out', () => {
  it('wipes the phone, and signing in again brings everything back from the server', async () => {
    const backend = new FakeBackend()
    const user = await newDriver(backend)
    const session = await backend.getSession()
    expect(session).not.toBeNull()
    const store = dbNameForUser(session!.userId)
    expect((await indexedDB.databases()).map((d) => d.name)).toContain(store)

    await user.click(await screen.findByRole('button', { name: 'More' }))
    await user.click(await screen.findByRole('button', { name: /^Settings/ }))
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))

    await screen.findByRole('button', { name: 'Try the demo' })
    expect(await backend.getSession()).toBeNull()
    // Nothing of theirs is left on the phone.
    expect((await indexedDB.databases()).map((d) => d.name)).not.toContain(store)

    // Signing in again: no consent screen and no set-up, because the server remembers.
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await user.type(screen.getByLabelText('Email'), EMAIL)
    await user.type(screen.getByLabelText('Password'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await screen.findByRole('heading', { name: 'Today' })
    expect(await screen.findByText("G'day, Testy")).toBeInTheDocument()
  })
})

describe('When the server ends the sign-in (not the driver)', () => {
  const storeNames = async () => (await indexedDB.databases()).map((d) => d.name)
  const everythingSent = (backend: FakeBackend) =>
    waitFor(() => expect(backend.serverRows(EMAIL, 'settings')[0]?.onboardedAt).toBeTruthy(), { timeout: 10_000 })

  /** Saves something on the phone as if the driver had tapped it with no signal. */
  async function tapWithNoSignal(store: string) {
    const db = new TruckieDb(store)
    await db.checkins.put({ localDate: '2026-03-12', area: 'eat', value: 3, updatedAt: '2026-03-12T08:00:00.000000Z', dirty: 1 })
    db.close()
  }

  it('goes back to the welcome screen, says why, and leaves nothing on the phone', async () => {
    const backend = new FakeBackend()
    await newDriver(backend)
    const store = dbNameForUser((await backend.getSession())!.userId)
    await everythingSent(backend)

    backend.endSessionFromServer()
    expect(await screen.findByText('You have been signed out. Sign in again to carry on.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Today' })).toBeNull()
    await waitFor(async () => expect(await storeNames()).not.toContain(store))
  })

  it('keeps anything that had not been sent, and sends it once the driver signs in again', async () => {
    const backend = new FakeBackend()
    const user = await newDriver(backend)
    const store = dbNameForUser((await backend.getSession())!.userId)
    await everythingSent(backend)
    backend.offline = true
    await tapWithNoSignal(store)

    backend.endSessionFromServer()
    await screen.findByText('You have been signed out. Sign in again to carry on.')
    expect(await storeNames()).toContain(store)
    expect(backend.serverRows(EMAIL, 'checkins')).toEqual([])

    backend.offline = false
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await user.type(screen.getByLabelText('Email'), EMAIL)
    await user.type(screen.getByLabelText('Password'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await screen.findByRole('heading', { name: 'Today' })
    // The notice has gone, and the tap made with no signal has reached the server.
    expect(screen.queryByText('You have been signed out. Sign in again to carry on.')).toBeNull()
    await waitFor(() => expect(backend.serverRows(EMAIL, 'checkins')).toHaveLength(1), { timeout: 10_000 })
  })

  it('clears out what one driver left behind as soon as someone else signs in on the same phone', async () => {
    const backend = new FakeBackend()
    const user = await newDriver(backend)
    const firstStore = dbNameForUser((await backend.getSession())!.userId)
    await everythingSent(backend)
    backend.offline = true
    await tapWithNoSignal(firstStore)
    backend.endSessionFromServer()
    await screen.findByText('You have been signed out. Sign in again to carry on.')
    expect(await storeNames()).toContain(firstStore)

    // A different driver creates an account on this phone.
    backend.offline = false
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await user.type(screen.getByLabelText('What should we call you?'), 'Other')
    await user.type(screen.getByLabelText('Email'), 'other.driver@example.test')
    await user.type(screen.getByLabelText('Password'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await screen.findByRole('heading', { name: 'Enter your access code' })

    const names = await storeNames()
    expect(names).not.toContain(firstStore)
    expect(names).toContain(dbNameForUser((await backend.getSession())!.userId))
    // The first driver's unsent tap was never sent under anyone's name.
    expect(backend.serverRows(EMAIL, 'checkins')).toEqual([])
    expect(backend.serverRows('other.driver@example.test', 'checkins')).toEqual([])
  })

  it('does not show the notice after an ordinary sign-out', async () => {
    const backend = new FakeBackend()
    const user = await newDriver(backend)
    await everythingSent(backend)
    await user.click(await screen.findByRole('button', { name: 'More' }))
    await user.click(await screen.findByRole('button', { name: /^Settings/ }))
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    await screen.findByRole('button', { name: 'Try the demo' })
    expect(screen.queryByText('You have been signed out. Sign in again to carry on.')).toBeNull()
  })
})

describe('The demo', () => {
  it('opens with a made-up driver and sends nothing anywhere', async () => {
    const backend = new FakeBackend()
    const user = await openApp(backend)
    await user.click(await screen.findByRole('button', { name: 'Try the demo' }))
    await screen.findByRole('heading', { name: 'Today' })
    expect(await screen.findByText("G'day, Sam")).toBeInTheDocument()

    expect(await backend.getSession()).toBeNull()
    expect(backend.pushes).toEqual([])
    expect(backend.aiCalls).toEqual([])
  })
})
