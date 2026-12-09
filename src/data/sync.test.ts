import { totalPoints } from '../domain/points.ts'
import { TruckieDb } from './db.ts'
import { FakeBackend } from './fake-backend.ts'
import { Repo } from './repo.ts'
import { SyncEngine } from './sync.ts'

let n = 0
const NOW = '2026-03-12T08:00:00'

async function signedInDriver(backend: FakeBackend, email = 'driver.one@example.com') {
  await backend.signUp({ email, password: 'long-enough-password', displayName: 'Test' })
  await backend.redeemAccessCode('TEST-CODE')
  return phoneFor(backend)
}

function phoneFor(backend: FakeBackend) {
  const db = new TruckieDb(`sync-test-${++n}-${Math.random()}`)
  const repo = new Repo(db, { now: () => new Date(NOW) })
  return { db, repo, sync: new SyncEngine(db, backend) }
}

describe('syncing with the server', () => {
  it('sends changes up, consent first, then marks them as saved', async () => {
    const backend = new FakeBackend({ now: () => new Date(NOW) })
    const { repo, sync } = await signedInDriver(backend)
    await repo.recordConsent('core', true)
    await repo.checkIn('eat', 3)
    await repo.addBodyEntry({ measure: 'waist', value: 104 })
    expect(await repo.countUnsynced()).toBe(3)

    const result = await sync.syncNow()
    expect(result).toMatchObject({ ok: true, pushed: 3 })
    expect(backend.pushes.map((p) => p.table)).toEqual(['consents', 'checkins', 'bodyEntries'])
    expect(await repo.countUnsynced()).toBe(0)
    expect(backend.serverRows('driver.one@example.com', 'checkins')).toHaveLength(1)
  })

  it('never sends phone-only bookkeeping to the server', async () => {
    const backend = new FakeBackend({ now: () => new Date(NOW) })
    const { repo, sync } = await signedInDriver(backend)
    await repo.recordConsent('core', true)
    await repo.saveSettings({ heightCm: 180 })
    await sync.syncNow()
    for (const push of backend.pushes) for (const row of push.rows) {
      expect(row).not.toHaveProperty('dirty')
      expect(row).not.toHaveProperty('confirmed')
    }
    expect(backend.pushes.find((p) => p.table === 'settings')!.rows[0]).not.toHaveProperty('id')
  })

  it('keeps working offline and catches up later', async () => {
    const backend = new FakeBackend({ now: () => new Date(NOW) })
    const { repo, sync } = await signedInDriver(backend)
    await repo.recordConsent('core', true)
    backend.offline = true
    await repo.checkIn('eat', 3)
    await repo.checkIn('move', 2)
    expect(await sync.syncNow()).toMatchObject({ ok: false, error: 'network' })
    expect(await repo.countUnsynced()).toBe(3)
    expect(totalPoints(await repo.db.ledger.toArray())).toBe(10) // points still show while offline

    backend.offline = false
    expect(await sync.syncNow()).toMatchObject({ ok: true, pushed: 3 })
    expect(await repo.countUnsynced()).toBe(0)
  })

  it('is safe to repeat: sending twice does not double anything', async () => {
    const backend = new FakeBackend({ now: () => new Date(NOW) })
    const { repo, sync } = await signedInDriver(backend)
    await repo.recordConsent('core', true)
    await repo.checkIn('eat', 3)
    await sync.syncNow()
    await repo.db.checkins.toCollection().modify({ dirty: 1 }) // pretend the "saved" tick was lost
    await sync.syncNow()
    expect(backend.serverRows('driver.one@example.com', 'checkins')).toHaveLength(1)
    expect(backend.serverRows('driver.one@example.com', 'ledger')).toHaveLength(1)
  })

  it("lets the server's points ledger have the final say", async () => {
    const backend = new FakeBackend({ now: () => new Date(NOW) })
    const { repo, sync, db } = await signedInDriver(backend)
    await repo.recordConsent('core', true)
    await repo.checkIn('eat', 3)
    // A made-up award the server knows nothing about (as if the phone's clock was wrong).
    await db.ledger.put({ awardKey: 'checkin:1999-01-01:eat', kind: 'checkin', points: 5, localDate: '1999-01-01', createdAt: NOW, confirmed: 0 })
    await sync.syncNow()
    const ledger = await db.ledger.toArray()
    expect(ledger.map((l) => l.awardKey)).toEqual(['checkin:2026-03-12:eat'])
    expect(ledger[0]!.confirmed).toBe(1)
  })

  it('brings everything down onto a second phone', async () => {
    const backend = new FakeBackend({ now: () => new Date(NOW) })
    const first = await signedInDriver(backend)
    await first.repo.recordConsent('core', true)
    await first.repo.saveSettings({ heightCm: 181, sex: 'male' })
    await first.repo.checkIn('sleep', 2)
    await first.repo.setHabitActive('water-bottle', true)
    await first.sync.syncNow()

    const second = phoneFor(backend)
    const result = await second.sync.syncNow()
    expect(result.ok).toBe(true)
    expect(await second.repo.getSettings()).toMatchObject({ heightCm: 181, sex: 'male', dirty: 0 })
    expect(await second.db.checkins.count()).toBe(1)
    expect(await second.repo.getConsents()).toMatchObject({ core: true })
    expect(totalPoints(await second.db.ledger.toArray())).toBe(5)
    expect(await second.repo.countUnsynced()).toBe(0)
  })

  it('does not overwrite a change the driver has not sent yet', async () => {
    const backend = new FakeBackend({ now: () => new Date(NOW) })
    const { repo, sync } = await signedInDriver(backend)
    await repo.recordConsent('core', true)
    await repo.saveSettings({ heightCm: 180 })
    await sync.syncNow()
    backend.plant('driver.one@example.com', 'settings', 'me', { ...(await repo.getSettings()), heightCm: 150 })
    backend.offline = true
    await repo.saveSettings({ heightCm: 182 })
    backend.offline = false
    await sync.syncNow()
    expect((await repo.getSettings()).heightCm).toBe(182)
    expect(backend.serverRows('driver.one@example.com', 'settings')[0]).toMatchObject({ heightCm: 182 })
  })

  it('brings down messages from the coach', async () => {
    const backend = new FakeBackend({ now: () => new Date(NOW) })
    const { db, sync, repo } = await signedInDriver(backend)
    await repo.recordConsent('core', true)
    await sync.syncNow()
    backend.plant('driver.one@example.com', 'coachMessages', 'm1', { id: 'm1', sender: 'coach', body: 'How are you going?', createdAt: NOW, readAt: null })
    await sync.syncNow()
    expect(await db.coachMessages.toArray()).toMatchObject([{ id: 'm1', sender: 'coach', dirty: 0 }])
  })
})

