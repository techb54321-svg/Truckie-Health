/**
 * The three-lights Today with the parts around it switched OFF in app.settings.ts:
 * no snore check, no GP list, no yearly checks or monthly service, and no "Tired right now?".
 *
 * Each of those has its own switch, so any of them can be taken out before launch (for
 * example if the clinical reviewer says no). The three lights and the one change must still
 * work without them. This test flips the switches for itself, so it runs whichever way they
 * are set.
 */
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter, useNavigate } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type * as Settings from '../../app.settings.ts'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import type { Action } from '../../health-content/schema.ts'
import { App } from '../../src/app/App.tsx'
import { NoBackend } from '../../src/data/backend.ts'
import { DEMO_DB, TruckieDb } from '../../src/data/db.ts'
import { freshPhone } from './fresh.ts'
import { agreeAndSetUp } from './set-up.ts'
import { words, wordsAnywhere, wordsPattern } from './words.ts'

vi.mock('../../app.settings.ts', async (importOriginal) => {
  const real = await importOriginal<typeof Settings>()
  const set = { threeRisks: true, startingCheck: true, snoreCheck: false, gpList: false, longHaul: false, tiredNow: false }
  return { ...real, appSettings: { ...real.appSettings, features: { ...real.appSettings.features, ...set } } }
})

const rules = content.oneChange
const door = content.frontDoor
const sleepGoal = door.goals.find((g) => g.id === 'sleep')!
const diabetesGoal = door.goals.find((g) => g.id === 'diabetes')!

/** Lets a test type an address into the app, the way a saved link or the back button could. */
let goTo: (path: string) => void = () => {}

function AddressBar() {
  const navigate = useNavigate()
  goTo = (path) => void navigate(path)
  return null
}

function Router({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter>
      <AddressBar />
      {children}
    </MemoryRouter>
  )
}

async function openApp(): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={new NoBackend()} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  await screen.findByRole('heading', { level: 1, name: appSettings.name })
  return user
}

async function openSam(): Promise<UserEvent> {
  const user = await openApp()
  await user.click(screen.getByRole('button', { name: words('auth.tryDemo') }))
  await screen.findByRole('heading', { name: words('today.title') })
  await screen.findByRole('region', { name: rules.title })
  return user
}

const tabs = () => within(screen.getByRole('navigation', { name: words('nav.label') }))

async function openTab(user: UserEvent, tab: 'today' | 'body') {
  await user.click(tabs().getByRole('link', { name: words(`nav.${tab}`) }))
  await screen.findByRole('heading', { level: 1, name: words(`${tab}.title`) })
}

/** The main (filled) buttons on the screen. The Today screen never has more than one. */
const mainButtons = () => [...screen.getByRole('main').querySelectorAll('button.bg-brand')].map((b) => b.textContent)

function safetyCard(action: Action) {
  const id = (content.safety.actionCards as Partial<Record<Action, string>>)[action]
  return content.safety.cards.find((c) => c.id === id)!
}

beforeEach(freshPhone)

