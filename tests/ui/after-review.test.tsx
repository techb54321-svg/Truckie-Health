/**
 * The parts added after the evidence review, tapped through on the real screens:
 * the snore check, the GP list, the one other thing Today offers under the day's steps,
 * the free phone coaching list and the "Why it is built this way" page.
 *
 * What these tests hold the app to:
 *   - the snore check keeps its result and never its answers, and "no signs" is not an all-clear
 *   - a result that says "see your GP" goes on the GP list
 *   - nothing on the GP list earns points, and "I've been" clears it
 *   - the GP list lays the visit out as four numbered steps, with one main button
 *   - Today offers ONE other thing at a time: a GP reminder, then a check
 *   - the driver medical countdown is a row of its own on Today, always on show once it is close
 *   - the checks are offered one at a time, and "Not now" puts off only the one on show
 *   - "see a doctor today" sits above the day's steps and cannot be put off
 *   - every number on the coaching list dials the number written in health-content
 *   - the evidence page says plainly that the app has not been proven to work
 */
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type * as Settings from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import type { Action } from '../../health-content/schema.ts'
import { App } from '../../src/app/App.tsx'
import { DEMO_DB, TruckieDb } from '../../src/data/db.ts'
import { FakeBackend } from '../../src/data/fake-backend.ts'
import type { LapFile } from '../../src/domain/map-files.ts'
import { pointsRules } from '../../src/domain/points.ts'
import type * as MapData from '../../src/lib/map-data.ts'
import { freshPhone } from './fresh.ts'
import { agreeAndSetUp } from './set-up.ts'
import { words, wordsAnywhere, wordsPattern } from './words.ts'

// The three lights are switched off for this file. Today is then the day's list with "one other
// thing" under it, and the made-up driver still has the snore check to do. The snore check, the
// GP list and the other screens here are the same either way. (Today with the three lights on:
// see three-risks.test.tsx.)
vi.mock('../../app.settings.ts', async (importOriginal) => {
  const real = await importOriginal<typeof Settings>()
  return { ...real, appSettings: { ...real.appSettings, features: { ...real.appSettings.features, threeRisks: false } } }
})

/** The lap on the stretch's finish screen is made up for the test, so no map file is fetched. */
const LAP: LapFile = { version: 1, built: '2026-01-01', km: 1000, line: [], towns: [{ name: 'Startville', state: 'NSW', km: 0, at: [150, -34], capital: true }], land: [] }
vi.mock('../../src/lib/map-data.ts', async (importOriginal) => {
  const real = await importOriginal<typeof MapData>()
  return { ...real, loadLap: () => Promise.resolve(LAP) }
})

const snore = content.snoreCheck
const gpList = content.followUp
const longHaul = content.longHaul
const starting = content.frontDoor.starting

/** Made up for the tests. Not a real person or a real password. */
const EMAIL = 'new.driver@example.test'
const PASSWORD = 'made-up-password-456'