describe('privacy rules the app relies on (pretend server mirrors the real one)', () => {
  it('refuses health data until the driver has an access code and has given consent', async () => {
    const backend = new FakeBackend({ now: () => new Date(NOW) })
    await backend.signUp({ email: 'new.driver@example.com', password: 'long-enough-password', displayName: 'New' })
    const { repo, sync } = phoneFor(backend)
    await repo.checkIn('eat', 3)
    expect(await sync.syncNow()).toMatchObject({ ok: false, error: 'not_allowed' })

    await backend.redeemAccessCode('TEST-CODE')
    expect(await sync.syncNow()).toMatchObject({ ok: false, error: 'not_allowed' }) // still no consent

    await repo.recordConsent('core', true)
    expect(await sync.syncNow()).toMatchObject({ ok: true })
  })

  it('only ever gives a driver their own rows', async () => {
    const backend = new FakeBackend({ now: () => new Date(NOW) })
    const a = await signedInDriver(backend, 'driver.a@example.com')
    await a.repo.recordConsent('core', true)
    await a.repo.addBodyEntry({ measure: 'bp', systolic: 150, diastolic: 95 })
    await a.sync.syncNow()
    await backend.signOut()

    const b = await signedInDriver(backend, 'driver.b@example.com')
    await b.sync.syncNow()
    expect(await b.db.bodyEntries.count()).toBe(0)
    expect(JSON.stringify(await backend.exportMyData())).not.toContain('150')
  })
})

/**
 * The phone's clock and the server's clock are never quite the same, and a phone's clock can be
 * set wrong by hours. These tests run the same story with the server far ahead of the phone
 * and far behind it. What the driver last chose must always be what counts.
 */
