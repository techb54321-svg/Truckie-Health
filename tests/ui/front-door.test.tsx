/**
 * The front door, tapped through the way a first-time driver would:
 * the welcome screen, the 2-minute starting check and its "Where you stand" screen,
 * the first program the app suggests, the first Today (one list of steps and one other
 * thing), the two groups of lights on Body check, and the "Tired right now?" help.
 *
 * What these tests hold the app to:
 *   - the welcome screen says what the app is for, and has one main button
 *   - in the public demo a visitor can start as a new driver, and is told it stays on their phone
 *   - nothing from the starting check is saved until the driver taps Save, and "Don't save" keeps nothing
 *   - the lights and the advice on "Where you stand" are the ones in the health-content folder
 *   - the first program follows the rules in health-content/front-door.ts
 *   - a goal's light is the worst light in its group, and "no signs" on the snore check is never green
 */
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import type { Action } from '../../health-content/schema.ts'
import { App } from '../../src/app/App.tsx'
import { NoBackend, type Backend } from '../../src/data/backend.ts'
import { DEMO_DB, TruckieDb } from '../../src/data/db.ts'
import { DEMO_NAME } from '../../src/data/demo.ts'
import { FakeBackend } from '../../src/data/fake-backend.ts'
import type { LapFile } from '../../src/domain/map-files.ts'
import { pointsRules } from '../../src/domain/points.ts'
import type * as MapData from '../../src/lib/map-data.ts'
import { freshPhone } from './fresh.ts'
import { agree, answerSleep, answerSnore, pickWeek, programStep, whereYouStand } from './set-up.ts'
import { words, wordsAnywhere } from './words.ts'

// The lap file is not needed here. A tiny one that loads at once keeps the tests off the network.
const LAP: LapFile = { version: 1, built: '2026-01-01', km: 1000, line: [], towns: [{ name: 'Startville', state: 'NSW', km: 0, at: [150, -34], capital: true }], land: [] }
vi.mock('../../src/lib/map-data.ts', async (importOriginal) => {
  const real = await importOriginal<typeof MapData>()
  return { ...real, loadLap: () => Promise.resolve(LAP) }
})

const door = content.frontDoor
const snore = content.snoreCheck
const sleepGoal = door.goals.find((g) => g.id === 'sleep')!
const heartGoal = door.goals.find((g) => g.id === 'heart')!
const program = (id: string) => content.programs.items.find((p) => p.id === id)!
const sleepBand = (id: string) => content.sleep.averageBands.find((b) => b.id === id)!
const snoreOutcome = (id: (typeof snore.outcomes)[number]['id']) => snore.outcomes.find((o) => o.id === id)!
const reason = (when: (typeof door.plan.suggest)[number]['when']) => door.plan.suggest.find((rule) => rule.when === when)!.reason

/** The safety card the health-content folder pairs with an action such as "gp". */
function safetyCard(action: Action | string) {
  const id = (content.safety.actionCards as Partial<Record<string, string>>)[action] ?? action
  const card = content.safety.cards.find((c) => c.id === id)
  if (!card) throw new Error(`No safety card for "${action}"`)
  return card
}

