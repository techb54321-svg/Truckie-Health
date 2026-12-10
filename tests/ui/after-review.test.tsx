/**
 * The parts added after the evidence review, tapped through on the real screens:
 * the snore check, the GP list, the starting checks and the one "next up" card on Today,
 * the free phone coaching list and the "Why it is built this way" page.
 *
 * What these tests hold the app to:
 *   - the snore check keeps its result and never its answers, and "no signs" is not an all-clear
 *   - a result that says "see your GP" goes on the GP list
 *   - nothing on the GP list earns points, and "I've been" clears it
 *   - Today shows ONE "next up" card at a time, and a GP reminder comes first
 *   - the starting checks are offered one at a time, and nothing else asks for a check meanwhile
 *   - "see a doctor today" cannot be put off
 *   - every number on the coaching list dials the number written in health-content
 *   - the evidence page says plainly that the app has not been proven to work
 */
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { content } from '../../health-content/index.ts'
import type { Action } from '../../health-content/schema.ts'
import { App } from '../../src/app/App.tsx'
import { DEMO_DB, TruckieDb } from '../../src/data/db.ts'
import { FakeBackend } from '../../src/data/fake-backend.ts'
import { pointsRules } from '../../src/domain/points.ts'
import { freshPhone } from './fresh.ts'
import { agreeAndSetUp } from './set-up.ts'
import { words, wordsAnywhere, wordsPattern } from './words.ts'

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

const nextUpCards = () => screen.queryAllByRole('region', { name: words('today.nextUp.label') })

/** The "Your starting checks" card, once it is offering the check we are waiting for. */
async function startingCard(check: string): Promise<HTMLElement> {
  const card = await screen.findByRole('region', { name: starting.title })
  await within(card).findByText(check)
  return card
}

/** The one "next up" card, once it has the heading we are waiting for. */
async function nextUpCard(title: string): Promise<HTMLElement> {
  await screen.findByRole('heading', { level: 2, name: title })
  const cards = nextUpCards()
  expect(cards).toHaveLength(1)
  expect(within(cards[0]!).getByRole('heading', { level: 2, name: title })).toBeInTheDocument()
  return cards[0]!
}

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
  it('shows what is booked, the numbers to take along and questions to ask', async () => {
    const user = await openDemo()
    await openFromMore(user, 'gpList')
    await screen.findByRole('heading', { level: 1, name: words('gp.title') })

    expect(await screen.findByText(gpList.screen.booked)).toBeInTheDocument()
    expect(screen.getAllByText(words('gp.bookedTag'))).toHaveLength(3)
    for (const id of ['diabetes', 'waist', 'weight'] as const) expect(screen.getByText(topic(id).ask)).toBeInTheDocument()
    expect(screen.getByText(gpList.screen.heartAsk)).toBeInTheDocument()
    expect(screen.getByText(gpList.screen.alwaysAsk)).toBeInTheDocument()
    expect(screen.getByText(gpList.screen.privacy)).toBeInTheDocument()
    expect(screen.getByText(words('gp.noPoints'))).toBeInTheDocument()
    expect(screen.getByRole('link', { name: gpList.findGp.callLabel })).toHaveAttribute('href', `tel:${gpList.findGp.tel}`)
    // Everything is booked already, so the screen does not ask the driver to book again.
    expect(screen.queryByRole('button', { name: words('gp.booked') })).toBeNull()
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
    expect(screen.getAllByText(words('gp.bookedTag'))).toHaveLength(3)

    await user.click(screen.getByRole('button', { name: words('gp.drop') }))
    await user.click(within(await screen.findByRole('dialog', { name: words('gp.dropTitle') })).getByRole('button', { name: words('gp.dropYes') }))
    expect(await screen.findByText(gpList.screen.empty)).toBeInTheDocument()
    expect(screen.queryByText(wordsPattern('gp.lastVisit'))).toBeNull()
    expect(screen.queryByText(gpList.screen.afterSeen)).toBeNull()
  })
})