function Router({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

async function openDemo(): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={new FakeBackend()} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  await user.click(await screen.findByRole('button', { name: words('auth.tryDemo') }))
  await screen.findByRole('heading', { name: words('today.title') })
  return user
}

/** Sign-up, access code, consent and set-up, all the way to the Today screen. */
async function newDriver(backend: FakeBackend): Promise<UserEvent> {
  const user = userEvent.setup()
  render(<App backend={backend} Router={Router} />)
  await user.click(await screen.findByRole('button', { name: words('parked.yes') }))
  await user.click(await screen.findByRole('button', { name: words('auth.createAccount') }))
  await user.type(screen.getByLabelText(words('auth.name')), 'Testy')
  await user.type(screen.getByLabelText(words('auth.email')), EMAIL)
  await user.type(screen.getByLabelText(words('auth.password')), PASSWORD)
  await user.click(screen.getByRole('button', { name: words('auth.createAccount') }))
  const box = await screen.findByLabelText(words('auth.codeLabel'))
  await user.clear(box)
  await user.type(box, 'TEST-CODE')
  await user.click(screen.getByRole('button', { name: words('common.continue') }))
  await agreeAndSetUp(user)
  return user
}

const tabs = () => within(screen.getByRole('navigation', { name: words('nav.label') }))

async function openTab(user: UserEvent, tab: 'today' | 'body') {
  await user.click(tabs().getByRole('link', { name: words(`nav.${tab}`) }))
  await screen.findByRole('heading', { level: 1, name: words(`${tab}.title`) })
}

async function openFromMore(user: UserEvent, row: 'gpList' | 'phoneCoaching' | 'settings' | 'progress') {
  await user.click(screen.getByRole('button', { name: words('nav.more') }))
  await user.click(await screen.findByRole('button', { name: new RegExp(`^${words(`more.${row}.title`)}`) }))
}

/** Reads the demo driver's store on this phone, the same one the app is using. */
async function inDemoStore<T>(read: (db: TruckieDb) => Promise<T>): Promise<T> {
  const db = new TruckieDb(DEMO_DB)
  try {
    return await read(db)
  } finally {
    db.close()
  }
}

/** The safety card the health-content folder pairs with an action such as "gp". */
function safetyCard(action: Action) {
  const id = (content.safety.actionCards as Partial<Record<Action, string>>)[action]
  const card = content.safety.cards.find((c) => c.id === id)
  if (!card) throw new Error(`No safety card for "${action}"`)
  return card
}

function outcome(id: (typeof snore.outcomes)[number]['id']) {
  return snore.outcomes.find((o) => o.id === id)!
}

function topic(id: (typeof gpList.topics)[number]['id']) {
  return gpList.topics.find((t) => t.id === id)!
}

async function openSnoreCheck(user: UserEvent) {
  await openTab(user, 'body')
  await user.click(await screen.findByRole('button', { name: new RegExp(snore.name) }))
  await screen.findByRole('heading', { level: 1, name: snore.name })
}

/** Starts the check and answers every question: "yes" to the ones named, "no" to the rest. */
async function answerSnoreCheck(user: UserEvent, yesTo: readonly string[]) {
  await user.click(screen.getByRole('button', { name: words('snore.start') }))
  for (const question of snore.questions) {
    const group = await screen.findByRole('radiogroup', { name: question.text })
    await user.click(within(group).getByRole('radio', { name: yesTo.includes(question.id) ? snore.answers.yes : snore.answers.no }))
  }
  await screen.findByRole('heading', { level: 1, name: words('snore.resultTitle') })
}

async function logBloodPressure(user: UserEvent, top: number, bottom: number) {
  await openTab(user, 'body')
  await user.click(await screen.findByRole('button', { name: wordsAnywhere('body.measure.bp') }))
  await user.click(await screen.findByRole('button', { name: words('body.add.bp') }))
  const sheet = within(await screen.findByRole('dialog', { name: words('body.add.bp') }))
  for (const [label, value] of [
    [words('body.systolicLong'), top],
    [words('body.diastolicLong'), bottom],
  ] as const) {
    const box = sheet.getByLabelText(label)
    await user.clear(box)
    await user.type(box, String(value))
  }
  await user.click(sheet.getByRole('button', { name: words('common.save') }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: words('body.add.bp') })).toBeNull())
  expect((await screen.findAllByText(`${top}/${bottom}`)).length).toBeGreaterThan(0)
}

const oneMoreCards = () => screen.queryAllByRole('region', { name: words('today.oneMore.title') })

/** The one other thing on Today, once it has the heading we are waiting for. There is only ever one. */
async function oneMoreCard(title: string): Promise<HTMLElement> {
  await screen.findByRole('heading', { level: 3, name: title })
  const cards = oneMoreCards()
  expect(cards).toHaveLength(1)
  expect(within(cards[0]!).getByRole('heading', { level: 3, name: title })).toBeInTheDocument()
  return cards[0]!
}

/** A check offered as the one other thing: its name, under "Your next check". */
async function checkCard(check: string): Promise<HTMLElement> {
  const card = await oneMoreCard(check)
  expect(within(card).getByText(starting.title)).toBeInTheDocument()
  return card
}

/** "Not now" on the one other thing, whatever it is. */
async function notNow(user: UserEvent, card: HTMLElement) {
  await user.click(within(card).getByRole('button', { name: words('common.notNow') }))
}

/** The driver medical countdown on Today: a row of its own, never part of the one other thing. */
const medicalRow = () => screen.findByRole('button', { name: new RegExp(`^${words('medical.dueIn_other', { count: '\\d+' })}`) })

/** The main (filled) buttons on the screen. Today never has more than one. */
const mainButtons = () => [...screen.getByRole('main').querySelectorAll('button.bg-brand')].map((b) => b.textContent)

/** One numbered step on the GP list, by its title. */
const visitStep = (title: string) => within(screen.getByRole('heading', { level: 3, name: title }).closest('li')!)

beforeEach(freshPhone)