describe('The three lights, with the parts around them switched off', () => {
  it('has the switches set for this test', () => {
    const f = appSettings.features
    expect([f.threeRisks, f.startingCheck]).toEqual([true, true])
    expect([f.snoreCheck, f.gpList, f.longHaul, f.tiredNow]).toEqual([false, false, false, false])
  })

  it('Today is still the three lights and the one change, with one main button', async () => {
    await openSam()
    // With no snore check, the Sleep light needs only the sleep number: nothing is "not checked yet".
    const box = await screen.findByRole('region', { name: words('today.three.lightsTitle') })
    for (const goal of door.goals) expect(within(box).getByText(goal.name)).toBeInTheDocument()
    expect(box).not.toHaveTextContent(words('today.three.notChecked'))
    expect(within(box).queryByText(wordsPattern('today.stand.missing_one'))).toBeNull()
    expect(mainButtons()).toEqual([words('change.tick')])
    // The switched-off parts are not on the screen. The driver medical countdown is not one of them.
    expect(screen.queryByRole('button', { name: door.tired.title })).toBeNull()
    expect(screen.queryByRole('region', { name: words('today.three.gpLabel') })).toBeNull()
    expect(await screen.findByRole('button', { name: new RegExp(`^${words('medical.dueIn_other', { count: '\\d+' })}`) })).toBeInTheDocument()
  })

  it('offers no check "due again", however old a check is', async () => {
    const user = await openSam()
    const db = new TruckieDb(DEMO_DB)
    const results = await db.ausdrisk.toArray()
    expect(results).toHaveLength(1)
    await db.ausdrisk.bulkPut(results.map((r) => ({ ...r, localDate: '2020-01-05' })))
    const waist = (await db.bodyEntries.toArray()).filter((e) => e.measure === 'waist')
    await db.bodyEntries.bulkPut(waist.map((e) => ({ ...e, localDate: '2020-01-05' })))
    db.close()

    // Coming back to Today reads the store again.
    await openTab(user, 'body')
    await openTab(user, 'today')
    await user.click(within(await screen.findByRole('region', { name: rules.title })).getByRole('button', { name: words('change.tick') }))
    // With today ticked there is nothing else to ask for.
    expect(await screen.findByText(words('today.three.done'))).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: words('today.three.dueAgain') })).toBeNull()
    expect(mainButtons()).toEqual([])
  })

  it('still shows "see a doctor today" with a very high reading, and Today keeps no reminder', async () => {
    const user = await openSam()
    await openTab(user, 'body')
    await user.click(await screen.findByRole('button', { name: wordsAnywhere('body.measure.bp') }))
    await user.click(await screen.findByRole('button', { name: words('body.add.bp') }))
    const sheet = within(await screen.findByRole('dialog', { name: words('body.add.bp') }))
    for (const [label, value] of [
      [words('body.systolicLong'), '186'],
      [words('body.diastolicLong'), '112'],
    ] as const) {
      const box = sheet.getByLabelText(label)
      await user.clear(box)
      await user.type(box, value)
    }
    await user.click(sheet.getByRole('button', { name: words('common.save') }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: words('body.add.bp') })).toBeNull())

    // The safety card is the health rule. The GP list was only a way to keep track of it.
    expect(within(await screen.findByRole('alert')).getByRole('heading', { name: safetyCard('urgent').title })).toBeInTheDocument()
    await openTab(user, 'today')
    await screen.findByRole('region', { name: words('today.three.lightsTitle') })
    expect(screen.queryByRole('region', { name: words('today.three.gpLabel') })).toBeNull()
    expect(screen.queryByRole('button', { name: words('gp.open') })).toBeNull()
    expect(mainButtons()).toEqual([words('change.tick')])
  })

  it('a new driver finishes the Sleep check with one tap, and Diabetes risk is next', async () => {
    const user = await openApp()
    await user.click(screen.getByRole('button', { name: words('auth.startCheckThree') }))
    await agreeAndSetUp(user, { roster: 'day', sleepHours: 7 })
    const box = await screen.findByRole('region', { name: words('today.three.checksTitle') })
    expect(within(box).getByText(words('today.steps.count', { done: 1, total: door.goals.length }))).toBeInTheDocument()
    expect(within(box).getByText(sleepGoal.name).closest('button')).not.toHaveTextContent(words('today.three.notChecked'))
    const next = within(await screen.findByRole('region', { name: words('today.three.nextCheck', { name: diabetesGoal.name }) }))
    expect(next.getByText(diabetesGoal.check.text)).toBeInTheDocument()
    expect(mainButtons()).toEqual([words('common.start')])
  })

  it('sends the old Habits address to "Your one change", and a switched-off screen back to Today', async () => {
    await openSam()
    act(() => goTo('/habits'))
    await screen.findByRole('heading', { level: 1, name: rules.title })
    expect(await screen.findByRole('radiogroup', { name: words('change.chooseTitle') })).toBeInTheDocument()
    for (const path of ['/snore-check', '/gp-list']) {
      act(() => goTo('/more'))
      await screen.findByRole('heading', { level: 1, name: words('more.title') })
      act(() => goTo(path))
      await screen.findByRole('heading', { level: 1, name: words('today.title') })
      await screen.findByRole('region', { name: words('today.three.lightsTitle') })
    }
  })
})