describe.each([
  ['ahead of', new Date('2030-01-01T00:00:00Z')],
  ['behind', new Date('2020-01-01T00:00:00Z')],
])("when the server's clock is %s the phone's", (_label, serverStartsAt) => {
  const start = () => new FakeBackend({ now: () => new Date(NOW), serverStartsAt })

  it('a "no" given after a "yes" counts straight away, before and after syncing', async () => {
    const backend = start()
    const { repo, sync } = await signedInDriver(backend)
    await repo.recordConsent('core', true)
    await repo.recordConsent('ai_basic', true)
    await sync.syncNow() // the server stamps both lines with its own clock, and the phone takes those times
    expect(await repo.getConsents()).toMatchObject({ core: true, ai_basic: true })

    backend.offline = true
    await repo.recordConsent('ai_basic', false)
    expect(await repo.getConsents()).toMatchObject({ core: true, ai_basic: false })

    backend.offline = false
    await sync.syncNow()
    expect(await repo.getConsents()).toMatchObject({ core: true, ai_basic: false })
    await expect(backend.askAi({ message: 'hello', facts: {} })).rejects.toMatchObject({ code: 'not_allowed' })
  })

  it('a "yes" then a "no" given with no signal reach the server in that order', async () => {
    const backend = start()
    const { repo, sync } = await signedInDriver(backend)
    await repo.recordConsent('core', true)
    await sync.syncNow()
    backend.offline = true
    await repo.recordConsent('ai_basic', true)
    await repo.recordConsent('ai_body', true)
    await repo.recordConsent('ai_basic', false) // also switches off ai_body, which depends on it
    backend.offline = false
    await sync.syncNow()

    expect(await repo.getConsents()).toMatchObject({ core: true, ai_basic: false, ai_body: false })
    // A second phone, which only ever sees the server's copy, agrees.
    const second = phoneFor(backend)
    await second.sync.syncNow()
    expect(await second.repo.getConsents()).toMatchObject({ core: true, ai_basic: false, ai_body: false })
    expect(await second.db.consents.count()).toBe(await repo.db.consents.count())
  })

  it('changing your mind several times always ends on the last choice', async () => {
    const backend = start()
    const { repo, sync } = await signedInDriver(backend)
    await repo.recordConsent('core', true)
    for (const [i, granted] of [true, false, true, false, true].entries()) {
      await repo.recordConsent('coach_activity', granted)
      if (i % 2 === 0) await sync.syncNow()
      expect((await repo.getConsents()).coach_activity).toBe(granted)
    }
    await sync.syncNow()
    expect((await repo.getConsents()).coach_activity).toBe(true)
  })

  it('a new message to the coach goes at the bottom of the chat', async () => {
    const backend = start()
    const { repo, sync, db } = await signedInDriver(backend)
    await repo.recordConsent('core', true)
    await repo.sendCoachMessage('First')
    await sync.syncNow()
    backend.plant('driver.one@example.com', 'coachMessages', 'c1', { id: 'c1', sender: 'coach', body: 'Reply from the coach', readAt: null })
    await sync.syncNow()
    await repo.sendCoachMessage('Second')
    const order = async () => (await db.coachMessages.orderBy('createdAt').toArray()).map((m) => m.body)
    expect(await order()).toEqual(['First', 'Reply from the coach', 'Second'])
    await sync.syncNow()
    expect(await order()).toEqual(['First', 'Reply from the coach', 'Second'])
  })

  it('a safety card and an AI reply stay in the order they were shown', async () => {
    const backend = start()
    const { repo, sync, db } = await signedInDriver(backend)
    await repo.recordConsent('core', true)
    await repo.recordConsent('ai_basic', true)
    await sync.syncNow()
    const order = async () => (await db.aiMessages.orderBy('createdAt').toArray()).map((m) => m.body)

    await repo.addAiReply((await backend.askAi({ message: 'One', facts: {} })).messages)
    // A message that trips the safety check stays on the phone, stamped with the phone's clock.
    await repo.addAiMessage({ role: 'user', body: 'Two', flag: null })
    await repo.addAiMessage({ role: 'safety', body: 'Card', flag: 'emergency' })
    expect(await order()).toEqual(['One', 'Test reply from the pretend AI coach.', 'Two', 'Card'])

    await repo.addAiReply((await backend.askAi({ message: 'Three', facts: {} })).messages)
    const expected = ['One', 'Test reply from the pretend AI coach.', 'Two', 'Card', 'Three', 'Test reply from the pretend AI coach.']
    expect(await order()).toEqual(expected)
    await sync.syncNow() // the server's copy has no "Two" or "Card", and must not disturb them
    expect(await order()).toEqual(expected)
  })
})

describe('what comes back from the server', () => {
  it('is only the fields the phone knows, in the one fixed time shape', async () => {
    const backend = new FakeBackend({ now: () => new Date(NOW) })
    const { repo, sync, db } = await signedInDriver(backend)
    await repo.recordConsent('core', true)
    await repo.checkIn('eat', 3)
    await repo.sendCoachMessage('Hello')
    await sync.syncNow()
    const consent = (await db.consents.toArray())[0]!
    expect(Object.keys(consent).sort()).toEqual(['createdAt', 'dirty', 'granted', 'id', 'kind', 'wordingVersion'])
    for (const stamp of [consent.createdAt, (await db.checkins.toArray())[0]!.updatedAt, (await db.coachMessages.toArray())[0]!.createdAt, (await db.ledger.toArray())[0]!.createdAt]) {
      expect(stamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/)
    }
  })

  it('never sends a coach’s message back up as if the driver wrote it', async () => {
    const backend = new FakeBackend({ now: () => new Date(NOW) })
    const { repo, sync, db } = await signedInDriver(backend)
    await repo.recordConsent('core', true)
    await sync.syncNow()
    backend.plant('driver.one@example.com', 'coachMessages', 'c1', { id: 'c1', sender: 'coach', body: 'From the coach', readAt: null })
    await sync.syncNow()
    expect(await db.coachMessages.where('dirty').equals(1).count()).toBe(0)
    expect(backend.pushes.filter((p) => p.table === 'coachMessages')).toEqual([])
  })
})