describe('Snore check', () => {
  it('says what it is and is not before the first question', async () => {
    const user = await openDemo()
    await openSnoreCheck(user)
    expect(screen.getByText(snore.intro)).toBeInTheDocument()
    expect(screen.getByText(snore.howCommon)).toBeInTheDocument()
    for (const note of snore.notes) expect(screen.getByText(note)).toBeInTheDocument()
    expect(screen.getByText(words('snore.privacy'))).toBeInTheDocument()
    expect(screen.getByText(words('snore.noPast'))).toBeInTheDocument()
  })

  it('shows "see your GP" for a yes, and saves the result without the answers', async () => {
    const user = await openDemo()
    await openSnoreCheck(user)
    await answerSnoreCheck(user, ['snore'])

    const signs = outcome('signs')
    expect(screen.getByText(signs.title)).toBeInTheDocument()
    expect(screen.getByText(signs.advice)).toBeInTheDocument()
    expect(within(screen.getByRole('alert')).getByRole('heading', { name: safetyCard(signs.action).title })).toBeInTheDocument()
    expect(screen.getByText(snore.notDiagnosis)).toBeInTheDocument()
    for (const point of snore.next.points) expect(screen.getByText(point.text)).toBeInTheDocument()
    // Nothing is kept until the driver says so.
    expect(await inDemoStore((db) => db.snoreChecks.toArray())).toEqual([])

    const pointsBefore = await inDemoStore((db) => db.ledger.toArray())
    await user.click(screen.getByRole('button', { name: words('snore.save') }))
    expect(await screen.findByText(words('snore.savedNote'))).toBeInTheDocument()
    // The result stays on the screen after it is saved.
    expect(screen.getByText(signs.title)).toBeInTheDocument()
    expect(screen.getByText(signs.advice)).toBeInTheDocument()

    const kept = await inDemoStore((db) => db.snoreChecks.toArray())
    expect(kept).toHaveLength(1)
    expect(Object.keys(kept[0]!).sort()).toEqual(['contentVersion', 'deleted', 'dirty', 'id', 'localDate', 'outcome', 'updatedAt'])
    expect(kept[0]!.outcome).toBe('signs')
    expect(kept[0]!.contentVersion).toBe(snore.version)

    // The points are for doing the check, and they are the same whatever the result.
    const pointsAfter = await inDemoStore((db) => db.ledger.toArray())
    const earned = pointsAfter.filter((a) => !pointsBefore.some((b) => b.awardKey === a.awardKey))
    expect(earned.map((a) => [a.kind, a.points])).toEqual([['snore_check', pointsRules.awards.snoreCheck]])
    expect(JSON.stringify(earned)).not.toContain('signs')
  })

  it('treats sleepiness at the wheel as the strongest warning', async () => {
    const user = await openDemo()
    await openSnoreCheck(user)
    await answerSnoreCheck(user, ['snore', 'wheel'])

    const drowsy = outcome('drowsy')
    expect(screen.getByText(drowsy.title)).toBeInTheDocument()
    expect(screen.getByText(drowsy.advice)).toBeInTheDocument()
    const cards = screen.getAllByRole('alert').map((card) => within(card).getByRole('heading').textContent)
    const sleepy = content.safety.cards.find((c) => c.id === drowsy.alsoCard)!
    expect(cards).toEqual([safetyCard(drowsy.action).title, sleepy.title])
  })

  it('never reads "no" to everything as an all-clear', async () => {
    const user = await openDemo()
    await openSnoreCheck(user)
    await answerSnoreCheck(user, [])

    const none = outcome('none')
    expect(none.light).toBeNull()
    expect(screen.getByText(none.title)).toBeInTheDocument()
    expect(screen.getByText(none.advice)).toBeInTheDocument()
    expect(none.advice).toMatch(/miss/)
    expect(none.advice).toMatch(/ask your GP/)
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText(snore.notDiagnosis)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: words('snore.save') }))
    expect(await screen.findByText(words('snore.savedNote'))).toBeInTheDocument()
    // Nothing to raise with a GP, so there is no push towards the GP list.
    expect(screen.queryByRole('button', { name: words('gp.open') })).toBeNull()
    expect((await inDemoStore((db) => db.followUps.toArray())).filter((r) => r.topic === 'snore')).toEqual([])
  })

  it('can be closed without saving, and then nothing is kept', async () => {
    const user = await openDemo()
    await openSnoreCheck(user)
    await answerSnoreCheck(user, ['snore', 'pauses', 'wheel'])
    await user.click(screen.getByRole('button', { name: words('snore.dontSave') }))
    await screen.findByRole('heading', { level: 1, name: words('body.title') })
    expect(await inDemoStore((db) => db.snoreChecks.toArray())).toEqual([])
    expect((await inDemoStore((db) => db.followUps.toArray())).filter((r) => r.topic === 'snore')).toEqual([])
  })

  it('puts snoring on the GP list once a result is saved, and a saved result can be deleted', async () => {
    const user = await openDemo()
    await openSnoreCheck(user)
    await answerSnoreCheck(user, ['unrefreshed', 'daytime'])
    await user.click(screen.getByRole('button', { name: words('snore.save') }))
    await user.click(await screen.findByRole('button', { name: words('gp.open') }))

    await screen.findByRole('heading', { level: 1, name: words('gp.title') })
    expect(await screen.findByText(topic('snore').ask)).toBeInTheDocument()
    expect(screen.getByText(topic('snore').name)).toBeInTheDocument()
    // It is not booked yet, so the "see your GP" card and the "I've booked" button show.
    expect(within(screen.getByRole('alert')).getByRole('heading', { name: safetyCard('gp').title })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: words('gp.booked') })).toBeInTheDocument()

    // Deleting the result takes it off the list again, because the list follows the lights.
    await openSnoreCheck(user)
    expect(await screen.findByText(outcome('signs').title)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: words('snore.deleteResult') }))
    await user.click(within(await screen.findByRole('dialog', { name: words('snore.deleteTitle') })).getByRole('button', { name: words('common.delete') }))
    expect(await screen.findByText(words('snore.noPast'))).toBeInTheDocument()
    await waitFor(async () => expect((await inDemoStore((db) => db.followUps.toArray())).filter((r) => r.topic === 'snore' && !r.deleted)).toEqual([]))
    // What the result said is wiped, not just hidden.
    const kept = await inDemoStore((db) => db.snoreChecks.toArray())
    expect(kept.map((r) => [r.deleted, r.outcome])).toEqual([[true, 'none']])
  })
})

