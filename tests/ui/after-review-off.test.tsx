/**
 * The driver app with everything added after the evidence review switched OFF in app.settings.ts:
 * no snore check, no GP list, no GP reminder, yearly check or monthly service on Today,
 * no free phone coaching list and no "Why it is built this way" page.
 *
 * Each part has its own switch, so any of them can be taken out before launch (for example
 * if the clinical reviewer says no) without breaking the rest. This test flips them all for
 * itself, so it runs whichever way they are set.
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
import { DEMO_DB, TruckieDb } from '../../src/data/db.ts'
import { FakeBackend } from '../../src/data/fake-backend.ts'
import { freshPhone } from './fresh.ts'
import { words, wordsAnywhere } from './words.ts'

vi.mock('../../app.settings.ts', async (importOriginal) => {
  const real = await importOriginal<typeof Settings>()
  // The three lights are off too: these tests look at the day's list on Today.
  const off = { snoreCheck: false, gpList: false, longHaul: false, evidencePage: false, phoneCoaching: false, threeRisks: false }
  return { ...real, appSettings: { ...real.appSettings, features: { ...real.appSettings.features, ...off } } }
})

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

async function openDemo(): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={new FakeBackend()} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  await user.click(await screen.findByRole('button', { name: words('auth.tryDemo') }))
  await screen.findByRole('heading', { name: words('today.title') })
  return user
}

const tabs = () => within(screen.getByRole('navigation', { name: words('nav.label') }))

async function openTab(user: UserEvent, tab: 'today' | 'body') {
  await user.click(tabs().getByRole('link', { name: words(`nav.${tab}`) }))
  await screen.findByRole('heading', { level: 1, name: words(`${tab}.title`) })
}

async function openFromMore(user: UserEvent, row: 'settings' | 'progress') {
  await user.click(screen.getByRole('button', { name: words('nav.more') }))
  await user.click(await screen.findByRole('button', { name: new RegExp(`^${words(`more.${row}.title`)}`) }))
}

/** Today has finished drawing once its three small things are on the screen. */
async function todayIsDrawn() {
  await waitFor(() => expect(screen.getByRole('main').querySelectorAll('ol > li > button[aria-pressed]')).toHaveLength(3))
}

const oneMore = () => screen.queryByRole('region', { name: words('today.oneMore.title') })

function safetyCard(action: Action) {
  const id = (content.safety.actionCards as Partial<Record<Action, string>>)[action]
  return content.safety.cards.find((c) => c.id === id)!
}

beforeEach(freshPhone)

