/**
 * The front door, tapped through the way a first-time driver would:
 * the welcome screen, the 2-minute sleep check and its "Where you stand" screen, the first
 * Today (three lights, and the next check under them), the three groups of lights on Body
 * check, and the "Tired right now?" help.
 *
 * What these tests hold the app to:
 *   - the welcome screen says what the app is for, and has one main button
 *   - in the public demo a visitor can start as a new driver, and is told it stays on their phone
 *   - nothing from the sleep check is saved until the driver taps Save, and "Don't save" keeps nothing
 *   - the lights and the advice on "Where you stand" are the ones in the health-content folder
 *   - set-up ends at Today with no program to pick: the app quietly starts one that follows the
 *     rules in health-content/front-door.ts, and a dropped answer never leans on it
 *   - a light is the worst light in its group, and "no signs" on the snore check is never green
 *
 * (The same path with the "threeRisks" switch off is in front-door-classic.test.tsx.)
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
import { agree, answerSleep, answerSnore, pickWeek, whereYouStand } from './set-up.ts'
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
const diabetesGoal = door.goals.find((g) => g.id === 'diabetes')!
const bpGoal = door.goals.find((g) => g.id === 'bp')!
/** The heading over the lights still to come on "Where you stand": "Diabetes risk and Blood pressure". */
const restName = new Intl.ListFormat('en-AU', { style: 'long', type: 'conjunction' }).format([diabetesGoal.name, bpGoal.name])
const program = (id: string) => content.programs.items.find((p) => p.id === id)!
const sleepBand = (id: string) => content.sleep.averageBands.find((b) => b.id === id)!
const snoreOutcome = (id: (typeof snore.outcomes)[number]['id']) => snore.outcomes.find((o) => o.id === id)!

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

/** A visitor taps "Start the 2-minute sleep check" and agrees on the consent screen. */
async function startFresh(): Promise<UserEvent> {
  const user = await openApp()
  await user.click(screen.getByRole('button', { name: words('auth.startCheckThree') }))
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

/** The card under the three lights for the check that is next: "Next check: Diabetes risk". */
const nextCheck = async (goal: { name: string }) => within(await screen.findByRole('region', { name: words('today.three.nextCheck', { name: goal.name }) }))

/** The main (filled) buttons on the screen. The Today screen never has more than one. */
const mainButtons = () => [...screen.getByRole('main').querySelectorAll('button.bg-brand')].map((b) => b.textContent)

/** The box of three lights at the top of Today. It is "Your three checks" until all three are done. */
const lightsBox = (allDone = false) => screen.findByRole('region', { name: words(allDone ? 'today.three.lightsTitle' : 'today.three.checksTitle') })

/** The light a goal's group shows on Body check: "green", "amber", "red" or "none". */
async function lightOnBody(goal: { name: string }): Promise<string | undefined> {
  const heading = within(await screen.findByRole('region', { name: goal.name })).getByRole('heading', { level: 2, name: goal.name }).parentElement!
  const shown = ['green', 'amber', 'red', 'none'].filter((light) => within(heading).queryByText(words(`body.light.${light}`)) !== null)
  expect(shown).toHaveLength(1)
  return shown[0]
}

/** The light a row of the box on Today shows for a goal, or "unchecked" before its check is done. */
function lightOnToday(box: HTMLElement, goal: { name: string }): string | undefined {
  const row = within(box).getByText(goal.name).closest('button')!
  if (row.textContent.includes(words('today.three.notChecked'))) return 'unchecked'
  const shown = ['green', 'amber', 'red', 'none'].filter((light) => row.textContent.includes(words(`body.light.${light}`)))
  expect(shown).toHaveLength(1)
  return shown[0]
}

beforeEach(freshPhone)

describe('The welcome screen, with no server connected (the public demo)', () => {
  it('says what the app is for and how it works, with one main button', async () => {
    await openApp()
    expect(screen.getByText(appSettings.tagline)).toBeInTheDocument()
    expect(screen.getByText(words('auth.welcomeTextThree'))).toBeInTheDocument()

    // Three lines, in the order a driver meets them: three checks, three lights, one change.
    const how = screen.getByRole('heading', { level: 2, name: words('auth.how.title') }).nextElementSibling as HTMLElement
    const lines = within(how).getAllByRole('listitem').map((li) => li.textContent)
    expect(lines).toEqual(['checks', 'lights', 'change'].map((step) => expect.stringContaining(words(`auth.how.three.${step}.title`))))
    // The first line names the three lights and adds up the minutes written in health-content.
    for (const goal of door.goals) expect(lines[0]).toContain(goal.name)
    expect(lines[0]).toContain(String(door.goals.reduce((sum, goal) => sum + goal.check.minutes, 0)))

    // Who sees what, before anything is asked.
    for (const line of ['yours', 'medical', 'control']) expect(screen.getByText(words(`auth.trust.${line}`))).toBeInTheDocument()

    expect(screen.getByRole('button', { name: words('auth.startCheckThree') })).toBeInTheDocument()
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
    await user.click(screen.getByRole('button', { name: words('auth.startCheckThree') }))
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
    await screen.findByRole('button', { name: words('auth.startCheckThree') })
  })

  it('offers sign-in instead, once a server is connected', async () => {
    await openApp(new FakeBackend())
    expect(screen.queryByRole('button', { name: words('auth.startCheckThree') })).toBeNull()
    expect(screen.getByRole('button', { name: words('auth.createAccount') })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: words('auth.tryDemo') })).toBeInTheDocument()
    expect(screen.getByText(words('common.demoStrip'))).toBeInTheDocument()
  })
})