describe('Diabetes risk check', () => {
  it('keeps the result on the screen after it is saved', async () => {
    const c = content.ausdrisk
    const user = await openDemo()
    await openTab(user, 'body')
    await user.click(await screen.findByRole('button', { name: wordsAnywhere('body.measure.diabetes') }))
    await screen.findByRole('heading', { level: 1, name: words('body.measure.diabetes') })
    await user.click(screen.getByRole('button', { name: new RegExp(`^(${words('diabetes.start')}|${words('diabetes.startAgain')})$`) }))
    for (const question of c.questions) {
      await user.click(within(await screen.findByRole('radiogroup', { name: question.text })).getAllByRole('radio')[0]!)
    }
    await user.click(within(await screen.findByRole('radiogroup', { name: c.waist.groupQuestion.text })).getAllByRole('radio')[0]!)
    await user.click(within(await screen.findByRole('radiogroup', { name: c.waist.text })).getAllByRole('radio')[0]!)

    await screen.findByRole('heading', { level: 1, name: words('diabetes.resultTitle') })
    const label = screen.getByText(words('diabetes.yourScore'))
    const shown = label.parentElement!.textContent
    await user.click(screen.getByRole('button', { name: words('diabetes.save') }))
    await screen.findByRole('button', { name: words('diabetes.backToBody') })
    // Same score, same words. Saving used to blank the result.
    expect(screen.getByText(words('diabetes.yourScore')).parentElement!.textContent).toBe(shown)
  })
})