function Router({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

/** Opens the app and answers "Are you parked?". With no server it is the public demo. */
async function openApp(backend: Backend = new NoBackend()): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={backend} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  await screen.findByRole('heading', { level: 1, name: appSettings.name })
  return user
}

/** A visitor taps "Start my 2-minute check" and agrees on the consent screen. */
async function startFresh(): Promise<UserEvent> {
  const user = await openApp()
  await user.click(screen.getByRole('button', { name: words('auth.startCheck') }))
  await agree(user)
  return user
}

async function openSam(backend: Backend = new NoBackend()): Promise<UserEvent> {
  const user = await openApp(backend)
  await user.click(screen.getByRole('button', { name: words('auth.tryDemo') }))
  await screen.findByRole('heading', { name: words('today.title') })
  return user
}

/** Reads the demo store on this phone, the same one the app is using. */
async function inStore<T>(read: (db: TruckieDb) => Promise<T>): Promise<T> {
  const db = new TruckieDb(DEMO_DB)
  try {
    return await read(db)
  } finally {
    db.close()
  }
}

/** What a visitor's answers have left in the store: the sleep logged, and the snore check results. */
async function kept(): Promise<{ sleep: (number | null)[]; snore: string[]; program: string | null }> {
  return inStore(async (db) => ({
    sleep: (await db.bodyEntries.toArray()).filter((e) => e.measure === 'sleep' && !e.deleted).map((e) => e.value),
    snore: (await db.snoreChecks.toArray()).filter((r) => !r.deleted).map((r) => r.outcome),
    program: (await db.settings.toArray())[0]?.programId ?? null,
  }))
}

const tabs = () => within(screen.getByRole('navigation', { name: words('nav.label') }))

async function openTab(user: UserEvent, tab: 'today' | 'body') {
  await user.click(tabs().getByRole('link', { name: words(`nav.${tab}`) }))
  await screen.findByRole('heading', { level: 1, name: words(`${tab}.title`) })
}

async function openFromMore(user: UserEvent, row: 'settings' | 'privacy') {
  await user.click(screen.getByRole('button', { name: words('nav.more') }))
  await user.click(await screen.findByRole('button', { name: new RegExp(`^${words(`more.${row}.title`)}`) }))
  await screen.findByRole('heading', { level: 1, name: words(`${row}.title`) })
}

/** The one other thing the Today screen offers, under the day's steps. */
const oneMore = async () => within(await screen.findByRole('region', { name: words('today.oneMore.title') }))

/** The light a goal's group shows on Body check: "green", "amber", "red" or "none". */
async function lightOnBody(goal: { name: string }): Promise<string | undefined> {
  const heading = within(await screen.findByRole('region', { name: goal.name })).getByRole('heading', { level: 2, name: goal.name }).parentElement!
  const shown = ['green', 'amber', 'red', 'none'].filter((light) => within(heading).queryByText(words(`body.light.${light}`)) !== null)
  expect(shown).toHaveLength(1)
  return shown[0]
}

/** The light the "Where you stand" row on Today shows for a goal. */
function lightOnToday(row: HTMLElement, goal: { name: string }): string | undefined {
  const line = within(row).getByText(goal.name).parentElement!
  const shown = ['green', 'amber', 'red', 'none'].filter((light) => line.textContent.includes(words(`body.light.${light}`)))
  expect(shown).toHaveLength(1)
  return shown[0]
}

beforeEach(freshPhone)

describe('The welcome screen, with no server connected (the public demo)', () => {
  it('says what the app is for and how it works, with one main button', async () => {
    await openApp()
    expect(screen.getByText(appSettings.tagline)).toBeInTheDocument()
    expect(screen.getByText(words('auth.welcomeText'))).toBeInTheDocument()

    // Three steps, in the order a driver meets them.
    const how = screen.getByRole('heading', { level: 2, name: words('auth.how.title') }).nextElementSibling as HTMLElement
    expect(within(how).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['check', 'steps', 'checks'].map((step) => expect.stringContaining(words(`auth.how.${step}.title`))))

    // Who sees what, before anything is asked.
    for (const line of ['yours', 'medical', 'control']) expect(screen.getByText(words(`auth.trust.${line}`))).toBeInTheDocument()

    expect(screen.getByRole('button', { name: words('auth.startCheck') })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: words('auth.tryDemo') })).toBeInTheDocument()
    // There are no accounts to make, so the screen does not offer any.
    expect(screen.queryByRole('button', { name: words('auth.createAccount') })).toBeNull()
    expect(screen.queryByRole('button', { name: words('auth.signIn') })).toBeNull()
    // The strip does not say "fake data" above a button that asks for the visitor's own answers.
    expect(screen.getByText(words('common.demoStripWelcome'))).toBeInTheDocument()
    expect(screen.queryByText(words('common.demoStrip'))).toBeNull()
    expect(screen.getByText(content.safety.disclaimer.short)).toBeInTheDocument()
  })

  it('starts a visitor as a new driver: consent first, and told it stays on this phone', async () => {
    const user = await openApp()
    await user.click(screen.getByRole('button', { name: words('auth.startCheck') }))
    await screen.findByRole('heading', { name: words('onboarding.consent.title') })
    expect(screen.getByText(words('auth.demoFreshWarning'))).toBeInTheDocument()
    expect(screen.getByText(words('privacy.whereDemo'))).toBeInTheDocument()
    // The real-account line about Sydney is not shown: nothing is going there.
    expect(screen.queryByText(words('onboarding.consent.whereText'))).toBeNull()
    expect(screen.getByRole('button', { name: words('onboarding.consent.continue') })).toBeDisabled()
    // Nothing is in the store before they agree.
    expect(await inStore((db) => db.consents.count())).toBe(0)

    // "No thanks" goes back to the welcome screen and keeps nothing.
    await user.click(screen.getByRole('button', { name: words('onboarding.consent.decline') }))
    await screen.findByRole('button', { name: words('auth.startCheck') })
  })

  it('offers sign-in instead, once a server is connected', async () => {
    await openApp(new FakeBackend())
    expect(screen.queryByRole('button', { name: words('auth.startCheck') })).toBeNull()
    expect(screen.getByRole('button', { name: words('auth.createAccount') })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: words('auth.tryDemo') })).toBeInTheDocument()
    expect(screen.getByText(words('common.demoStrip'))).toBeInTheDocument()
  })
})

