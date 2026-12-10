// @vitest-environment node
/**
 * The phone and the database, end to end.
 *
 * The other files in this folder test the database by itself. This one drives the
 * database the way the app does: the app's own storage code (Repo), its own syncing code
 * (SyncEngine) and its own server connection (SupabaseBackend), with the real migrations
 * and the real row locks underneath. It proves that every field the phone saves has a
 * home in the database, that it all comes back unchanged on a second phone, and that the
 * locks hold when the request comes from the app.
 *
 * NORMAL USE: the web address in front of the database is a stand-in (rest-shim.ts).
 *
 * OPTIONAL: against a real local Supabase started with `supabase start`
 * (real sign-up, the real web address, the real database):
 *
 *   TRUCKIE_TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
 *   TRUCKIE_TEST_DATABASE_MODE=supabase
 *   TRUCKIE_TEST_SUPABASE_URL=http://127.0.0.1:54321
 *   TRUCKIE_TEST_SUPABASE_KEY=<the publishable (anon) key that `supabase status` prints>
 */
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { content } from '../../health-content/index.ts'
import { PULL_TABLES } from '../../src/data/backend.ts'
import { DATA_TABLES, TruckieDb } from '../../src/data/db.ts'
import { Repo } from '../../src/data/repo.ts'
import { TABLES } from '../../src/data/server-map.ts'
import { SupabaseBackend } from '../../src/data/supabase-backend.ts'
import { SyncEngine } from '../../src/data/sync.ts'
import { totalPoints } from '../../src/domain/points.ts'
import { TEST_ACCESS_CODE, TestDb, USES_REAL_SUPABASE } from './harness'
import { RestShim } from './rest-shim'

const REAL_URL = process.env.TRUCKIE_TEST_SUPABASE_URL
const REAL_KEY = process.env.TRUCKIE_TEST_SUPABASE_KEY
const REAL = Boolean(REAL_URL && REAL_KEY)
if (REAL && !USES_REAL_SUPABASE) throw new Error('TRUCKIE_TEST_SUPABASE_URL also needs TRUCKIE_TEST_DATABASE_URL and TRUCKIE_TEST_DATABASE_MODE=supabase')

/** Made up for the tests. */
const PASSWORD = 'made-up-password-123'
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/

let db: TestDb

interface Account {
  userId: string
  email: string
}

/** One phone: its own store, and its own signed-in connection to the server. */
interface Phone {
  backend: SupabaseBackend
  store: TruckieDb
  repo: Repo
  sync: SyncEngine
}