describe('With everything added after the evidence review switched off', () => {
  it('has the switches off for this test', () => {
    const f = appSettings.features
    expect([f.snoreCheck, f.gpList, f.longHaul, f.evidencePage, f.phoneCoaching]).toEqual([false, false, false, false, false])
  })

  it('Today has its steps, and offers no GP reminder, yearly check or monthly service', async () => {
    const user = await openDemo()
    await todayIsDrawn()
    // Make the demo driver's waist reading old enough that the monthly service would ask for it.
    const db = new TruckieDb(DEMO_DB)
    const waist = (await db.bodyEntries.toArray()).filter((e) => e.measure === 'waist')
    expect(waist.length).toBeGreaterThan(0)
    await db.bodyEntries.bulkPut(waist.map((e) => ({ ...e, localDate: '2026-01-05' })))
    db.close()

    // Coming back to Today reads the store again. Nothing is offered under the steps.
    await openTab(user, 'body')
    await openTab(user, 'today')
    await todayIsDrawn()
    expect(oneMore()).toBeNull()
    // The driver medical countdown is not one of the switched-off parts, so its row is still there.
    expect(await screen.findByRole('button', { name: new RegExp(`^${words('medical.dueIn_other', { count: '\\d+' })}`) })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 3, name: content.snoreCheck.name })).toBeNull()
    expect(screen.queryByText(content.frontDoor.starting.title)).toBeNull()
    expect(screen.queryByText(content.longHaul.service.title)).toBeNull()
    expect(screen.queryByRole('button', { name: words('gp.open') })).toBeNull()
  })

  it('Body check has no snore check, no GP list and no "due" notes, and still has the rest', async () => {
    const user = await openDemo()
    await openTab(user, 'body')
    expect(await screen.findByRole('button', { name: wordsAnywhere('body.measure.diabetes') })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: wordsAnywhere('body.measure.bp') })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: new RegExp(content.snoreCheck.name) })).toBeNull()
    expect(screen.queryByRole('button', { name: wordsAnywhere('gp.title') })).toBeNull()
    expect(screen.queryByText(content.longHaul.service.dueNote)).toBeNull()
  })

  it('still shows "see your GP" with a high reading, and keeps no list', async () => {
    const user = await openDemo()
    await openTab(user, 'body')
    await user.click(await screen.findByRole('button', { name: wordsAnywhere('body.measure.bp') }))
    await user.click(await screen.findByRole('button', { name: words('body.add.bp') }))
    const sheet = within(await screen.findByRole('dialog', { name: words('body.add.bp') }))
    for (const [label, value] of [
      [words('body.systolicLong'), '152'],
      [words('body.diastolicLong'), '94'],
    ] as const) {
      const box = sheet.getByLabelText(label)
      await user.clear(box)
      await user.type(box, value)
    }
    await user.click(sheet.getByRole('button', { name: words('common.save') }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: words('body.add.bp') })).toBeNull())

    // The safety card is the health rule. The GP list was only a way to keep track of it.
    expect(within(await screen.findByRole('alert')).getByRole('heading', { name: safetyCard('gp').title })).toBeInTheDocument()
    await openTab(user, 'today')
    await todayIsDrawn()
    // Today has no GP reminder to offer.
    expect(screen.queryByRole('heading', { level: 3, name: safetyCard('gp').title })).toBeNull()
    expect(screen.queryByRole('button', { name: words('gp.open') })).toBeNull()
    const db = new TruckieDb(DEMO_DB)
    const rows = await db.followUps.toArray()
    db.close()
    // Only the demo's own three lines. Nothing was added for the new reading.
    expect(rows.map((r) => r.topic).sort()).toEqual(['diabetes', 'waist', 'weight'])
  })

  it('More has no GP list and no phone coaching, and Settings has no evidence page', async () => {
    const user = await openDemo()
    await user.click(screen.getByRole('button', { name: words('nav.more') }))
    expect(await screen.findByRole('button', { name: new RegExp(`^${words('more.medical.title')}`) })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: new RegExp(`^${words('more.gpList.title')}`) })).toBeNull()
    expect(screen.queryByRole('button', { name: new RegExp(`^${words('more.phoneCoaching.title')}`) })).toBeNull()

    await user.click(screen.getByRole('button', { name: new RegExp(`^${words('more.settings.title')}`) }))
    await screen.findByRole('heading', { level: 1, name: words('settings.title') })
    expect(screen.queryByRole('button', { name: new RegExp(`^${content.evidence.title}`) })).toBeNull()
  })

  it('Progress has none of the new trophies and no snore check points', async () => {
    const user = await openDemo()
    await openFromMore(user, 'progress')
    await screen.findByRole('heading', { level: 1, name: words('progress.title') })
    expect(screen.getByText(words('trophies.diabetes-check.name'))).toBeInTheDocument()
    for (const id of ['snore-check', 'week-5', 'weeks-4', 'weeks-12', 'weeks-26', 'weeks-52']) {
      expect(screen.queryByText(words(`trophies.${id}.name`))).toBeNull()
    }
    expect(screen.queryByText(/snore check/i)).toBeNull()
  })

  it('sends the address of a switched-off screen back to Today', async () => {
    await openDemo()
    // "/day" and "/change" are screens of the three lights, which are switched off here too.
    for (const path of ['/snore-check', '/gp-list', '/phone-coaching', '/settings/evidence', '/day', '/change']) {
      // Start from another screen each time, so landing on Today means the app sent us there.
      act(() => goTo('/more'))
      await screen.findByRole('heading', { level: 1, name: words('more.title') })
      act(() => goTo(path))
      await screen.findByRole('heading', { level: 1, name: words('today.title') })
      await todayIsDrawn()
      expect(screen.queryByRole('heading', { level: 1, name: content.snoreCheck.name })).toBeNull()
      expect(screen.queryByRole('heading', { level: 1, name: words('gp.title') })).toBeNull()
      expect(screen.queryByRole('heading', { level: 1, name: words('more.phoneCoaching.title') })).toBeNull()
      expect(screen.queryByRole('heading', { level: 1, name: content.evidence.title })).toBeNull()
      expect(screen.queryByRole('heading', { level: 1, name: content.oneChange.title })).toBeNull()
      expect(screen.queryByRole('heading', { level: 1, name: words('today.three.more.title') })).toBeNull()
    }
  })
})