describe('The 2-minute starting check', () => {
  it('shows where the driver stands, saves only on Save, and suggests a program to match', async () => {
    const user = await startFresh()
    await pickWeek(user, 'day')
    await answerSleep(user, 5)
    await answerSnore(user, ['snore'])
    await whereYouStand()

    // Sleep: the light and the words for 5 hours, and a plain note that it is from one sleep.
    const sleep = within(screen.getByRole('region', { name: sleepGoal.name }))
    expect(sleep.getByText(words('onboarding.check.aboutHours_other', { count: 5 }))).toBeInTheDocument()
    expect(sleep.getByText(sleepBand('sleep-very-short').title)).toBeInTheDocument()
    expect(sleep.getByText(door.report.oneSleep)).toBeInTheDocument()
    // The snore check: the result and the advice from health-content, with its "See your GP" card.
    const signs = snoreOutcome('signs')
    expect(sleep.getByText(signs.title)).toBeInTheDocument()
    expect(sleep.getByText(signs.advice)).toBeInTheDocument()
    expect(sleep.getByRole('heading', { name: safetyCard(signs.action).title })).toBeInTheDocument()
    expect(sleep.getByText(snore.notDiagnosis)).toBeInTheDocument()
    // Five hours is not under the "short night" line, so the "Sleepy?" card is not shown for it.
    expect(content.sleep.shortNight.belowHours).toBe(5)
    expect(sleep.queryByRole('heading', { name: safetyCard('sleepy').title })).toBeNull()

    // Waist and heart: the three checks still to come, in the order the app will offer them.
    const heart = within(screen.getByRole('region', { name: heartGoal.name }))
    expect(heart.getByText(door.report.heartLead)).toBeInTheDocument()
    expect(heart.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringContaining(words('body.measure.diabetes')),
      expect.stringContaining(words('body.measure.waist')),
      expect.stringContaining(words('body.measure.bp')),
    ])

    // Nothing is saved yet, and the screen says so.
    expect(screen.getByText(door.report.saveNote)).toBeInTheDocument()
    expect(await kept()).toMatchObject({ sleep: [], snore: [] })

    await user.click(screen.getByRole('button', { name: words('onboarding.check.save') }))
    const a = pointsRules.awards
    expect(await screen.findByText(words('points.toast', { points: a.body + a.snoreCheck }))).toBeInTheDocument()

    // The program: one suggestion, with the reason. The rest are one tap away.
    const start = await programStep()
    expect(screen.getByRole('heading', { level: 1, name: door.plan.title })).toBeInTheDocument()
    const choices = within(screen.getByRole('radiogroup', { name: door.plan.title }))
    expect(choices.getAllByRole('radio')).toHaveLength(1)
    const suggested = choices.getByRole('radio', { name: new RegExp(program('sleep-first').name) })
    expect(suggested).toBeChecked()
    expect(within(suggested).getByText(words('onboarding.check.suggested'))).toBeInTheDocument()
    expect(within(suggested).getByText(reason('sleep-red'))).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: words('onboarding.check.otherPrograms') }))
    expect(choices.getAllByRole('radio')).toHaveLength(content.programs.items.length)
    expect(choices.getAllByRole('radio')[0]).toBe(suggested)

    await user.click(start)
    await screen.findByRole('heading', { name: words('today.title') })
    expect(await kept()).toEqual({ sleep: [5], snore: ['signs'], program: 'sleep-first' })

    // Today: the strip no longer says "fake data". The first day is one list of steps, starting at step 1.
    expect(screen.getByText(words('common.demoStripFresh'))).toBeInTheDocument()
    expect(await screen.findByText(words('today.firstDay'))).toBeInTheDocument()
    expect(screen.getByText(words('today.steps.count', { done: 0, total: 5 }))).toBeInTheDocument()
    const stepOne = screen.getByRole('region', { name: words('today.steps.stepName', { number: 1, name: words('today.steps.checkin.title') }) })
    expect(within(stepOne).getByRole('button', { name: words('common.start') })).toBeInTheDocument()

    // Under the steps there is ONE other thing. The snore result made it "see your GP", as it does
    // from the snore check screen. The next check waits its turn behind it.
    const more = await oneMore()
    expect(await more.findByRole('heading', { level: 3, name: safetyCard('gp').title })).toBeInTheDocument()
    expect(more.queryByText(door.starting.title)).toBeNull()
    await user.click(more.getByRole('button', { name: words('common.notNow') }))
    // Two starting checks are done. With the GP reminder put off, the next one on offer is the diabetes risk check.
    expect(await (await oneMore()).findByRole('heading', { level: 3, name: words('body.measure.diabetes') })).toBeInTheDocument()
    expect((await oneMore()).getByText(door.starting.title)).toBeInTheDocument()

    // The lights are one tap away, on Body check: red for five hours, and nothing yet for waist and heart.
    await openTab(user, 'body')
    expect(await lightOnBody(sleepGoal)).toBe('red')
    expect(await lightOnBody(heartGoal)).toBe('none')
  })

  it('"Don\'t save" keeps nothing, and the program no longer leans on the answers', async () => {
    const user = await startFresh()
    await pickWeek(user, 'day')
    await answerSleep(user, 4)
    await answerSnore(user, ['wheel'])
    await whereYouStand()
    // Four hours is a short night, and "sleepy at the wheel" asks for the same card. It shows once.
    expect(screen.getAllByRole('heading', { name: safetyCard('sleepy').title })).toHaveLength(1)
    expect(screen.getByRole('heading', { name: safetyCard(snoreOutcome('drowsy').action).title })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: words('onboarding.check.dontSave') }))
    await programStep()
    const choices = within(screen.getByRole('radiogroup', { name: door.plan.title }))
    const suggested = choices.getByRole('radio', { name: new RegExp(program(content.programs.defaultProgramId).name) })
    expect(within(suggested).getByText(reason('always'))).toBeInTheDocument()

    // Going back shows there is nothing left to save.
    await user.click(screen.getByRole('button', { name: words('common.back') }))
    await whereYouStand()
    expect(screen.getByText(door.report.noSleep)).toBeInTheDocument()
    expect(screen.getByText(door.report.noSnore)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: words('onboarding.check.save') })).toBeNull()
    await user.click(screen.getByRole('button', { name: words('common.continue') }))

    await user.click(await programStep())
    await screen.findByRole('heading', { name: words('today.title') })
    expect(await kept()).toEqual({ sleep: [], snore: [], program: content.programs.defaultProgramId })
    // Nothing was kept, so the first check on offer is the first starting check: sleep.
    const more = await oneMore()
    expect(more.getByText(door.starting.title)).toBeInTheDocument()
    expect(more.getByRole('heading', { level: 3, name: words('body.measure.sleep') })).toBeInTheDocument()
    await openTab(user, 'body')
    expect(await lightOnBody(sleepGoal)).toBe('none')
  })

  it('can be skipped, and then there is nothing to save', async () => {
    const user = await startFresh()
    await pickWeek(user, 'night')
    await answerSleep(user)
    await answerSnore(user)
    await whereYouStand()
    expect(screen.getByText(door.report.noSleep)).toBeInTheDocument()
    expect(screen.getByText(door.report.noSnore)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: words('onboarding.check.save') })).toBeNull()
    expect(screen.queryByText(door.report.saveNote)).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()

    await user.click(screen.getByRole('button', { name: words('common.continue') }))
    await programStep()
    // A driver on nights is offered the night program, whatever else they said.
    const suggested = within(screen.getByRole('radiogroup', { name: door.plan.title })).getByRole('radio', { name: new RegExp(program('night-shift-reset').name) })
    expect(within(suggested).getByText(reason('night-roster'))).toBeInTheDocument()
  })

  it('shows the red light, both safety cards and "what happens next" for sleepy at the wheel', async () => {
    const user = await startFresh()
    await pickWeek(user, 'longhaul')
    await answerSleep(user, 8)
    await answerSnore(user, ['wheel'])
    await whereYouStand()
    const drowsy = snoreOutcome('drowsy')
    const sleep = within(screen.getByRole('region', { name: sleepGoal.name }))
    expect(sleep.getByText(sleepBand('sleep-ok').title)).toBeInTheDocument()
    expect(sleep.getByText(drowsy.title)).toBeInTheDocument()
    expect(sleep.getByText(drowsy.advice)).toBeInTheDocument()
    expect(sleep.getByRole('heading', { name: safetyCard(drowsy.action).title })).toBeInTheDocument()
    expect(sleep.getByRole('heading', { name: safetyCard(drowsy.alsoCard ?? '').title })).toBeInTheDocument()

    // The honest part about licences is one tap away, before anything is saved.
    await user.click(sleep.getByRole('button', { name: snore.next.title }))
    const sheet = within(await screen.findByRole('dialog', { name: snore.next.title }))
    for (const point of snore.next.points) expect(sheet.getByText(point.text)).toBeInTheDocument()
  })

  it('says "no signs" without a green light, and without sending the driver to a GP', async () => {
    const user = await startFresh()
    await pickWeek(user, 'day')
    await answerSleep(user, 7)
    await answerSnore(user, [])
    await whereYouStand()
    const none = snoreOutcome('none')
    expect(none.light).toBeNull()
    const sleep = within(screen.getByRole('region', { name: sleepGoal.name }))
    expect(sleep.getByText(none.title)).toBeInTheDocument()
    expect(sleep.getByText(none.advice)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(sleep.queryByRole('button', { name: snore.next.title })).toBeNull()

    await user.click(screen.getByRole('button', { name: words('onboarding.check.save') }))
    await user.click(await programStep())
    await screen.findByRole('heading', { name: words('today.title') })
    // Seven hours is green. The snore check adds no light of its own, so the goal is green on Body check.
    await openTab(user, 'body')
    expect(await lightOnBody(sleepGoal)).toBe('green')
  })

  it('lets the sleep answer be changed by going back, and saves it once', async () => {
    const user = await startFresh()
    await pickWeek(user, 'day')
    await answerSleep(user, 5)
    await answerSnore(user)
    await whereYouStand()
    expect(screen.getByText(words('onboarding.check.aboutHours_other', { count: 5 }))).toBeInTheDocument()

    // Back twice: past the snore questions to the sleep question.
    await user.click(screen.getByRole('button', { name: words('common.back') }))
    await screen.findByRole('radiogroup', { name: snore.questions[0].text })
    await user.click(screen.getByRole('button', { name: words('common.back') }))
    await answerSleep(user, 8)
    await answerSnore(user)
    await whereYouStand()
    expect(screen.getByText(words('onboarding.check.aboutHours_other', { count: 8 }))).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: words('onboarding.check.save') }))
    await programStep()
    // Once saved, going back does not offer to save again.
    await user.click(screen.getByRole('button', { name: words('common.back') }))
    await whereYouStand()
    expect(screen.getByText(words('onboarding.check.saved'))).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: words('onboarding.check.save') })).toBeNull()
    await user.click(screen.getByRole('button', { name: words('common.continue') }))
    await user.click(await programStep())
    await screen.findByRole('heading', { name: words('today.title') })
    expect((await kept()).sleep).toEqual([8])
  })
})