function connection(): { backend: SupabaseBackend; shim: RestShim | null } {
  if (REAL) {
    const client = createClient(REAL_URL!, REAL_KEY!, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
    return { backend: new SupabaseBackend(REAL_URL!, REAL_KEY!, { client }), shim: null }
  }
  const shim = new RestShim(db)
  return { backend: new SupabaseBackend('http://stand-in.invalid', 'stand-in', { client: shim.client }), shim }
}

function phoneWith(backend: SupabaseBackend): Phone {
  const store = new TruckieDb(`phone-sync-${randomUUID()}`)
  return { backend, store, repo: new Repo(store), sync: new SyncEngine(store, backend) }
}

/** Signs up a new person. They have no access code and have agreed to nothing yet. */
async function signUp(displayName: string): Promise<{ account: Account; phone: Phone }> {
  const { backend, shim } = connection()
  if (shim) {
    const userId = await db.createUser(displayName)
    const email = `${userId}@example.test`
    shim.signInAs(userId, email)
    return { account: { userId, email }, phone: phoneWith(backend) }
  }
  const email = `${randomUUID()}@example.test`
  const session = await backend.signUp({ email, password: PASSWORD, displayName })
  return { account: { userId: session.userId, email }, phone: phoneWith(backend) }
}

/** The same person signing in on another phone. */
async function anotherPhone(account: Account): Promise<Phone> {
  const { backend, shim } = connection()
  if (shim) shim.signInAs(account.userId, account.email)
  else await backend.signIn(account.email, PASSWORD)
  return phoneWith(backend)
}

/** A driver who can use the app: signed up, access code used, and agreed to the core consent. */
async function newDriver(displayName: string): Promise<{ account: Account; phone: Phone }> {
  const made = await signUp(displayName)
  await db.ensureAccessCode(TEST_ACCESS_CODE)
  expect(await made.phone.backend.redeemAccessCode(TEST_ACCESS_CODE)).toBe(true)
  await made.phone.repo.recordConsent('core', true)
  return made
}

/** Everything in a phone's store, in a fixed order, without the phone-only bookkeeping. */
async function snapshot(phone: Phone): Promise<Record<string, unknown[]>> {
  const { data } = await phone.repo.exportAll()
  return Object.fromEntries(DATA_TABLES.map((table) => [table, [...(data[table] ?? [])].map((row) => JSON.stringify(row, Object.keys(row as object).sort())).sort()]))
}

/** What the database really holds for one person (looked at with full access). */
async function inDatabase(table: string, account: Account): Promise<Record<string, unknown>[]> {
  const owner = Object.values(TABLES).find((t) => t.remote === table)?.owner ?? 'user_id'
  return db.admin.query(`select * from public.${table} where ${owner} = $1`, [account.userId])
}

/** One of everything a driver can record. */
async function useTheApp(repo: Repo): Promise<void> {
  const today = repo.today()
  await repo.recordConsent('ai_basic', true)
  await repo.saveProfile({ displayName: 'Round Trip' })
  await repo.saveSettings({
    roster: { pattern: ['night', 'night', 'night', 'night', 'off', 'off', 'longhaul'] },
    heightCm: 181,
    sex: 'male',
    medicalDueOn: '2027-02-01',
    medicalChecklist: content.medical.checklist.slice(0, 2).map((item) => item.id),
    onboardedAt: '2026-12-01T01:02:03.456000Z',
  })
  await repo.setProgram(content.programs.items[1]!.id)
  await repo.setShiftForDate(today, 'day')
  for (const area of ['eat', 'move', 'sleep', 'mind', 'checkups'] as const) await repo.checkIn(area, 2)
  await repo.setTaskDone(1, content.tasks.items[0]!.id, true)
  await repo.setTaskDone(2, content.tasks.items[1]!.id, false)
  await repo.completeRoutine(content.routines.items[0]!.id)
  await repo.setHabitActive(content.habits.items[0]!.key, true)
  await repo.setHabitDone(content.habits.items[0]!.key, true)
  await repo.addBodyEntry({ measure: 'bp', systolic: 151, diastolic: 97 })
  await repo.addBodyEntry({ measure: 'waist', value: 104.5 })
  await repo.addBodyEntry({ measure: 'weight', value: 98.4 })
  await repo.addBodyEntry({ measure: 'sleep', value: 6.5 })
  await repo.saveAusdrisk({ score: 14, band: 'high', contentVersion: content.ausdrisk.version })
  await repo.saveSnoreCheck({ outcome: 'signs', contentVersion: content.snoreCheck.version })
  // The GP list: two things raised, the visit booked, and the reminder put off.
  await repo.reconcileFollowUps(
    [
      { topic: 'bp', action: 'gp', since: today },
      { topic: 'snore', action: 'gp', since: today },
    ],
    content.followUp,
  )
  await repo.markFollowUps('booked', content.followUp)
  await repo.snoozeFollowUps('booked', '2027-01-15')
  await repo.sendCoachMessage('A made-up message for the coach.')
}

beforeAll(async () => {
  db = await TestDb.create()
})

afterAll(async () => {
  await db?.close()
})

describe('The phone and the database agree on names', () => {
  it('has a place in the database for every table and field the phone uses', async () => {
    expect(Object.keys(TABLES).sort()).toEqual([...PULL_TABLES].sort())
    for (const [table, map] of Object.entries(TABLES)) {
      const rows = await db.admin.query<{ column_name: string }>(`select column_name from information_schema.columns where table_schema = 'public' and table_name = $1`, [map.remote])
      const real = rows.map((r) => r.column_name)
      expect(real.length, `the database has no table called "${map.remote}" (used for ${table})`).toBeGreaterThan(0)
      const wanted = [map.owner, map.changedAt, ...map.key, ...Object.values(map.columns), ...Object.keys(map.extra?.('00000000-0000-0000-0000-000000000000') ?? {})]
      for (const column of wanted) expect(real, `"${map.remote}" has no column called "${column}"`).toContain(column)
    }
  })

  it('never names the diabetes answers, which are not stored anywhere', async () => {
    const columns = await db.admin.query<{ column_name: string }>(`select column_name from information_schema.columns where table_schema = 'public' and table_name = 'ausdrisk_results'`)
    expect(columns.map((c) => c.column_name)).not.toContain('answers')
    expect(Object.keys(TABLES.ausdrisk.columns)).not.toContain('answers')
  })

  it('never names the snore check answers either: only the result has a column', async () => {
    const columns = await db.admin.query<{ column_name: string }>(`select column_name from information_schema.columns where table_schema = 'public' and table_name = 'snore_checks'`)
    expect(columns.map((c) => c.column_name).sort()).toEqual(['content_version', 'created_at', 'deleted', 'id', 'local_date', 'outcome', 'updated_at', 'user_id'])
    expect(Object.keys(TABLES.snoreChecks.columns).sort()).toEqual(['contentVersion', 'deleted', 'id', 'localDate', 'outcome', 'updatedAt'])
  })

  it('keeps no reading and no result on the GP list: only the topic and the dates', async () => {
    const columns = await db.admin.query<{ column_name: string }>(`select column_name from information_schema.columns where table_schema = 'public' and table_name = 'follow_ups'`)
    expect(columns.map((c) => c.column_name).sort()).toEqual(['created_at', 'deleted', 'id', 'raised_on', 'remind_on', 'status', 'status_on', 'topic', 'updated_at', 'user_id'])
  })
})

describe('A new account', () => {
  it('cannot save any health information until it has used an access code and agreed', async () => {
    const { account, phone } = await signUp('Not Yet')
    expect(await phone.backend.hasDriverRole()).toBe(false)
    await phone.repo.checkIn('eat', 3)
    await phone.repo.addBodyEntry({ measure: 'bp', systolic: 150, diastolic: 95 })

    expect(await phone.sync.syncNow()).toMatchObject({ ok: false, error: 'not_allowed' })
    expect(await inDatabase('checkins', account)).toEqual([])
    expect(await inDatabase('body_entries', account)).toEqual([])

    // A wrong code changes nothing. The right one makes them a driver, but they still have not agreed.
    await db.ensureAccessCode(TEST_ACCESS_CODE)
    expect(await phone.backend.redeemAccessCode('not-the-code-at-all')).toBe(false)
    expect(await phone.backend.hasDriverRole()).toBe(false)
    expect(await phone.backend.redeemAccessCode(TEST_ACCESS_CODE)).toBe(true)
    expect(await phone.backend.hasDriverRole()).toBe(true)
    expect(await phone.sync.syncNow()).toMatchObject({ ok: false, error: 'not_allowed' })
    expect(await inDatabase('checkins', account)).toEqual([])

    // Nothing was lost on the phone. Once they agree, it all goes up.
    await phone.repo.recordConsent('core', true)
    expect(await phone.sync.syncNow()).toMatchObject({ ok: true })
    expect(await inDatabase('checkins', account)).toHaveLength(1)
    expect(await inDatabase('body_entries', account)).toHaveLength(1)
    expect(await phone.repo.countUnsynced()).toBe(0)
  })

  it('gets its name from sign-up into the profile', async () => {
    const { phone } = await signUp('Named At Sign-up')
    expect(await phone.sync.syncNow()).toMatchObject({ ok: true })
    expect(await phone.repo.getProfile()).toMatchObject({ displayName: 'Named At Sign-up', dirty: 0 })
  })
})

describe('Everything a driver records', () => {
  it('reaches the database, and comes back unchanged on a second phone', async () => {
    const { account, phone } = await newDriver('First Phone')
    await useTheApp(phone.repo)
    const pointsOnPhone = totalPoints(await phone.store.ledger.toArray())
    expect(pointsOnPhone).toBeGreaterThan(0)
    // An AI coach exchange, saved the only way it can be: by our own server code.
    await db.asService(async (s) => {
      await s.run(`insert into public.ai_messages (user_id, role, body) values ($1, 'user', 'A question')`, [account.userId])
      await s.run(`insert into public.ai_messages (user_id, role, body, flag) values ($1, 'safety', '', 'medicine')`, [account.userId])
    })

    expect(await phone.sync.syncNow()).toMatchObject({ ok: true })
    expect(await phone.repo.countUnsynced()).toBe(0)

    // The database worked the points out for itself, and got the same answer as the phone.
    const ledger = await phone.store.ledger.toArray()
    expect(ledger.every((line) => line.confirmed === 1)).toBe(true)
    expect(totalPoints(ledger)).toBe(pointsOnPhone)
    const inLedger = await inDatabase('points_ledger', account)
    expect(inLedger.reduce((sum, line) => sum + Number(line.points), 0)).toBe(pointsOnPhone)

    // A second phone, starting empty, ends up with exactly the same as the first.
    const second = await anotherPhone(account)
    expect(await second.sync.syncNow()).toMatchObject({ ok: true })
    const first = await snapshot(phone)
    const copy = await snapshot(second)
    for (const table of DATA_TABLES) expect(copy[table], `the "${table}" table`).toEqual(first[table])
    for (const table of DATA_TABLES) expect(first[table]!.length, `nothing was recorded in "${table}"`).toBeGreaterThan(0)
    expect(await second.repo.getConsents()).toMatchObject({ core: true, ai_basic: true, ai_body: false })
    expect(await second.repo.countUnsynced()).toBe(0)

    // Syncing again changes nothing and doubles nothing.
    expect(await phone.sync.syncNow()).toMatchObject({ ok: true, pushed: 0 })
    expect(await snapshot(phone)).toEqual(first)
    expect(await inDatabase('checkins', account)).toHaveLength(5)
  }, 120_000)

  it('keeps times exactly as the phone saved them, in the one fixed shape', async () => {
    const { phone, account } = await newDriver('Times')
    const { entry } = await phone.repo.addBodyEntry({ measure: 'sleep', value: 7 })
    await phone.repo.saveSettings({ onboardedAt: '2026-12-01T01:02:03.456000Z' })
    await phone.sync.syncNow()

    const back = (await phone.store.bodyEntries.get(entry.id))!
    expect(back.takenAt).toBe(entry.takenAt)
    expect(back.updatedAt).toMatch(STAMP)
    expect((await phone.repo.getSettings()).onboardedAt).toBe('2026-12-01T01:02:03.456000Z')
    for (const consent of await phone.store.consents.toArray()) expect(consent.createdAt).toMatch(STAMP)
    // The database keeps both the time it recorded the consent and the time the phone gave.
    const [consent] = await inDatabase('consents', account)
    expect(consent!.client_created_at).not.toBeNull()
  })

  it('wipes the numbers in the database when a reading is deleted on the phone', async () => {
    const { phone, account } = await newDriver('Deleter')
    const { entry } = await phone.repo.addBodyEntry({ measure: 'bp', systolic: 151, diastolic: 97 })
    const { row } = await phone.repo.saveAusdrisk({ score: 14, band: 'high', contentVersion: 'test' })
    await phone.sync.syncNow()
    expect((await inDatabase('body_entries', account))[0]).toMatchObject({ systolic: 151, diastolic: 97, deleted: false })

    await phone.repo.deleteBodyEntry(entry.id)
    await phone.repo.deleteAusdrisk(row.id)
    expect(await phone.sync.syncNow()).toMatchObject({ ok: true })
    expect((await inDatabase('body_entries', account))[0]).toMatchObject({ systolic: null, diastolic: null, value: null, deleted: true })
    expect((await inDatabase('ausdrisk_results', account))[0]).toMatchObject({ score: 0, deleted: true })
  })

  it('wipes a snore check result in the database when it is deleted on the phone', async () => {
    const { phone, account } = await newDriver('Snore Deleter')
    const { row } = await phone.repo.saveSnoreCheck({ outcome: 'drowsy', contentVersion: 'test' })
    await phone.sync.syncNow()
    expect((await inDatabase('snore_checks', account))[0]).toMatchObject({ outcome: 'drowsy', deleted: false })
    await phone.repo.deleteSnoreCheck(row.id)
    expect(await phone.sync.syncNow()).toMatchObject({ ok: true })
    expect((await inDatabase('snore_checks', account))[0]).toMatchObject({ outcome: 'none', deleted: true })
  })

  it('keeps the GP list in step on two phones, and tidies up if both added the same thing', async () => {
    const { phone, account } = await newDriver('Two Phones')
    const second = await anotherPhone(account)
    await second.sync.syncNow()
    const today = phone.repo.today()
    const flags = [{ topic: 'bp', action: 'gp', since: today }] as const
    // Both phones notice the red light before either has synced.
    await phone.repo.reconcileFollowUps(flags, content.followUp)
    await second.repo.reconcileFollowUps(flags, content.followUp)
    await phone.sync.syncNow()
    await second.sync.syncNow()
    await phone.sync.syncNow()
    expect((await inDatabase('follow_ups', account)).filter((r) => !r.deleted)).toHaveLength(2)
    // Either phone tidies up, and they agree on which line stays.
    await phone.repo.reconcileFollowUps(flags, content.followUp)
    await second.repo.reconcileFollowUps(flags, content.followUp)
    await phone.sync.syncNow()
    await second.sync.syncNow()
    await phone.sync.syncNow()
    const left = (await inDatabase('follow_ups', account)).filter((r) => !r.deleted)
    expect(left).toHaveLength(1)
    expect(left[0]).toMatchObject({ topic: 'bp', status: 'open' })
    // "I've been" on one phone reaches the other.
    await second.repo.markFollowUps('seen', content.followUp)
    await second.sync.syncNow()
    await phone.sync.syncNow()
    expect((await phone.store.followUps.toArray()).filter((r) => !r.deleted)).toMatchObject([{ topic: 'bp', status: 'seen', statusOn: today }])
  }, 60_000)

  it('still earns points only once when the same day is sent twice', async () => {
    const { phone, account } = await newDriver('Twice')
    await phone.repo.checkIn('eat', 3)
    await phone.sync.syncNow()
    await phone.store.checkins.toCollection().modify({ dirty: 1 }) // as if the "saved" tick had been lost
    await phone.repo.checkIn('eat', 1) // and the answer changed
    expect(await phone.sync.syncNow()).toMatchObject({ ok: true })
    expect(await inDatabase('checkins', account)).toMatchObject([{ area: 'eat', value: 1 }])
    expect(await inDatabase('points_ledger', account)).toHaveLength(1)
  })
})

describe('Consent, from the app', () => {
  it('stops health information being saved as soon as the driver withdraws, and nothing else is lost', async () => {
    const { phone, account } = await newDriver('Changed Mind')
    await phone.repo.checkIn('eat', 3)
    expect(await phone.sync.syncNow()).toMatchObject({ ok: true })

    await phone.repo.recordConsent('core', false)
    await phone.repo.checkIn('move', 2)
    expect(await phone.sync.syncNow()).toMatchObject({ ok: false, error: 'not_allowed' })
    expect(await inDatabase('checkins', account)).toHaveLength(1)
    // The "no" itself did reach the database: it is recorded first, before anything else is tried.
    expect((await inDatabase('consents', account)).filter((c) => c.kind === 'core')).toHaveLength(2)

    // They can still read, download and delete what is there.
    const fresh = await anotherPhone(account)
    await fresh.sync.syncNow()
    expect(await fresh.store.checkins.count()).toBe(1)
    expect(await fresh.repo.getConsents()).toMatchObject({ core: false })
  })

  it('records a yes and a no given with no signal in the order they were given', async () => {
    const { phone, account } = await newDriver('Offline Choices')
    await phone.repo.recordConsent('coach_activity', true)
    await phone.repo.recordConsent('coach_body', true)
    await phone.repo.recordConsent('coach_activity', false)
    expect(await phone.sync.syncNow()).toMatchObject({ ok: true })
    expect(await phone.repo.getConsents()).toMatchObject({ core: true, coach_activity: false, coach_body: true })

    const second = await anotherPhone(account)
    await second.sync.syncNow()
    expect(await second.repo.getConsents()).toMatchObject({ core: true, coach_activity: false, coach_body: true })
    // What the database itself would answer, which is what the row locks use.
    const newest = await db.admin.query<{ kind: string; granted: boolean }>(
      `select distinct on (kind) kind, granted from public.consents where user_id = $1 order by kind, created_at desc, id desc`,
      [account.userId],
    )
    expect(Object.fromEntries(newest.map((c) => [c.kind, c.granted]))).toEqual({ core: true, coach_activity: false, coach_body: true })
  })
})

describe('Other people', () => {
  it("never receive a driver's rows, whatever they ask for", async () => {
    const a = await newDriver('Driver A')
    await useTheApp(a.phone.repo)
    await a.phone.sync.syncNow()

    const b = await newDriver('Driver B')
    expect(await b.phone.sync.syncNow()).toMatchObject({ ok: true })
    const got = await snapshot(b.phone)
    for (const table of ['shiftDays', 'checkins', 'taskDone', 'routineDone', 'habits', 'habitLogs', 'bodyEntries', 'ausdrisk', 'snoreChecks', 'followUps', 'coachMessages', 'aiMessages', 'ledger']) {
      expect(got[table], `driver B received rows from "${table}"`).toEqual([])
    }
    const download = JSON.stringify(await b.phone.backend.exportMyData())
    expect(download).not.toContain('A made-up message for the coach.')
    expect(download).not.toContain(a.account.userId)
    expect(download).not.toContain('Round Trip')
  }, 120_000)

  it('cannot be written to by sending rows under someone else’s name', async () => {
    const a = await newDriver('Owner')
    const b = await newDriver('Intruder')
    // Driver B's phone is signed in as B. Every row it sends is stamped with B's id by the app,
    // and the database refuses a row that claims to belong to anyone else (proved in privacy.test.ts).
    await b.phone.repo.checkIn('eat', 1)
    await b.phone.sync.syncNow()
    expect(await inDatabase('checkins', a.account)).toEqual([])
    expect(await inDatabase('checkins', b.account)).toHaveLength(1)
  })
})

describe('Chat', () => {
  it('brings down a reply from the coach, below the message it answers', async () => {
    const { phone, account } = await newDriver('Chatty')
    await phone.repo.sendCoachMessage('First from the driver')
    await phone.sync.syncNow()
    // A coach's reply, added by our own server code (coaches get their own access in Phase 2).
    await db.asService((s) =>
      s.run(`insert into public.coach_messages (id, driver_id, sender, sender_id, body) values (gen_random_uuid(), $1, 'coach', null, 'Reply from the coach')`, [account.userId]),
    )
    await phone.sync.syncNow()
    await phone.repo.sendCoachMessage('Second from the driver')
    const order = async () => (await phone.store.coachMessages.orderBy('createdAt').toArray()).map((m) => m.body)
    expect(await order()).toEqual(['First from the driver', 'Reply from the coach', 'Second from the driver'])
    expect(await phone.sync.syncNow()).toMatchObject({ ok: true })
    expect(await order()).toEqual(['First from the driver', 'Reply from the coach', 'Second from the driver'])
    // The phone never sends the coach's message back up as its own.
    expect((await inDatabase('coach_messages', account)).filter((m) => m.sender === 'coach')).toHaveLength(1)
  })

  it('shows AI coach messages saved by the server, and lets the driver delete them', async () => {
    const { phone, account } = await newDriver('Asks The AI')
    await db.asService(async (s) => {
      await s.run(`insert into public.ai_messages (user_id, role, body) values ($1, 'user', 'A question')`, [account.userId])
      await s.run(`insert into public.ai_messages (user_id, role, body) values ($1, 'assistant', 'An answer')`, [account.userId])
    })
    await phone.sync.syncNow()
    expect((await phone.store.aiMessages.orderBy('createdAt').toArray()).map((m) => [m.role, m.body, m.flag])).toEqual([
      ['user', 'A question', null],
      ['assistant', 'An answer', null],
    ])

    await phone.backend.clearAiChat()
    expect(await inDatabase('ai_messages', account)).toEqual([])
  })
})

describe('Download and delete, from the app', () => {
  it('downloads everything the server holds, then deletes the account and every row with it', async () => {
    const { phone, account } = await newDriver('Leaving')
    await useTheApp(phone.repo)
    expect(await phone.sync.syncNow()).toMatchObject({ ok: true })

    const download = JSON.stringify(await phone.backend.exportMyData())
    for (const expected of ['Round Trip', 'A made-up message for the coach.', '104.5', '151', content.programs.items[1]!.id]) {
      expect(download, `the download is missing ${expected}`).toContain(expected)
    }

    await phone.backend.deleteAccount()
    for (const map of Object.values(TABLES)) {
      expect(await inDatabase(map.remote, account), `rows were left in "${map.remote}"`).toEqual([])
    }
    expect(await db.admin.query(`select 1 from auth.users where id = $1`, [account.userId])).toEqual([])
    expect(await db.admin.query(`select 1 from public.user_roles where user_id = $1`, [account.userId])).toEqual([])
    // The phone is signed out too, so nothing more can be sent under that account.
    expect(await phone.backend.getSession()).toBeNull()
  }, 120_000)
})