describe('My GP list', () => {
  it('lays the visit out as four numbered steps, with what is booked, the numbers to take and questions to ask', async () => {
    const user = await openDemo()
    await openFromMore(user, 'gpList')
    await screen.findByRole('heading', { level: 1, name: words('gp.title') })

    expect(await screen.findByText(gpList.screen.booked)).toBeInTheDocument()
    // The four steps, in order.
    const steps = gpList.screen.steps
    const list = screen.getByRole('heading', { level: 2, name: steps.title }).parentElement!.nextElementSibling as HTMLElement
    expect(list.tagName).toBe('OL')
    expect(within(list).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([steps.book, steps.numbers, gpList.screen.askTitle, steps.been])

    // Step 1 is done: everything is booked already, so the screen does not ask the driver to book again.
    expect(visitStep(steps.book).getByText(words('gp.bookedTag'))).toBeInTheDocument()
    expect(screen.getAllByText(words('gp.bookedTag'))).toHaveLength(1)
    expect(screen.queryByRole('button', { name: words('gp.booked') })).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
    // Step 2: the numbers, and who can see them.
    expect(visitStep(steps.numbers).getByText(gpList.screen.privacy)).toBeInTheDocument()
    expect(visitStep(steps.numbers).getAllByRole('listitem').length).toBeGreaterThan(0)
    // Step 3: a question for each thing on the list, and the two that are always there.
    for (const id of ['diabetes', 'waist', 'weight'] as const) expect(visitStep(gpList.screen.askTitle).getByText(topic(id).ask)).toBeInTheDocument()
    expect(visitStep(gpList.screen.askTitle).getByText(gpList.screen.heartAsk)).toBeInTheDocument()
    expect(visitStep(gpList.screen.askTitle).getByText(gpList.screen.alwaysAsk)).toBeInTheDocument()
    // Step 4 is the next thing to do, so it holds the screen's one main button.
    expect(visitStep(steps.been).getByRole('button', { name: words('gp.seen') })).toBeInTheDocument()
    expect(mainButtons()).toEqual([words('gp.seen')])

    expect(screen.getByText(words('gp.noPoints'))).toBeInTheDocument()
    expect(screen.getByRole('link', { name: gpList.findGp.callLabel })).toHaveAttribute('href', `tel:${gpList.findGp.tel}`)
  })

  it('asks for the booking first when something is not booked yet, and then moves the main button on', async () => {
    const user = await openDemo()
    const high = content.bloodPressure.bands.find((b) => b.id === 'bp-high')!
    expect(high.action).toBe('gp')
    await logBloodPressure(user, 152, 94)
    await openTab(user, 'today')
    await openFromMore(user, 'gpList')
    await screen.findByRole('heading', { level: 1, name: words('gp.title') })

    const steps = gpList.screen.steps
    // Blood pressure is new on the list. The three things from before are booked already.
    expect(within(await screen.findByRole('alert')).getByRole('heading', { name: safetyCard('gp').title })).toBeInTheDocument()
    expect(screen.getAllByText(words('gp.bookedTag'))).toHaveLength(3)
    expect(mainButtons()).toEqual([words('gp.booked')])

    await user.click(visitStep(steps.book).getByRole('button', { name: words('gp.booked') }))
    expect(await screen.findByText(gpList.screen.booked)).toBeInTheDocument()
    await waitFor(() => expect(mainButtons()).toEqual([words('gp.seen')]))
    expect(screen.getAllByText(words('gp.bookedTag'))).toHaveLength(1)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('clears the list on "I\'ve been", and gives no points for it', async () => {
    const user = await openDemo()
    await openFromMore(user, 'gpList')
    await screen.findByText(gpList.screen.booked)
    const pointsBefore = await inDemoStore((db) => db.ledger.count())

    await user.click(screen.getByRole('button', { name: words('gp.seen') }))
    expect(await screen.findByText(gpList.screen.afterSeen)).toBeInTheDocument()
    expect(screen.getByText(gpList.screen.empty)).toBeInTheDocument()
    expect(screen.getByText(wordsPattern('gp.lastVisit'))).toBeInTheDocument()
    expect(screen.queryByText(words('gp.bookedTag'))).toBeNull()

    const rows = await inDemoStore((db) => db.followUps.toArray())
    expect(rows.filter((r) => !r.deleted).map((r) => r.status)).toEqual(['seen', 'seen', 'seen'])
    expect(await inDemoStore((db) => db.ledger.count())).toBe(pointsBefore)

    // The lights have not changed, but the same things do not come straight back.
    await openTab(user, 'today')
    await openFromMore(user, 'gpList')
    expect(await screen.findByText(gpList.screen.empty)).toBeInTheDocument()
  })

  it('"Stop reminding me" asks first, then clears the list without saying a visit happened', async () => {
    const user = await openDemo()
    await openFromMore(user, 'gpList')
    await screen.findByText(gpList.screen.booked)

    await user.click(screen.getByRole('button', { name: words('gp.drop') }))
    const sheet = within(await screen.findByRole('dialog', { name: words('gp.dropTitle') }))
    expect(sheet.getByText(words('gp.dropText', { days: gpList.timing.quietDaysAfterDropped }))).toBeInTheDocument()
    await user.click(sheet.getByRole('button', { name: words('common.cancel') }))
    expect(screen.getByText(gpList.screen.booked)).toBeInTheDocument()
    expect(screen.getAllByText(words('gp.bookedTag'))).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: words('gp.drop') }))
    await user.click(within(await screen.findByRole('dialog', { name: words('gp.dropTitle') })).getByRole('button', { name: words('gp.dropYes') }))
    expect(await screen.findByText(gpList.screen.empty)).toBeInTheDocument()
    expect(screen.queryByText(wordsPattern('gp.lastVisit'))).toBeNull()
    expect(screen.queryByText(gpList.screen.afterSeen)).toBeNull()
  })
})