describe('Where you stand, on Today and on Body check', () => {
  it('shows one light for each goal in a quiet row on Today, and the same lights on Body check', async () => {
    const user = await openSam()
    await screen.findByRole('heading', { level: 2, name: words('today.steps.title') })
    // One plain row under the day's steps. It is not a block of its own: no heading, and not a main button.
    expect(screen.queryByRole('heading', { name: door.report.title })).toBeNull()
    const row = await screen.findByRole('button', { name: new RegExp(`^${door.report.title}`) })
    expect(row.className).not.toContain('bg-brand')
    const onToday = door.goals.map((goal) => lightOnToday(row, goal))

    // Tapping it opens Body check, which shows the same light for each goal.
    await user.click(row)
    await screen.findByRole('heading', { level: 1, name: words('body.title') })
    for (const [i, goal] of door.goals.entries()) expect(await lightOnBody(goal)).toBe(onToday[i])
  })

  it('groups every number on Body check under its goal, with a program for each', async () => {
    const user = await openSam()
    await openTab(user, 'body')

    const sleep = within(await screen.findByRole('region', { name: sleepGoal.name }))
    expect(sleep.getByRole('button', { name: wordsAnywhere('body.measure.sleep') })).toBeInTheDocument()
    expect(sleep.getByRole('button', { name: new RegExp(snore.name) })).toBeInTheDocument()
    // The demo driver is on the night program, which is one of the Sleep programs.
    expect(sleep.getByRole('button', { name: new RegExp(`^${door.plan.onIt}`) })).toHaveTextContent(program('night-shift-reset').name)

    const heart = within(screen.getByRole('region', { name: heartGoal.name }))
    for (const measure of ['waist', 'bp', 'weight', 'diabetes']) expect(heart.getByRole('button', { name: wordsAnywhere(`body.measure.${measure}`) })).toBeInTheDocument()
    // Nothing from one goal sits under the other.
    expect(heart.queryByRole('button', { name: new RegExp(snore.name) })).toBeNull()
    expect(sleep.queryByRole('button', { name: wordsAnywhere('body.measure.waist') })).toBeNull()

    const offered = program(heartGoal.programs[0])
    const row = heart.getByRole('button', { name: new RegExp(`^${door.plan.forGoal}`) })
    expect(row).toHaveTextContent(offered.name)
    await user.click(row)
    await screen.findByRole('heading', { level: 1, name: offered.name })
  })

})