describe('The 2-minute sleep check', () => {
  it('shows where the driver stands, saves only on Save, and goes straight to Today with the next check on offer', async () => {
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

    // The other two lights: their checks are still to come, in the order the app will offer them,
    // each with what it is and about how long it takes.
    const rest = within(screen.getByRole('region', { name: restName }))
    expect(rest.getByText(door.report.restLead)).toBeInTheDocument()
    const toCome = rest.getAllByRole('listitem').map((li) => li.textContent)
    expect(toCome).toHaveLength(2)
    for (const [i, goal] of [diabetesGoal, bpGoal].entries()) {
      expect(toCome[i]).toContain(goal.name)
      expect(toCome[i]).toContain(goal.check.text)
      expect(toCome[i]).toContain(words(goal.check.minutes === 1 ? 'today.steps.minutes_one' : 'today.steps.minutes_other', { count: goal.check.minutes }))
    }

    // Nothing is saved yet, and the screen says so.
    expect(screen.getByText(door.report.saveNote)).toBeInTheDocument()
    expect(await kept()).toMatchObject({ sleep: [], snore: [] })

    // Save is the last step of set-up: there is no program to pick. Today opens, and the app has
    // quietly started the program the rules give a red sleep light.
    await user.click(screen.getByRole('button', { name: words('onboarding.check.save') }))
    await screen.findByRole('heading', { name: words('today.title') })
    const a = pointsRules.awards
    expect(await screen.findByText(words('points.toast', { points: a.body + a.snoreCheck }))).toBeInTheDocument()
    expect(door.plan.suggest.find((rule) => rule.when === 'sleep-red')!.programId).toBe('sleep-first')
    expect(await kept()).toEqual({ sleep: [5], snore: ['signs'], program: 'sleep-first' })

    // Today: the strip no longer says "fake data". The three lights are one box at the top.
    // One check is done: sleep, red for five hours. The other two say so.
    expect(screen.getByText(words('common.demoStripFresh'))).toBeInTheDocument()
    const box = await lightsBox()
    expect(within(box).getByText(words('today.steps.count', { done: 1, total: door.goals.length }))).toBeInTheDocument()
    expect(lightOnToday(box, sleepGoal)).toBe('red')
    expect(lightOnToday(box, diabetesGoal)).toBe('unchecked')
    expect(lightOnToday(box, bpGoal)).toBe('unchecked')

    // The snore result put "see your GP" on the screen, as it does from the snore check screen.
    // It is one quiet row here: a first check comes before a "see your GP" that is not urgent.
    const gp = within(screen.getByRole('region', { name: words('today.three.gpLabel') }))
    expect(gp.getByRole('button', { name: new RegExp(`^${safetyCard('gp').title}`) })).toBeInTheDocument()
    // The next check sits under the lights with the screen's ONE main button.
    const next = await nextCheck(diabetesGoal)
    expect(next.getByText(diabetesGoal.check.text)).toBeInTheDocument()
    expect(next.getByText(new RegExp(door.starting.title))).toBeInTheDocument()
    expect(next.getByRole('button', { name: words('common.start') })).toBeInTheDocument()
    expect(mainButtons()).toEqual([words('common.start')])

    // "Not now" puts off only that check. The next one takes its place, with a way out for a driver with no machine.
    await user.click(next.getByRole('button', { name: words('common.notNow') }))
    const after = await nextCheck(bpGoal)
    expect(after.getByText(content.longHaul.service.noGear)).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: words('today.three.nextCheck', { name: diabetesGoal.name }) })).toBeNull()
    // With that one put off too, the GP reminder takes the main button.
    await user.click(after.getByRole('button', { name: words('common.notNow') }))
    await waitFor(() => expect(mainButtons()).toEqual([words('gp.open')]))
    // Putting a check off never marks it done: both lights still say "Not checked yet".
    expect(lightOnToday(await lightsBox(), diabetesGoal)).toBe('unchecked')
    expect(lightOnToday(await lightsBox(), bpGoal)).toBe('unchecked')

    // Every number has its own light on Body check: red for five hours, and nothing yet for the other two.
    await openTab(user, 'body')
    expect(await lightOnBody(sleepGoal)).toBe('red')
    expect(await lightOnBody(diabetesGoal)).toBe('none')
    expect(await lightOnBody(bpGoal)).toBe('none')
  })

  it('"Don\'t save" keeps nothing, and the program the app starts no longer leans on the answers', async () => {
    const user = await startFresh()
    await pickWeek(user, 'day')
    await answerSleep(user, 4)
    await answerSnore(user, ['wheel'])
    await whereYouStand()
    // Four hours is a short night, and "sleepy at the wheel" asks for the same card. It shows once.
    expect(screen.getAllByRole('heading', { name: safetyCard('sleepy').title })).toHaveLength(1)
    expect(screen.getByRole('heading', { name: safetyCard(snoreOutcome('drowsy').action).title })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: words('onboarding.check.dontSave') }))
    await screen.findByRole('heading', { name: words('today.title') })
    // Nothing was kept. The program is the usual first one, not the one a red sleep light would have picked.
    expect(content.programs.defaultProgramId).not.toBe('sleep-first')
    expect(await kept()).toEqual({ sleep: [], snore: [], program: content.programs.defaultProgramId })

    // So no light is on, nothing says "see your GP", and the first check on offer is sleep.
    const box = await lightsBox()
    expect(within(box).getByText(words('today.steps.count', { done: 0, total: door.goals.length }))).toBeInTheDocument()
    for (const goal of door.goals) expect(lightOnToday(box, goal)).toBe('unchecked')
    expect(screen.queryByRole('region', { name: words('today.three.gpLabel') })).toBeNull()
    const next = await nextCheck(sleepGoal)
    expect(next.getByText(sleepGoal.check.text)).toBeInTheDocument()
    expect(mainButtons()).toEqual([words('common.start')])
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
    await screen.findByRole('heading', { name: words('today.title') })
    // A driver on nights is started on the night program, whatever else they said.
    expect(door.plan.suggest.find((rule) => rule.when === 'night-roster')!.programId).toBe('night-shift-reset')
    expect(await kept()).toEqual({ sleep: [], snore: [], program: 'night-shift-reset' })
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
    await user.click(sheet.getByRole('button', { name: words('common.close') }))

    // Saved, it is "See your GP soon" on Today: that comes before the next check, with the main button.
    await user.click(screen.getByRole('button', { name: words('onboarding.check.save') }))
    await screen.findByRole('heading', { name: words('today.title') })
    const gp = within(await screen.findByRole('region', { name: words('today.three.gpLabel') }))
    expect(gp.getByRole('heading', { level: 3, name: safetyCard(drowsy.action).title })).toBeInTheDocument()
    await waitFor(() => expect(mainButtons()).toEqual([words('gp.open')]))
    // The next check waits its turn: its card is not on the screen yet.
    expect(screen.queryByRole('region', { name: words('today.three.nextCheck', { name: diabetesGoal.name }) })).toBeNull()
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
    await screen.findByRole('heading', { name: words('today.title') })
    // Seven hours is green. The snore check adds no light of its own, so the Sleep light is green, and nothing says "see your GP".
    expect(lightOnToday(await lightsBox(), sleepGoal)).toBe('green')
    expect(screen.queryByRole('region', { name: words('today.three.gpLabel') })).toBeNull()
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
    await screen.findByRole('heading', { name: words('today.title') })
    expect((await kept()).sleep).toEqual([8])
    // The sleep question was answered and the snore questions were skipped, so the Sleep light
    // is on but its check is not finished: the next check on offer is the rest of it.
    expect(lightOnToday(await lightsBox(), sleepGoal)).toBe('green')
    expect((await nextCheck(sleepGoal)).getByRole('button', { name: words('common.start') })).toBeInTheDocument()
  })
})