describe('The starting checks and the "next up" card on Today', () => {
  it('offers the one starting check the demo driver has left, and does not ask for it twice', async () => {
    const user = await openDemo()
    const card = await startingCard(snore.name)
    expect(within(card).getByText(words('today.starting.count', { done: 4, total: starting.order.length }))).toBeInTheDocument()
    expect(within(card).getByText(longHaul.yearly.snoreCheck.text)).toBeInTheDocument()
    // The yearly card for the same check waits its turn, so the screen asks once.
    expect(nextUpCards()).toHaveLength(0)

    await user.click(within(card).getByRole('button', { name: words('common.start') }))
    await screen.findByRole('heading', { level: 1, name: snore.name })
  })

  it('"Not now" puts a starting check away, and it stays away', async () => {
    const user = await openDemo()
    const card = await startingCard(snore.name)
    await user.click(within(card).getByRole('button', { name: words('common.notNow') }))
    await waitFor(() => expect(screen.queryByRole('region', { name: starting.title })).toBeNull())
    // The yearly card for the check that was just put off does not pop up in its place.
    expect(screen.queryByRole('heading', { name: longHaul.yearly.snoreCheck.title })).toBeNull()
    expect(nextUpCards().length).toBeLessThanOrEqual(1)

    await openTab(user, 'body')
    await openTab(user, 'today')
    expect(screen.queryByRole('region', { name: starting.title })).toBeNull()
    expect(screen.queryByRole('heading', { name: longHaul.yearly.snoreCheck.title })).toBeNull()
  })

  it('lets the monthly service through once the last starting check is put off', async () => {
    const user = await openDemo()
    // Make the demo driver's waist reading old enough to be due for its monthly check.
    await inDemoStore(async (db) => {
      const waist = (await db.bodyEntries.toArray()).filter((e) => e.measure === 'waist')
      expect(waist.length).toBeGreaterThan(0)
      await db.bodyEntries.bulkPut(waist.map((e) => ({ ...e, localDate: '2026-01-05' })))
    })
    const card = await startingCard(snore.name)
    // While the starting check is on offer, the monthly service waits.
    expect(screen.queryByRole('heading', { name: longHaul.service.title })).toBeNull()

    await user.click(within(card).getByRole('button', { name: words('common.notNow') }))
    const service = await nextUpCard(longHaul.service.title)
    expect(within(service).getByRole('button', { name: words('body.add.waist') })).toBeInTheDocument()
  })

  it('puts a GP reminder first after a high reading, and "Not now" takes nothing off the GP list', async () => {
    const user = await openDemo()
    await startingCard(snore.name)
    const high = content.bloodPressure.bands.find((b) => b.id === 'bp-high')!
    expect(high.action).toBe('gp')
    await logBloodPressure(user, 152, 94)

    await openTab(user, 'today')
    const card = await nextUpCard(safetyCard('gp').title)
    expect(within(card).getByText(gpList.reminder.listLead)).toBeInTheDocument()
    expect(within(card).getByText(topic('bp').name)).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: words('gp.open') })).toBeInTheDocument()
    // The reminder does not hide the starting checks. They stay on the screen under it.
    await startingCard(snore.name)

    await user.click(within(card).getByRole('button', { name: words('common.notNow') }))
    await waitFor(() => expect(nextUpCards()).toHaveLength(0))
    // Putting the reminder off takes nothing off the list itself.
    await openFromMore(user, 'gpList')
    expect(await screen.findByText(topic('bp').ask)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: words('gp.booked') })).toBeInTheDocument()
  })

  it('does not let "see a doctor today" be put off', async () => {
    const user = await openDemo()
    const veryHigh = content.bloodPressure.bands.find((b) => b.id === 'bp-very-high')!
    expect(veryHigh.action).toBe('urgent')
    await logBloodPressure(user, 186, 112)

    await openTab(user, 'today')
    const card = await nextUpCard(safetyCard('urgent').title)
    expect(within(card).getByText(topic('bp').name)).toBeInTheDocument()
    expect(within(card).queryByRole('button', { name: words('common.notNow') })).toBeNull()
    await user.click(within(card).getByRole('button', { name: words('gp.open') }))
    await screen.findByRole('heading', { level: 1, name: words('gp.title') })
    expect(within(await screen.findByRole('alert')).getByRole('heading', { name: safetyCard('urgent').title })).toBeInTheDocument()
  })

  it('gives a brand-new driver the starting checks one at a time, and the first-week goal on the pit stop card', async () => {
    const backend = new FakeBackend()
    // This driver skipped the 2-minute check in set-up, so all five are still to do.
    const user = await newDriver(backend)
    const first = await startingCard(words('body.measure.sleep'))
    expect(within(first).getByText(words('today.starting.count', { done: 0, total: starting.order.length }))).toBeInTheDocument()
    expect(within(first).getByRole('button', { name: words('body.add.sleep') })).toBeInTheDocument()

    // "Not now" puts off that one check only. The card moves on to the next.
    await user.click(within(first).getByRole('button', { name: words('common.notNow') }))
    const second = await startingCard(snore.name)
    expect(within(second).getByRole('button', { name: words('common.start') })).toBeInTheDocument()
    // Nothing else asks for a check while the card is offering one.
    expect(nextUpCards()).toHaveLength(0)

    // The first-week goal sits on the pit stop card, because the pit stop is how a day gets counted.
    const pitStop = within(screen.getByRole('region', { name: words('today.pitStop.title') }))
    expect(pitStop.getByText(wordsAnywhere('today.nextUp.firstWeekCount', { done: 0, goal: longHaul.firstWeek.goalDays }))).toBeInTheDocument()
    expect(pitStop.getByText(longHaul.firstWeek.text)).toBeInTheDocument()
    expect(pitStop.getByRole('progressbar', { name: words('today.nextUp.firstWeekProgress') })).toBeInTheDocument()
  })

  it('takes a starting check off the card once it is done, and comes back to Today for the next one', async () => {
    const backend = new FakeBackend()
    const user = await newDriver(backend)
    const first = await startingCard(words('body.measure.sleep'))
    // Put sleep off, and the card moves on to the snore check.
    await user.click(within(first).getByRole('button', { name: words('common.notNow') }))
    const second = await startingCard(snore.name)
    await user.click(within(second).getByRole('button', { name: words('common.start') }))
    await screen.findByRole('heading', { level: 1, name: snore.name })
    await answerSnoreCheck(user, [])
    await user.click(screen.getByRole('button', { name: words('snore.save') }))
    await screen.findByText(words('snore.savedNote'))

    // A check opened from the Today screen goes back to it, where the next one is waiting.
    await user.click(screen.getByRole('button', { name: words('common.backToToday') }))
    await screen.findByRole('heading', { level: 1, name: words('today.title') })
    const third = await startingCard(words('body.measure.diabetes'))
    expect(within(third).getByText(words('today.starting.count', { done: 1, total: starting.order.length }))).toBeInTheDocument()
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