describe('The one other thing on Today', () => {
  it('offers the made-up driver the one check he has left, and never two things at once', async () => {
    const user = await openDemo()
    const card = await checkCard(snore.name)
    expect(within(card).getByText(longHaul.yearly.snoreCheck.text)).toBeInTheDocument()
    expect(oneMoreCards()).toHaveLength(1)
    // It sits under the day's steps, and step 1 keeps the screen's one main button.
    const stepsTitle = screen.getByRole('heading', { level: 2, name: words('today.steps.title') })
    expect(stepsTitle.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(mainButtons()).toEqual([words('today.steps.carryOn')])

    await user.click(within(card).getByRole('button', { name: words('common.start') }))
    await screen.findByRole('heading', { level: 1, name: snore.name })
  })

  it('shows the driver medical countdown as a row of its own: not in the queue, and with no "Not now"', async () => {
    const user = await openDemo()
    // The made-up driver's medical is coming up. A check is on offer at the same time, and neither hides the other.
    const card = await checkCard(snore.name)
    const medical = await medicalRow()
    expect(card.contains(medical)).toBe(false)
    expect(within(medical).getByText(content.medical.messages.amber)).toBeInTheDocument()
    // The row is a plain one. It is never the screen's main button.
    expect(medical.className).not.toContain('bg-brand')
    expect(mainButtons()).toEqual([words('today.steps.carryOn')])

    // Putting the check off does not put the countdown off.
    await notNow(user, card)
    await waitFor(() => expect(screen.queryByRole('heading', { level: 3, name: snore.name })).toBeNull())
    expect(await medicalRow()).toBeInTheDocument()

    await user.click(await medicalRow())
    await screen.findByRole('heading', { level: 1, name: words('medical.title') })
  })

  it('"Not now" puts a check away, and it stays away', async () => {
    const user = await openDemo()
    const card = await checkCard(snore.name)
    await notNow(user, card)
    await waitFor(() => expect(screen.queryByRole('heading', { level: 3, name: snore.name })).toBeNull())
    // The same check does not pop back up in its place.
    expect(oneMoreCards().length).toBeLessThanOrEqual(1)

    await openTab(user, 'body')
    await openTab(user, 'today')
    await screen.findByRole('heading', { level: 2, name: words('today.steps.title') })
    expect(screen.queryByRole('heading', { level: 3, name: snore.name })).toBeNull()
  })

  it('lets the monthly service through once the last check is put off, one number at a time', async () => {
    const user = await openDemo()
    // Make the demo driver's waist reading old enough to be due for its monthly check.
    await inDemoStore(async (db) => {
      const waist = (await db.bodyEntries.toArray()).filter((e) => e.measure === 'waist')
      expect(waist.length).toBeGreaterThan(0)
      await db.bodyEntries.bulkPut(waist.map((e) => ({ ...e, localDate: '2026-01-05' })))
    })
    const card = await checkCard(snore.name)
    // While a check is on offer, the monthly service waits.
    expect(screen.queryByText(longHaul.service.title)).toBeNull()

    await notNow(user, card)
    const service = await oneMoreCard(words('body.measure.waist'))
    expect(within(service).getByText(longHaul.service.title)).toBeInTheDocument()
    expect(within(service).getByRole('button', { name: words('body.add.waist') })).toBeInTheDocument()
    // "Not now" puts off that one number, and it does not come straight back.
    await notNow(user, service)
    await waitFor(() => expect(screen.queryByRole('heading', { level: 3, name: words('body.measure.waist') })).toBeNull())
  })

  it('puts a GP reminder first after a high reading, and "Not now" takes nothing off the GP list', async () => {
    const user = await openDemo()
    const high = content.bloodPressure.bands.find((b) => b.id === 'bp-high')!
    expect(high.action).toBe('gp')
    await logBloodPressure(user, 152, 94)

    await openTab(user, 'today')
    const card = await oneMoreCard(safetyCard('gp').title)
    expect(within(card).getByText(gpList.reminder.listLead)).toBeInTheDocument()
    expect(within(card).getByText(topic('bp').name)).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: words('gp.open') })).toBeInTheDocument()
    // The reminder is the one thing on offer. The check waits behind it, out of sight.
    expect(screen.queryByRole('heading', { level: 3, name: snore.name })).toBeNull()
    // The driver medical countdown is not in that queue, so it still shows.
    expect(await medicalRow()).toBeInTheDocument()
    // It sits under the day's steps, so the steps keep the main button.
    const stepsTitle = screen.getByRole('heading', { level: 2, name: words('today.steps.title') })
    expect(stepsTitle.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(mainButtons()).toEqual([words('today.steps.carryOn')])

    await notNow(user, card)
    // The next thing takes its place.
    await checkCard(snore.name)
    // Putting the reminder off takes nothing off the list itself.
    await openFromMore(user, 'gpList')
    expect(await screen.findByText(topic('bp').ask)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: words('gp.booked') })).toBeInTheDocument()
  })

  it('puts "see a doctor today" above the day\'s steps, and does not let it be put off', async () => {
    const user = await openDemo()
    const veryHigh = content.bloodPressure.bands.find((b) => b.id === 'bp-very-high')!
    expect(veryHigh.action).toBe('urgent')
    await logBloodPressure(user, 186, 112)

    await openTab(user, 'today')
    const card = await oneMoreCard(safetyCard('urgent').title)
    expect(within(card).getByText(topic('bp').name)).toBeInTheDocument()
    expect(within(card).queryByRole('button', { name: words('common.notNow') })).toBeNull()
    // The one reminder that comes before the day's steps.
    const stepsTitle = screen.getByRole('heading', { level: 2, name: words('today.steps.title') })
    expect(card.compareDocumentPosition(stepsTitle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    await user.click(within(card).getByRole('button', { name: words('gp.open') }))
    await screen.findByRole('heading', { level: 1, name: words('gp.title') })
    expect(within(await screen.findByRole('alert')).getByRole('heading', { name: safetyCard('urgent').title })).toBeInTheDocument()
  })

  it('gives a brand-new driver the starting checks one at a time', async () => {
    const backend = new FakeBackend()
    // This driver skipped the 2-minute check in set-up, so all five are still to do.
    const user = await newDriver(backend)
    const first = await checkCard(words('body.measure.sleep'))
    expect(within(first).getByRole('button', { name: words('body.add.sleep') })).toBeInTheDocument()
    expect(oneMoreCards()).toHaveLength(1)
    // Step 1 holds the screen's one main button. The check's own button is a quiet one.
    expect(mainButtons()).toEqual([words('common.start')])

    // "Not now" puts off that one check only. The next one takes its place.
    await notNow(user, first)
    const second = await checkCard(snore.name)
    expect(within(second).getByRole('button', { name: words('common.start') })).toBeInTheDocument()
    expect(oneMoreCards()).toHaveLength(1)
    expect(mainButtons()).toEqual([words('common.start')])
  })

  it('takes a check away once it is done, and comes back to Today for the next one', async () => {
    const backend = new FakeBackend()
    const user = await newDriver(backend)
    const first = await checkCard(words('body.measure.sleep'))
    // Put sleep off, and the snore check takes its place.
    await notNow(user, first)
    const second = await checkCard(snore.name)
    await user.click(within(second).getByRole('button', { name: words('common.start') }))
    await screen.findByRole('heading', { level: 1, name: snore.name })
    await answerSnoreCheck(user, [])
    await user.click(screen.getByRole('button', { name: words('snore.save') }))
    await screen.findByText(words('snore.savedNote'))

    // A check opened from the Today screen goes back to it, where the next one is waiting.
    await user.click(screen.getByRole('button', { name: words('common.backToToday') }))
    await screen.findByRole('heading', { level: 1, name: words('today.title') })
    await checkCard(words('body.measure.diabetes'))
    expect(screen.queryByRole('heading', { level: 3, name: snore.name })).toBeNull()
  })

  it('shows a brand-new driver the first-week goal once a stretch is finished, not on Today', async () => {
    const backend = new FakeBackend()
    const user = await newDriver(backend)
    await checkCard(words('body.measure.sleep'))
    const week = longHaul.firstWeek
    // Today stays short: no first-week card there.
    expect(screen.queryByText(week.text)).toBeNull()

    // Step 2, the stretch, opened straight from its row.
    const stretch = words('today.steps.stepName', { number: 2, name: words('today.steps.stretch.title') })
    await user.click(screen.getByRole('button', { name: stretch }))
    const at = content.pitStop.moments.find((m) => m.id === 'break')!
    await user.click(await screen.findByRole('button', { name: at.name }))
    await screen.findByRole('heading', { level: 1, name: words('pitstop.move.title') })
    const offered: readonly string[] = at.routines
    const routine = content.routines.items.find((r) => offered.includes(r.id) && screen.queryByText(r.name) !== null)!
    await user.click(screen.getByRole('button', { name: words('pitstop.move.start') }))
    await screen.findByRole('timer')
    for (let i = 1; i < routine.steps.length; i++) await user.click(screen.getByRole('button', { name: words('programs.nextStep') }))
    await user.click(screen.getByRole('button', { name: words('programs.finishRoutine') }))

    // The finish screen counts the day towards the first week.
    await screen.findByRole('heading', { level: 1, name: words('pitstop.done.title') })
    expect(await screen.findByText(wordsAnywhere('pitstop.done.firstWeekCount', { done: 1, goal: week.goalDays }))).toBeInTheDocument()
    expect(screen.getByText(week.text)).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: words('pitstop.done.firstWeekProgress') })).toBeInTheDocument()
  })
})

