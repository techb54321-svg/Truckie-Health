/**
 * The driver app with the new front door switched OFF in app.settings.ts:
 * no 2-minute starting check, no starting checks on Today, no goal groups on Body check,
 * no "Tired right now?" and no way for a visitor to start as a new driver in the demo.
 *
 * Each part has its own switch, so any of them can be taken out before launch (for example
 * if the clinical reviewer says no) without breaking the rest. With all four off the app
 * goes back to how it was. This test flips them for itself, so it runs whichever way they are set.
 */
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type * as Settings from '../../app.settings.ts'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { App } from '../../src/app/App.tsx'
import { NoBackend, type Backend } from '../../src/data/backend.ts'
import { FakeBackend } from '../../src/data/fake-backend.ts'
import type { LapFile } from '../../src/domain/map-files.ts'
import type * as MapData from '../../src/lib/map-data.ts'
import { freshPhone } from './fresh.ts'
import { agreeAndSetUp } from './set-up.ts'
import { words, wordsAnywhere } from './words.ts'

vi.mock('../../app.settings.ts', async (importOriginal) => {
  const real = await importOriginal<typeof Settings>()
  // The three lights are off too: without "Where you stand" there are no lights to build Today around.
  const off = { startingCheck: false, whereYouStand: false, tiredNow: false, demoFreshStart: false, threeRisks: false }
  return { ...real, appSettings: { ...real.appSettings, features: { ...real.appSettings.features, ...off } } }
})

const LAP: LapFile = { version: 1, built: '2026-01-01', km: 1000, line: [], towns: [{ name: 'Startville', state: 'NSW', km: 0, at: [150, -34], capital: true }], land: [] }
vi.mock('../../src/lib/map-data.ts', async (importOriginal) => {
  const real = await importOriginal<typeof MapData>()
  return { ...real, loadLap: () => Promise.resolve(LAP) }
})

const door = content.frontDoor
const snore = content.snoreCheck
const longHaul = content.longHaul

/** Made up for the tests. Not a real person or a real password. */
const EMAIL = 'old.way@example.test'
const PASSWORD = 'made-up-password-789'