describe('The three lights, on Today and on Body check', () => {
  it('shows one light for each of the three on Today, and the same lights on Body check', async () => {
    const user = await openSam()
    // The made-up driver has done all three checks, so the box is "Your three lights" and no row says "Not checked yet".
    const box = await lightsBox(true)
    const onToday = door.goals.map((goal) => lightOnToday(box, goal))
    expect(onToday).not.toContain('unchecked')
    expect(onToday).not.toContain('none')
    // No row of the box is a main button: the lights are there to be read.
    expect(box.querySelector('button.bg-brand')).toBeNull()

    // A tap on a light opens Body check, which shows the same light for each group.
    await user.click(within(box).getByText(sleepGoal.name).closest('button')!)
    await screen.findByRole('heading', { level: 1, name: words('body.title') })
    for (const [i, goal] of door.goals.entries()) expect(await lightOnBody(goal)).toBe(onToday[i])
  })

  it('groups every number on Body check under its light, with a program for each', async () => {
    const user = await openSam()
    await openTab(user, 'body')

    const sleep = within(await screen.findByRole('region', { name: sleepGoal.name }))
    expect(sleep.getByRole('button', { name: wordsAnywhere('body.measure.sleep') })).toBeInTheDocument()
    expect(sleep.getByRole('button', { name: new RegExp(snore.name) })).toBeInTheDocument()
    // The demo driver is on the night program, which is one of the Sleep programs.
    expect(sleep.getByRole('button', { name: new RegExp(`^${door.plan.onIt}`) })).toHaveTextContent(program('night-shift-reset').name)

    const diabetes = within(screen.getByRole('region', { name: diabetesGoal.name }))
    for (const measure of ['diabetes', 'waist', 'weight']) expect(diabetes.getByRole('button', { name: wordsAnywhere(`body.measure.${measure}`) })).toBeInTheDocument()
    const bp = within(screen.getByRole('region', { name: bpGoal.name }))
    expect(bp.getByRole('button', { name: wordsAnywhere('body.measure.bp') })).toBeInTheDocument()
    // Nothing from one light sits under another.
    expect(diabetes.queryByRole('button', { name: new RegExp(snore.name) })).toBeNull()
    expect(sleep.queryByRole('button', { name: wordsAnywhere('body.measure.waist') })).toBeNull()
    expect(bp.queryByRole('button', { name: wordsAnywhere('body.measure.waist') })).toBeNull()

    const offered = program(bpGoal.programs[0])
    const row = bp.getByRole('button', { name: new RegExp(`^${door.plan.forGoal}`) })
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
