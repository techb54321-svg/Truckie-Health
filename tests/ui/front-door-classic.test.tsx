/**
 * The front door with the "threeRisks" switch OFF in app.settings.ts, tapped through the way a
 * first-time driver would: the welcome screen, the 2-minute starting check and its "Where you
 * stand" screen, the first program the app suggests, and the first Today (one list of steps
 * and one other thing).
 *
 * With the switch on (the way the app ships) the same path is in front-door.test.tsx. This
 * file keeps the older path working, so the switch can be turned off without breaking anything.
 *
 * What these tests hold the app to:
 *   - the welcome screen says what the app is for, and has one main button
 *   - nothing from the starting check is saved until the driver taps Save, and "Don't save" keeps nothing
 *   - the first program follows the rules in health-content/front-door.ts, and the driver can pick another
 *   - the first Today is one list of steps, with one other thing under it
 *   - "This demo has changed" is asked in the older words, and never talks about three lights
 */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type * as Settings from '../../app.settings.ts'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import type { Action } from '../../health-content/schema.ts'
import { App } from '../../src/app/App.tsx'
import { NoBackend, type Backend } from '../../src/data/backend.ts'
import { DEMO_DB, TruckieDb } from '../../src/data/db.ts'
import type { LapFile } from '../../src/domain/map-files.ts'
import { pointsRules } from '../../src/domain/points.ts'
import type * as MapData from '../../src/lib/map-data.ts'
import { freshPhone } from './fresh.ts'
import { agree, answerSleep, answerSnore, pickWeek, programStep, whereYouStand } from './set-up.ts'
import { words } from './words.ts'

vi.mock('../../app.settings.ts', async (importOriginal) => {
  const real = await importOriginal<typeof Settings>()
  return { ...real, appSettings: { ...real.appSettings, features: { ...real.appSettings.features, threeRisks: false } } }
})

// The lap file is not needed here. A tiny one that loads at once keeps the tests off the network.
const LAP: LapFile = { version: 1, built: '2026-01-01', km: 1000, line: [], towns: [{ name: 'Startville', state: 'NSW', km: 0, at: [150, -34], capital: true }], land: [] }
vi.mock('../../src/lib/map-data.ts', async (importOriginal) => {
  const real = await importOriginal<typeof MapData>()
  return { ...real, loadLap: () => Promise.resolve(LAP) }
})

const door = content.frontDoor
const snore = content.snoreCheck
const sleepGoal = door.goals.find((g) => g.id === 'sleep')!
const otherGoals = door.goals.filter((g) => g.id !== 'sleep')
/** The heading over the lights still to come on "Where you stand": "Diabetes risk and Blood pressure". */
const restName = new Intl.ListFormat('en-AU', { style: 'long', type: 'conjunction' }).format(otherGoals.map((g) => g.name))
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

    // The other lights: the checks still to come, in the order the app will offer them.
    const rest = within(screen.getByRole('region', { name: restName }))
    expect(rest.getByText(door.report.restLead)).toBeInTheDocument()
    expect(rest.getAllByRole('listitem').map((li) => li.textContent)).toEqual(otherGoals.map((goal) => expect.stringContaining(goal.name)))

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

    // The lights are one tap away, on Body check: red for five hours, and nothing yet for the other two.
    await openTab(user, 'body')
    expect(await lightOnBody(sleepGoal)).toBe('red')
    for (const goal of otherGoals) expect(await lightOnBody(goal)).toBe('none')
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
})

describe('Habits, with the three lights switched off', () => {
  it('stay under More as a list to tick, with several switched on at once', async () => {
    const user = await openSam()
    await user.click(screen.getByRole('button', { name: words('nav.more') }))
    // "Habits" is on the More screen. "Your one change" is not.
    const row = await screen.findByRole('button', { name: new RegExp(`^${words('more.habits.title')}`) })
    expect(screen.queryByRole('button', { name: new RegExp(`^${words('more.change.title')}`) })).toBeNull()
    await user.click(row)
    await screen.findByRole('heading', { level: 1, name: words('habits.title') })

    // The made-up driver has more than one habit on the go, and each is there to tick.
    const active = await inStore(async (db) => (await db.habits.toArray()).filter((habit) => habit.active).map((habit) => habit.habitKey))
    expect(active.length).toBeGreaterThan(1)
    for (const key of active) {
      const habit = content.habits.items.find((item) => item.key === key)!
      expect(await screen.findByRole('button', { name: new RegExp(`^${habit.name}`) })).toHaveAttribute('aria-pressed')
    }

    // The screen for choosing them still says how many can run at once.
    await user.click(screen.getByRole('button', { name: words('habits.choose') }))
    expect(await screen.findByText(words('habits.chooseHint_other', { max: content.habits.maxActive, count: active.length }))).toBeInTheDocument()
  })
})

describe('"This demo has changed", with the three lights switched off', () => {
  /** Where the phone keeps which demo it last started (see src/lib/prefs.ts). */
  const STAMP = 'truckie.demoTour'
  const prompt = () => screen.queryByRole('dialog', { name: words('auth.demoChanged.title') })
  const listIsDrawn = () => screen.findByRole('heading', { level: 2, name: words('today.steps.title') })

  /** Closes the app and opens it again on the same phone, with the demo still on it. */
  async function comeBack(): Promise<UserEvent> {
    cleanup()
    const user = userEvent.setup()
    render(<App backend={new NoBackend()} Router={Router} />)
    await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
    return user
  }

  it('is not asked of a demo started this way, and is asked once, in the older words, of one the three lights left', async () => {
    await openSam()
    await listIsDrawn()
    // A demo started with the lights switched off is remembered under the older path's name.
    expect(localStorage.getItem(STAMP)).toBe('step-by-step')
    await comeBack()
    await listIsDrawn()
    expect(prompt()).toBeNull()

    // A demo the three-lights version left on the phone is on a different path, so it is asked.
    localStorage.setItem(STAMP, 'three-lights')
    const user = await comeBack()
    const sheet = within(await screen.findByRole('dialog', { name: words('auth.demoChanged.title') }))
    expect(sheet.getByText(words('auth.demoChanged.text'))).toBeInTheDocument()
    expect(sheet.queryByText(words('auth.demoChanged.textThree'))).toBeNull()
    await user.click(sheet.getByRole('button', { name: words('auth.demoChanged.keep') }))
    await waitFor(() => expect(prompt()).toBeNull())
    await listIsDrawn()
    expect(localStorage.getItem(STAMP)).toBe('step-by-step')

    // Asked once.
    await comeBack()
    await listIsDrawn()
    expect(prompt()).toBeNull()
  })
})