function Router({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

async function openApp(backend: Backend): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={backend} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  await screen.findByRole('heading', { level: 1, name: appSettings.name })
  return user
}

async function openDemo(backend: Backend = new FakeBackend()): Promise<UserEvent> {
  const user = await openApp(backend)
  await user.click(screen.getByRole('button', { name: words('auth.tryDemo') }))
  await screen.findByRole('heading', { name: words('today.title') })
  return user
}

/** Sign-up and the access code, as far as the consent screen. */
async function signUp(backend: FakeBackend): Promise<UserEvent> {
  const user = await openApp(backend)
  await user.click(screen.getByRole('button', { name: words('auth.createAccount') }))
  await user.type(screen.getByLabelText(words('auth.name')), 'Testy')
  await user.type(screen.getByLabelText(words('auth.email')), EMAIL)
  await user.type(screen.getByLabelText(words('auth.password')), PASSWORD)
  await user.click(screen.getByRole('button', { name: words('auth.createAccount') }))
  const box = await screen.findByLabelText(words('auth.codeLabel'))
  await user.clear(box)
  await user.type(box, 'TEST-CODE')
  await user.click(screen.getByRole('button', { name: words('common.continue') }))
  await screen.findByRole('heading', { name: words('onboarding.consent.title') })
  return user
}

const tabs = () => within(screen.getByRole('navigation', { name: words('nav.label') }))
const oneMoreCards = () => screen.queryAllByRole('region', { name: words('today.oneMore.title') })

/** The one other thing on Today, once it has the heading we are waiting for. */
async function oneMoreCard(title: string): Promise<HTMLElement> {
  await screen.findByRole('heading', { level: 3, name: title })
  const cards = oneMoreCards()
  expect(cards).toHaveLength(1)
  return cards[0]!
}

/** Today has finished drawing once its three small things are on the screen. */
async function todayIsDrawn() {
  await waitFor(() => expect(screen.getByRole('main').querySelectorAll('ol > li > button[aria-pressed]')).toHaveLength(3))
}

const stepOne = () => screen.getByRole('region', { name: words('today.steps.stepName', { number: 1, name: words('today.steps.checkin.title') }) })

beforeEach(freshPhone)

describe('With the new front door switched off', () => {
  it('has the switches off for this test', () => {
    const f = appSettings.features
    expect([f.startingCheck, f.whereYouStand, f.tiredNow, f.demoFreshStart]).toEqual([false, false, false, false])
  })

  it('the welcome screen offers the made-up driver only, and says sign-in is not switched on', async () => {
    await openApp(new NoBackend())
    expect(screen.queryByRole('button', { name: words('auth.startCheck') })).toBeNull()
    expect(screen.queryByRole('button', { name: words('auth.startFresh') })).toBeNull()
    expect(screen.getByRole('button', { name: words('auth.tryDemo') })).toBeInTheDocument()
    expect(screen.getByText(words('auth.notConnected'))).toBeInTheDocument()
    expect(screen.getByText(words('common.demoStrip'))).toBeInTheDocument()
    // "How it works" leaves out the check that is switched off.
    const how = screen.getByRole('heading', { level: 2, name: words('auth.how.title') }).nextElementSibling as HTMLElement
    expect(within(how).getAllByRole('listitem')).toHaveLength(2)
    expect(within(how).queryByText(words('auth.how.check.title'))).toBeNull()
  })

  it('set-up is consent, the usual week and a program, with every program listed', async () => {
    const backend = new FakeBackend()
    const user = await signUp(backend)
    expect(screen.getByText(words('onboarding.step', { step: 1, total: 3 }))).toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: words('onboarding.consent.adult') }))
    await user.click(screen.getByRole('switch', { name: wordsAnywhere('onboarding.consent.agree') }))
    await user.click(screen.getByRole('button', { name: words('onboarding.consent.continue') }))
    await user.click(await screen.findByRole('radio', { name: wordsAnywhere('onboarding.roster.day') }))
    await user.click(screen.getByRole('button', { name: words('common.continue') }))

    // Straight to the program step: no sleep question, no snore questions, no "Where you stand".
    await screen.findByRole('heading', { level: 1, name: words('onboarding.program.title') })
    expect(screen.getByText(words('onboarding.step', { step: 3, total: 3 }))).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: door.sleepTap.question })).toBeNull()
    const choices = within(screen.getByRole('radiogroup', { name: words('onboarding.program.title') }))
    expect(choices.getAllByRole('radio')).toHaveLength(content.programs.items.length)
    expect(screen.queryByText(words('onboarding.check.suggested'))).toBeNull()
    expect(screen.queryByRole('button', { name: words('onboarding.check.otherPrograms') })).toBeNull()

    await user.click(screen.getByRole('button', { name: words('onboarding.program.start') }))
    await screen.findByRole('heading', { name: words('today.title') })
  })

  it('Today has no "Where you stand" and no "Tired right now?", and the day\'s steps are still there', async () => {
    await openDemo()
    await todayIsDrawn()
    expect(screen.queryByRole('heading', { name: door.report.title })).toBeNull()
    expect(screen.queryByRole('button', { name: new RegExp(`^${door.report.title}`) })).toBeNull()
    expect(screen.queryByRole('button', { name: door.tired.title })).toBeNull()
    expect(within(stepOne()).getByRole('button', { name: words('today.steps.carryOn') })).toBeInTheDocument()
  })

  it('the one other thing on Today asks for the snore check itself', async () => {
    const user = await openDemo()
    const card = await oneMoreCard(snore.name)
    expect(within(card).getByText(longHaul.yearly.snoreCheck.text)).toBeInTheDocument()
    await user.click(within(card).getByRole('button', { name: words('common.notNow') }))
    await waitFor(() => expect(screen.queryByRole('heading', { level: 3, name: snore.name })).toBeNull())
    expect(oneMoreCards().length).toBeLessThanOrEqual(1)
  })

  it('gives a brand-new driver the snore check first, and then nothing else to do in the first week', async () => {
    const backend = new FakeBackend()
    const user = await signUp(backend)
    await agreeAndSetUp(user)
    const first = await oneMoreCard(snore.name)
    await user.click(within(first).getByRole('button', { name: words('common.notNow') }))
    // The other checks wait until the first week is over, so Today is just the day's steps.
    await waitFor(() => expect(oneMoreCards()).toHaveLength(0))
    expect(screen.getByRole('button', { name: words('common.start') })).toBeInTheDocument()
    // The first-week goal is not a card on Today. It shows on the finish screen after a stretch.
    expect(screen.queryByText(longHaul.firstWeek.text)).toBeNull()
  })

  it('Body check lists every number in one list, with no goal groups', async () => {
    const user = await openDemo()
    await user.click(tabs().getByRole('link', { name: words('nav.body') }))
    await screen.findByRole('heading', { level: 1, name: words('body.title') })
    expect(await screen.findByRole('heading', { level: 2, name: words('body.numbersTitle') })).toBeInTheDocument()
    for (const goal of door.goals) expect(screen.queryByRole('region', { name: goal.name })).toBeNull()
    expect(screen.queryByRole('button', { name: new RegExp(`^${door.plan.forGoal}`) })).toBeNull()
    // Every number and check is still there.
    for (const measure of ['sleep', 'waist', 'bp', 'weight', 'diabetes']) expect(screen.getByRole('button', { name: wordsAnywhere(`body.measure.${measure}`) })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: new RegExp(snore.name) })).toBeInTheDocument()
  })

  it('the check-in does not ask for sleep hours', async () => {
    const user = await openDemo()
    await todayIsDrawn()
    await user.click(within(stepOne()).getByRole('button', { name: words('today.steps.carryOn') }))
    await screen.findByRole('heading', { level: 1, name: words('pitstop.checkin.title') })
    const sleepArea = content.areas.items.find((a) => a.id === 'sleep')!.name
    await user.click(await screen.findByRole('button', { name: new RegExp(`^${sleepArea}: `) }))
    await screen.findByRole('group', { name: content.checkins.items.find((i) => i.area === 'sleep')!.question })
    expect(screen.queryByRole('group', { name: door.sleepTap.followUp })).toBeNull()
    expect(screen.queryByText(door.sleepTap.logged)).toBeNull()
  })

  it('Settings does not offer "try it as a new driver"', async () => {
    const user = await openDemo(new NoBackend())
    await user.click(screen.getByRole('button', { name: words('nav.more') }))
    await user.click(await screen.findByRole('button', { name: new RegExp(`^${words('more.settings.title')}`) }))
    await screen.findByRole('heading', { level: 1, name: words('settings.title') })
    expect(screen.getByText(words('settings.demoText'))).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: words('settings.demoAsNew') })).toBeNull()
  })
})