describe('What the server is sent', () => {
  it('gets the snore check result and the GP list line, and never an answer', async () => {
    const backend = new FakeBackend()
    const user = await newDriver(backend)
    await openSnoreCheck(user)
    await answerSnoreCheck(user, ['snore', 'wheel'])
    await user.click(screen.getByRole('button', { name: words('snore.save') }))
    await screen.findByText(words('snore.savedNote'))

    await waitFor(() => expect(backend.serverRows(EMAIL, 'snoreChecks')).toHaveLength(1), { timeout: 10_000 })
    await waitFor(() => expect(backend.serverRows(EMAIL, 'followUps')).toHaveLength(1), { timeout: 10_000 })
    const sent = backend.pushes.filter((p) => p.table === 'snoreChecks' || p.table === 'followUps').flatMap((p) => p.rows)
    expect(sent.some((row) => row.outcome === 'drowsy')).toBe(true)
    expect(sent.some((row) => row.topic === 'snore')).toBe(true)
    const allowed = new Set(['id', 'localDate', 'outcome', 'contentVersion', 'deleted', 'updatedAt', 'topic', 'raisedOn', 'status', 'statusOn', 'remindOn'])
    for (const row of sent) for (const field of Object.keys(row)) expect(allowed.has(field), `"${field}" was sent to the server`).toBe(true)
    const text = JSON.stringify(sent)
    for (const question of snore.questions) {
      if (question.id !== 'snore') expect(text).not.toContain(question.id)
      expect(text).not.toContain(question.text)
    }
  })
})