describe('Tired right now?', () => {
  it('opens the "stop and rest" card and three short lines, with a way to find a stop', async () => {
    const user = await openSam()
    await user.click(await screen.findByRole('button', { name: door.tired.title }))
    const sheet = within(await screen.findByRole('dialog', { name: door.tired.title }))
    expect(sheet.getByRole('heading', { name: safetyCard(door.tired.card).title })).toBeInTheDocument()
    for (const point of door.tired.points) expect(sheet.getByText(point.text)).toBeInTheDocument()
    expect(sheet.getByRole('button', { name: snore.name })).toBeInTheDocument()

    // "Find a place to stop" opens the Stops map.
    await user.click(sheet.getByRole('button', { name: words('today.tired.findStop') }))
    await waitFor(() => expect(tabs().getByRole('link', { name: words('nav.stops') })).toHaveAttribute('aria-current', 'page'))
  })

  it('leads to the snore check', async () => {
    const user = await openSam()
    await user.click(await screen.findByRole('button', { name: door.tired.title }))
    await user.click(within(await screen.findByRole('dialog', { name: door.tired.title })).getByRole('button', { name: snore.name }))
    await screen.findByRole('heading', { level: 1, name: snore.name })
  })
})

describe('The two kinds of demo, in Settings and Privacy', () => {
  it('tells a visitor their answers stay on this phone, and wipes them when the made-up driver is opened', async () => {
    const user = await startFresh()
    await pickWeek(user, 'day')
    await answerSleep(user, 6)
    await answerSnore(user)
    await whereYouStand()
    await user.click(screen.getByRole('button', { name: words('onboarding.check.save') }))
    await user.click(await programStep())
    await screen.findByRole('heading', { name: words('today.title') })
    expect((await kept()).sleep).toEqual([6])

    await openFromMore(user, 'privacy')
    expect(screen.getByText(words('privacy.deleteFreshText'))).toBeInTheDocument()
    expect(screen.queryByText(words('privacy.deleteDemoText'))).toBeNull()

    // Back to the More list, then into Settings.
    await user.click(screen.getByRole('button', { name: words('common.back') }))
    await user.click(await screen.findByRole('button', { name: new RegExp(`^${words('more.settings.title')}`) }))
    await screen.findByRole('heading', { level: 1, name: words('settings.title') })
    expect(screen.getByText(words('settings.demoFreshText'))).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: words('settings.demoAsNew') })).toBeNull()

    // Opening the made-up driver replaces everything the visitor entered.
    await user.click(screen.getByRole('button', { name: words('auth.tryDemo') }))
    expect(await screen.findByText(words('today.greeting', { name: DEMO_NAME }))).toBeInTheDocument()
    expect(screen.getByText(words('common.demoStrip'))).toBeInTheDocument()
    // Every sleep entry left is one of the made-up driver's. The visitor's own is gone.
    const sleepIds = await inStore(async (db) => (await db.bodyEntries.toArray()).filter((e) => e.measure === 'sleep').map((e) => e.id))
    expect(sleepIds.length).toBeGreaterThan(5)
    expect(sleepIds.filter((id) => !id.startsWith('demo-sleep-'))).toEqual([])
  })

  it('lets someone looking at the made-up driver try it as a new driver instead', async () => {
    const user = await openSam()
    await openFromMore(user, 'settings')
    expect(screen.getByText(words('settings.demoText'))).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: words('settings.demoAsNew') }))
    // Back to the start: the consent screen, with an empty store.
    await screen.findByRole('heading', { name: words('onboarding.consent.title') })
    expect(screen.getByText(words('auth.demoFreshWarning'))).toBeInTheDocument()
    expect(await kept()).toEqual({ sleep: [], snore: [], program: null })
  })

  it('"Start the demo again" gives a visitor a clean start, not the made-up driver', async () => {
    const user = await startFresh()
    await pickWeek(user, 'day')
    await answerSleep(user, 9)
    await answerSnore(user)
    await whereYouStand()
    await user.click(screen.getByRole('button', { name: words('onboarding.check.save') }))
    await user.click(await programStep())
    await screen.findByRole('heading', { name: words('today.title') })

    await openFromMore(user, 'settings')
    await user.click(screen.getByRole('button', { name: words('settings.demoReset') }))
    await screen.findByRole('heading', { name: words('onboarding.consent.title') })
    await waitFor(async () => expect(await kept()).toEqual({ sleep: [], snore: [], program: null }))
  })

  it('does not offer "try it as a new driver" once real accounts can be made', async () => {
    const user = await openSam(new FakeBackend())
    await openFromMore(user, 'settings')
    expect(screen.getByText(words('settings.demoText'))).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: words('settings.demoAsNew') })).toBeNull()
  })
})