describe('Free phone coaching', () => {
  it('is reached from the GP list, and every number dials what health-content says', async () => {
    const c = content.phoneCoaching
    const user = await openDemo()
    await openFromMore(user, 'gpList')
    await user.click(await screen.findByRole('button', { name: new RegExp(`^${words('more.phoneCoaching.title')}`) }))
    await screen.findByRole('heading', { level: 1, name: words('more.phoneCoaching.title') })

    expect(screen.getByText(c.intro)).toBeInTheDocument()
    expect(screen.getByText(c.rules)).toBeInTheDocument()
    const calls = screen.getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('tel:'))
    expect(calls.map((a) => a.getAttribute('href'))).toEqual(c.services.map((s) => `tel:${s.tel}`))
    expect(calls.map((a) => a.textContent)).toEqual(c.services.map((s) => words('about.call', { number: s.phone })))
    // The number a driver reads is the number the button dials.
    for (const service of c.services) expect(service.tel).toBe(service.phone.replace(/\D/g, ''))
    for (const note of c.notes) expect(screen.getByText(note)).toBeInTheDocument()
  })

  it('has its own row on the More screen', async () => {
    const user = await openDemo()
    await openFromMore(user, 'phoneCoaching')
    await screen.findByRole('heading', { level: 1, name: words('more.phoneCoaching.title') })
  })
})

describe('Why it is built this way', () => {
  it('is in Settings, lists every finding, and says the app is not proven', async () => {
    const c = content.evidence
    const user = await openDemo()
    await openFromMore(user, 'settings')
    await user.click(await screen.findByRole('button', { name: new RegExp(`^${c.title}`) }))
    await screen.findByRole('heading', { level: 1, name: c.title })

    expect(screen.getByText(c.honest.text)).toBeInTheDocument()
    expect(c.honest.text).toMatch(/No app like this one has been proven to work/)
    for (const finding of c.findings) {
      const card = within(screen.getByRole('heading', { level: 3, name: finding.title }).closest('li')!)
      expect(card.getByText(finding.found)).toBeInTheDocument()
      expect(card.getByText(finding.app)).toBeInTheDocument()
      expect(card.getByText(finding.from)).toBeInTheDocument()
    }
    for (const point of c.gaps.points) expect(screen.getByText(point.text)).toBeInTheDocument()
  })
})

describe('Trophies for the long haul', () => {
  it('are on the Progress screen, and the snore check one is earned by doing the check', async () => {
    const user = await openDemo()
    await openFromMore(user, 'progress')
    await screen.findByRole('heading', { level: 1, name: words('progress.title') })
    const trophy = (id: string) => within(screen.getByText(words(`trophies.${id}.name`)).closest('li')!)
    for (const id of ['snore-check', 'week-5', 'weeks-4', 'weeks-12', 'weeks-26', 'weeks-52']) {
      expect(trophy(id).getByText(words(`trophies.${id}.how`))).toBeInTheDocument()
    }
    expect(trophy('snore-check').queryByText(words('progress.earned'))).toBeNull()
    expect(screen.getByText(words('points.rules.snoreCheck', { points: pointsRules.awards.snoreCheck }))).toBeInTheDocument()

    await openSnoreCheck(user)
    await answerSnoreCheck(user, [])
    await user.click(screen.getByRole('button', { name: words('snore.save') }))
    await screen.findByText(words('snore.savedNote'))
    await user.click(screen.getByRole('button', { name: words('snore.backToBody') }))
    await screen.findByRole('heading', { level: 1, name: words('body.title') })
    await openFromMore(user, 'progress')
    await screen.findByRole('heading', { level: 1, name: words('progress.title') })
    expect(trophy('snore-check').getByText(words('progress.earned'))).toBeInTheDocument()
  })
})
