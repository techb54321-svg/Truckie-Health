// @vitest-environment node
/**
 * POINTS TESTS (database side)
 *
 * The points rules run twice: on the phone (src/domain/points.ts) so points show at
 * once, and in the database, which has the final say. These tests prove that:
 *   - the database follows every rule and cap
 *   - points are for taking part only: the numbers a driver records never matter
 *   - points are only given for days close to today, and stay once earned
 *   - the phone and the database always reach exactly the same answer
 */
import { isDeepStrictEqual } from 'node:util'
import { SNORE_OUTCOMES, type SnoreOutcome } from '../../src/data/types'
import { addDays, type LocalDate } from '../../src/domain/dates'
import {
  AREA_IDS,
  BODY_MEASURES,
  awardsForAction,
  pointsRules,
  streakAwards,
  type Award,
  type BodyMeasure,
  type PointsAction,
} from '../../src/domain/points'
import { readRules, readRulesMigrations } from '../../scripts/gen-points-sql'
import { TestDb, type Session } from './harness'

type Area = (typeof AREA_IDS)[number]

/** Something a driver does, with the values the phone would save. The values must never affect points. */
type Step =
  | { type: 'checkin'; localDate: LocalDate; area: Area; value: number }
  | { type: 'task'; localDate: LocalDate; slot: number; done: boolean }
  | { type: 'routine'; localDate: LocalDate }
  | { type: 'habit'; localDate: LocalDate; habitKey: string }
  | { type: 'body'; localDate: LocalDate; measure: BodyMeasure; systolic?: number; diastolic?: number; value?: number }
  | { type: 'ausdrisk'; localDate: LocalDate; score: number }
  | { type: 'snoreCheck'; localDate: LocalDate; outcome: SnoreOutcome }

type LedgerLine = { key: string; kind: string; points: number; localDate: string }

let db: TestDb

beforeAll(async () => {
  db = await TestDb.create()
})

afterAll(async () => {
  await db?.close()
})

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Saves one step the way the app does (as the signed-in driver, through the row locks). */
async function save(s: Session, userId: string, step: Step): Promise<void> {
  switch (step.type) {
    case 'checkin':
      await s.run(
        `insert into public.checkins (user_id, local_date, area, value) values ($1, $2, $3, $4)
         on conflict (user_id, local_date, area) do update set value = excluded.value`,
        [userId, step.localDate, step.area, step.value],
      )
      return
    case 'task':
      await s.run(
        `insert into public.task_done (user_id, local_date, slot, task_id, done) values ($1, $2, $3, 'demo.task', $4)
         on conflict (user_id, local_date, slot) do update set done = excluded.done`,
        [userId, step.localDate, step.slot, step.done],
      )
      return
    case 'routine':
      await s.run(`insert into public.routine_done (id, user_id, local_date, routine_id) values (gen_random_uuid(), $1, $2, 'demo.routine')`, [
        userId,
        step.localDate,
      ])
      return
    case 'habit':
      await s.run(
        `insert into public.habit_logs (user_id, local_date, habit_key, done) values ($1, $2, $3, true)
         on conflict (user_id, local_date, habit_key) do update set done = excluded.done`,
        [userId, step.localDate, step.habitKey],
      )
      return
    case 'body':
      await s.run(
        `insert into public.body_entries (id, user_id, measure, local_date, taken_at, systolic, diastolic, value)
         values (gen_random_uuid(), $1, $2, $3, now(), $4, $5, $6)`,
        [userId, step.measure, step.localDate, step.systolic ?? null, step.diastolic ?? null, step.value ?? null],
      )
      return
    case 'ausdrisk':
      await s.run(
        `insert into public.ausdrisk_results (id, user_id, local_date, score, band, content_version)
         values (gen_random_uuid(), $1, $2, $3, $4, 'v1')`,
        [userId, step.localDate, step.score, step.score >= 12 ? 'high' : step.score >= 6 ? 'intermediate' : 'low'],
      )
      return
    case 'snoreCheck':
      await s.run(
        `insert into public.snore_checks (id, user_id, local_date, outcome, content_version)
         values (gen_random_uuid(), $1, $2, $3, 'v1')`,
        [userId, step.localDate, step.outcome],
      )
      return
  }
}

/** Saves steps one request at a time, like a phone that is online. */
async function saveAll(userId: string, steps: Step[]): Promise<void> {
  for (const step of steps) await db.asUser(userId, (s) => save(s, userId, step))
}

async function ledgerOf(userId: string): Promise<LedgerLine[]> {
  return db.admin.query<LedgerLine>(
    `select award_key as key, kind, points, to_char(local_date, 'YYYY-MM-DD') as "localDate"
     from public.points_ledger where user_id = $1 order by award_key collate "C"`,
    [userId],
  )
}

async function pointsOf(userId: string): Promise<number> {
  return Number(await db.admin.value(`select coalesce(sum(points), 0) from public.points_ledger where user_id = $1`, [userId]))
}

/** What the phone works out for the same steps, in the same order. */
function phoneLedger(steps: Step[], today: LocalDate): LedgerLine[] {
  const ledger: Award[] = []
  for (const step of steps) {
    // The phone's points rules are only ever given the action, never the values.
    const action: PointsAction =
      step.type === 'checkin'
        ? { type: 'checkin', localDate: step.localDate, area: step.area }
        : step.type === 'task'
          ? { type: 'task', localDate: step.localDate, slot: step.slot }
          : step.type === 'routine'
            ? { type: 'routine', localDate: step.localDate }
            : step.type === 'habit'
              ? { type: 'habit', localDate: step.localDate, habitKey: step.habitKey }
              : step.type === 'body'
                ? { type: 'body', localDate: step.localDate, measure: step.measure }
                : step.type === 'ausdrisk'
                  ? { type: 'ausdrisk', localDate: step.localDate }
                  : { type: 'snoreCheck', localDate: step.localDate }
    if (step.type === 'task' && !step.done) continue
    ledger.push(...awardsForAction(action, ledger, today))
  }
  return ledger
    .map((a) => ({ key: a.key, kind: a.kind as string, points: a.points, localDate: a.localDate }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
}

/**
 * Runs a test body with "today" as the database sees it. In the rare case that midnight
 * (UTC) passes while the test is running, the body is simply run again.
 */
async function withToday(body: (today: LocalDate) => Promise<void>): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const today = await db.utcToday()
    let failure: unknown = null
    try {
      await body(today)
    } catch (err) {
      failure = err
    }
    if ((await db.utcToday()) !== today) continue
    if (failure) throw failure
    return
  }
  throw new Error('The date kept changing during the test')
}

/** A repeatable source of "random" numbers, so a failing case can be run again exactly. */
function randomSource(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const a = out[i] as T
    out[i] = out[j] as T
    out[j] = a
  }
  return out
}

const HABIT_KEYS = ['water-first', 'walk-10', 'fruit', 'stretch', 'lights-out', 'no-fizzy', 'call-home'] as const

function bodyStep(localDate: LocalDate, measure: BodyMeasure, random: () => number): Step {
  if (measure === 'bp') return { type: 'body', localDate, measure, systolic: 95 + Math.floor(random() * 100), diastolic: 55 + Math.floor(random() * 60) }
  if (measure === 'waist') return { type: 'body', localDate, measure, value: 70 + Math.floor(random() * 70) }
  if (measure === 'weight') return { type: 'body', localDate, measure, value: 60 + Math.floor(random() * 100) }
  return { type: 'body', localDate, measure, value: 3 + Math.floor(random() * 7) }
}

/**
 * A made-up fortnight (and a bit) for one driver: some days missed, some days busy,
 * including days too old or too far ahead to earn anything. Days are in date order,
 * as they are in real use; within a day the order is mixed up.
 */
function madeUpWeeks(seed: number, today: LocalDate): Step[] {
  const random = randomSource(seed)
  const showsUp = 0.5 + random() * 0.5
  const steps: Step[] = []
  for (let offset = -17; offset <= 2; offset++) {
    const localDate = addDays(today, offset)
    if (random() > showsUp) continue
    const day: Step[] = []
    const areaCount = random() < 0.3 ? 5 : Math.floor(random() * 5)
    for (const area of shuffled(AREA_IDS, random).slice(0, areaCount)) {
      day.push({ type: 'checkin', localDate, area, value: 1 + Math.floor(random() * 3) })
      if (random() < 0.15) day.push({ type: 'checkin', localDate, area, value: 1 + Math.floor(random() * 3) })
    }
    for (const slot of [1, 2, 3]) {
      if (random() < 0.6) day.push({ type: 'task', localDate, slot, done: true })
      if (random() < 0.1) day.push({ type: 'task', localDate, slot, done: true })
    }
    const routines = Math.floor(random() * 4)
    for (let i = 0; i < routines; i++) day.push({ type: 'routine', localDate })
    for (const habitKey of HABIT_KEYS) if (random() < 0.6) day.push({ type: 'habit', localDate, habitKey })
    for (const measure of BODY_MEASURES) if (random() < 0.25) day.push(bodyStep(localDate, measure, random))
    if (random() < 0.12) day.push({ type: 'ausdrisk', localDate, score: Math.floor(random() * 30) })
    if (random() < 0.12) day.push({ type: 'snoreCheck', localDate, outcome: SNORE_OUTCOMES[Math.floor(random() * SNORE_OUTCOMES.length)]! })
    steps.push(...shuffled(day, random))
  }
  return steps
}

// ---------------------------------------------------------------------------
// The rules, one by one
// ---------------------------------------------------------------------------

describe('points in the database: the rules', () => {
  it('gives 5 points for a check-in, once per area per day, whatever the answer was', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      await saveAll(driver, [
        { type: 'checkin', localDate: today, area: 'eat', value: 1 },
        { type: 'checkin', localDate: today, area: 'eat', value: 3 },
        { type: 'checkin', localDate: today, area: 'eat', value: 2 },
      ])
      expect(await ledgerOf(driver)).toEqual([{ key: `checkin:${today}:eat`, kind: 'checkin', points: 5, localDate: today }])
    }))

  it('gives a 10 point bonus when all five areas are checked in on one day', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      const four = AREA_IDS.slice(0, 4).map((area) => ({ type: 'checkin', localDate: today, area, value: 2 }) as const)
      await saveAll(driver, four)
      expect(await pointsOf(driver)).toBe(20)
      await saveAll(driver, [{ type: 'checkin', localDate: today, area: 'checkups', value: 2 }])
      expect(await pointsOf(driver)).toBe(5 * 5 + 10)
      expect((await ledgerOf(driver)).filter((l) => l.kind === 'checkin_all')).toEqual([
        { key: `checkin_all:${today}`, kind: 'checkin_all', points: 10, localDate: today },
      ])
    }))

  it('gives 10 points for each of the three daily tasks, and keeps them if a task is un-ticked', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      await saveAll(driver, [
        { type: 'task', localDate: today, slot: 1, done: true },
        { type: 'task', localDate: today, slot: 2, done: true },
        { type: 'task', localDate: today, slot: 3, done: true },
        { type: 'task', localDate: today, slot: 1, done: false },
        { type: 'task', localDate: today, slot: 1, done: true },
      ])
      expect(await pointsOf(driver)).toBe(30)
      await expect(saveAll(driver, [{ type: 'task', localDate: today, slot: 4, done: true }])).rejects.toThrow(/check constraint/i)
    }))

  it('gives nothing for a task that is saved as not done, until it is ticked', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      await saveAll(driver, [{ type: 'task', localDate: today, slot: 2, done: false }])
      expect(await pointsOf(driver)).toBe(0)
      await saveAll(driver, [{ type: 'task', localDate: today, slot: 2, done: true }])
      expect(await pointsOf(driver)).toBe(10)
    }))

  it('caps routines at two a day; a third is saved but earns nothing', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      await saveAll(driver, Array.from({ length: 4 }, () => ({ type: 'routine', localDate: today }) as const))
      expect((await ledgerOf(driver)).map((l) => l.key)).toEqual([`routine:${today}:1`, `routine:${today}:2`])
      expect(Number(await db.admin.value(`select count(*) from public.routine_done where user_id = $1`, [driver]))).toBe(4)
    }))

  it('does not count a routine twice when the phone saves the same row again', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      const id = await db.admin.value<string>(`select gen_random_uuid()`)
      const upsert = `insert into public.routine_done (id, user_id, local_date, routine_id) values ($1, $2, $3, 'demo.routine')
                      on conflict (id) do update set routine_id = excluded.routine_id, deleted = excluded.deleted`
      await db.asUser(driver, (s) => s.run(upsert, [id, driver, today]))
      await db.asUser(driver, (s) => s.run(upsert, [id, driver, today]))
      await db.asUser(driver, (s) => s.run(`update public.routine_done set deleted = true where id = $1`, [id]))
      await db.asUser(driver, (s) => s.run(`update public.routine_done set deleted = false where id = $1`, [id]))
      expect((await ledgerOf(driver)).map((l) => l.key)).toEqual([`routine:${today}:1`])
    }))

  it('caps habits at five a day', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      await saveAll(driver, HABIT_KEYS.map((habitKey) => ({ type: 'habit', localDate: today, habitKey }) as const))
      const ledger = await ledgerOf(driver)
      expect(ledger).toHaveLength(5)
      expect(ledger.map((l) => l.key).sort()).toEqual(HABIT_KEYS.slice(0, 5).map((k) => `habit:${today}:${k}`).sort())
      expect(await pointsOf(driver)).toBe(25)
    }))

  it('gives body check points once per measure per week, and the risk questions once per year', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      const lastWeek = addDays(today, -7)
      await saveAll(driver, [
        { type: 'body', localDate: lastWeek, measure: 'bp', systolic: 130, diastolic: 85 },
        { type: 'body', localDate: today, measure: 'bp', systolic: 128, diastolic: 82 },
        { type: 'body', localDate: today, measure: 'bp', systolic: 126, diastolic: 80 },
        { type: 'body', localDate: today, measure: 'waist', value: 102 },
        { type: 'body', localDate: today, measure: 'weight', value: 98 },
        { type: 'body', localDate: today, measure: 'sleep', value: 6 },
        { type: 'ausdrisk', localDate: today, score: 9 },
        { type: 'ausdrisk', localDate: today, score: 14 },
      ])
      const ledger = await ledgerOf(driver)
      expect(ledger.filter((l) => l.kind === 'body')).toHaveLength(5)
      expect(ledger.filter((l) => l.kind === 'ausdrisk')).toEqual([{ key: `ausdrisk:${today.slice(0, 4)}`, kind: 'ausdrisk', points: 20, localDate: today }])
      expect(await pointsOf(driver)).toBe(5 * 10 + 20)
      const weeks = await db.admin.query<{ week: string }>(`select to_char($1::date, 'IYYY-"W"IW') as week`, [today])
      expect(ledger.map((l) => l.key)).toContain(`body:${weeks[0]!.week}:bp`)
    }))

  it('gives the snore check its points once per year, whatever it found', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      await saveAll(driver, [
        { type: 'snoreCheck', localDate: today, outcome: 'drowsy' },
        { type: 'snoreCheck', localDate: today, outcome: 'none' },
        { type: 'snoreCheck', localDate: addDays(today, -1), outcome: 'signs' },
      ])
      const year = today.slice(0, 4)
      const ledger = (await ledgerOf(driver)).filter((l) => l.kind === 'snore_check')
      // New Year's Day is the one day when "yesterday" is a different year, so it can earn a second time.
      const expected = addDays(today, -1).slice(0, 4) === year ? 1 : 2
      expect(ledger).toHaveLength(expected)
      expect(ledger).toContainEqual({ key: `snore_check:${year}`, kind: 'snore_check', points: pointsRules.awards.snoreCheck, localDate: today })
      expect(pointsRules.awards.snoreCheck).toBe(20)
      // Deleting the result later keeps the points, like every other award.
      await db.asUser(driver, (s) => s.run(`update public.snore_checks set deleted = true, outcome = 'none' where user_id = $1`, [driver]))
      expect((await ledgerOf(driver)).filter((l) => l.kind === 'snore_check')).toHaveLength(expected)
    }))

  it('gives no points for anything on the GP list: seeing a GP is not a game', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      await db.asUser(driver, async (s) => {
        const id = await s.value<string>(`select gen_random_uuid()`)
        await s.run(`insert into public.follow_ups (id, user_id, topic, raised_on, status, status_on) values ($1, $2, 'bp', $3, 'open', $3)`, [id, driver, today])
        for (const status of ['booked', 'seen', 'dropped']) await s.run(`update public.follow_ups set status = $2 where id = $1`, [id, status])
      })
      expect(await ledgerOf(driver)).toEqual([])
      const triggers = await db.admin.query<{ name: string }>(
        `select t.tgname as name from pg_trigger t where t.tgrelid = 'public.follow_ups'::regclass and not t.tgisinternal`,
      )
      expect(triggers.map((t) => t.name)).toEqual(['follow_ups_touch'])
    }))

  it('keeps the points when a body check entry is deleted', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      await saveAll(driver, [{ type: 'body', localDate: today, measure: 'weight', value: 98 }])
      await db.asUser(driver, (s) => s.run(`update public.body_entries set deleted = true, value = null where user_id = $1`, [driver]))
      await db.asUser(driver, (s) => s.run(`delete from public.body_entries where user_id = $1`, [driver]))
      expect(await pointsOf(driver)).toBe(10)
    }))

  it('gives nothing for rows that arrive already deleted or not done', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      await db.asUser(driver, async (s) => {
        await s.run(`insert into public.routine_done (id, user_id, local_date, routine_id, deleted) values (gen_random_uuid(), $1, $2, 'demo.routine', true)`, [driver, today])
        await s.run(
          `insert into public.body_entries (id, user_id, measure, local_date, taken_at, deleted) values (gen_random_uuid(), $1, 'weight', $2, now(), true)`,
          [driver, today],
        )
        await s.run(
          `insert into public.ausdrisk_results (id, user_id, local_date, score, band, content_version, deleted)
           values (gen_random_uuid(), $1, $2, 0, 'low', 'v1', true)`,
          [driver, today],
        )
        await s.run(
          `insert into public.snore_checks (id, user_id, local_date, outcome, content_version, deleted)
           values (gen_random_uuid(), $1, $2, 'none', 'v1', true)`,
          [driver, today],
        )
        await s.run(`insert into public.habit_logs (user_id, local_date, habit_key, done) values ($1, $2, 'fruit', false)`, [driver, today])
        await s.run(`insert into public.task_done (user_id, local_date, slot, task_id, done) values ($1, $2, 1, 'demo.task', false)`, [driver, today])
      })
      expect(await ledgerOf(driver)).toEqual([])
      // Ticking the habit later does earn its points.
      await db.asUser(driver, (s) => s.run(`update public.habit_logs set done = true where user_id = $1`, [driver]))
      expect((await ledgerOf(driver)).map((l) => l.key)).toEqual([`habit:${today}:fruit`])
    }))

  it('gives points for rows our own server saves too (for made-up demo drivers)', async () =>
    withToday(async (today) => {
      const driver = await db.createUser()
      await db.asService((s) => s.run(`insert into public.checkins (user_id, local_date, area, value) values ($1, $2, 'move', 3)`, [driver, today]))
      expect(await pointsOf(driver)).toBe(5)
    }))
})

describe('points in the database: only for days close to today', () => {
  it('gives nothing for days more than 14 days old or more than 1 day ahead, but still saves the rows', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      const steps: Step[] = [-30, -15, 2, 9].flatMap((offset) => [
        { type: 'checkin', localDate: addDays(today, offset), area: 'eat', value: 2 } as const,
        { type: 'task', localDate: addDays(today, offset), slot: 1, done: true } as const,
        { type: 'routine', localDate: addDays(today, offset) } as const,
        { type: 'habit', localDate: addDays(today, offset), habitKey: 'fruit' } as const,
        { type: 'body', localDate: addDays(today, offset), measure: 'weight', value: 90 } as const,
        { type: 'ausdrisk', localDate: addDays(today, offset), score: 4 } as const,
        { type: 'snoreCheck', localDate: addDays(today, offset), outcome: 'signs' } as const,
      ])
      await saveAll(driver, steps)
      expect(await ledgerOf(driver)).toEqual([])
      expect(Number(await db.admin.value(`select count(*) from public.checkins where user_id = $1`, [driver]))).toBe(4)
      expect(Number(await db.admin.value(`select count(*) from public.body_entries where user_id = $1`, [driver]))).toBe(4)
    }))

  it('gives points right up to the edges: 14 days old and 1 day ahead', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      await saveAll(driver, [
        { type: 'checkin', localDate: addDays(today, -14), area: 'eat', value: 2 },
        { type: 'checkin', localDate: addDays(today, 1), area: 'eat', value: 2 },
      ])
      expect((await ledgerOf(driver)).map((l) => l.key)).toEqual([`checkin:${addDays(today, -14)}:eat`, `checkin:${addDays(today, 1)}:eat`])
      expect(pointsRules.window).toEqual({ maxDaysOld: 14, maxDaysAhead: 1 })
    }))
})

describe('points in the database: streaks', () => {
  it('gives the 3-day and 7-day bonuses once, dated the day each was reached', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      const start = addDays(today, -7)
      const days = Array.from({ length: 8 }, (_, i) => addDays(start, i))
      await saveAll(driver, days.flatMap((localDate) => [
        { type: 'checkin', localDate, area: 'mind', value: 2 } as const,
        { type: 'checkin', localDate, area: 'eat', value: 2 } as const,
      ]))
      expect((await ledgerOf(driver)).filter((l) => l.kind === 'streak')).toEqual([
        { key: `streak:${start}:3`, kind: 'streak', points: 10, localDate: addDays(start, 2) },
        { key: `streak:${start}:7`, kind: 'streak', points: 25, localDate: addDays(start, 6) },
      ])
    }))

  it('forgives one missed day, but not two in a row', async () =>
    withToday(async (today) => {
      const forgiven = await db.createDriver()
      const d = (n: number) => addDays(today, n)
      await saveAll(forgiven, [-8, -7, -5, -4].map((n) => ({ type: 'checkin', localDate: d(n), area: 'sleep', value: 2 }) as const))
      expect((await ledgerOf(forgiven)).filter((l) => l.kind === 'streak')).toEqual([
        { key: `streak:${d(-8)}:3`, kind: 'streak', points: 10, localDate: d(-5) },
      ])

      const broken = await db.createDriver()
      await saveAll(broken, [-8, -7, -4, -3].map((n) => ({ type: 'checkin', localDate: d(n), area: 'sleep', value: 2 }) as const))
      expect((await ledgerOf(broken)).filter((l) => l.kind === 'streak')).toEqual([])
    }))

  it('only counts check-ins towards the streak (other activity on its own does not)', async () =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      const steps: Step[] = [-3, -2, -1, 0].flatMap((n) => [
        { type: 'task', localDate: addDays(today, n), slot: 1, done: true } as const,
        { type: 'routine', localDate: addDays(today, n) } as const,
      ])
      await saveAll(driver, steps)
      expect((await ledgerOf(driver)).filter((l) => l.kind === 'streak')).toEqual([])
    }))
})

describe('points are for taking part, never for results', () => {
  it('gives two drivers who do the same things the same points, however different their numbers are', async () =>
    withToday(async (today) => {
      const well = await db.createDriver('All good numbers')
      const unwell = await db.createDriver('All worrying numbers')
      const days = [-2, -1, 0].map((n) => addDays(today, n))
      const stepsFor = (v: { checkin: number; sys: number; dia: number; waist: number; weight: number; sleep: number; score: number; snore: SnoreOutcome }): Step[] =>
        days.flatMap((localDate) => [
          ...AREA_IDS.map((area) => ({ type: 'checkin', localDate, area, value: v.checkin }) as const),
          { type: 'task', localDate, slot: 1, done: true } as const,
          { type: 'routine', localDate } as const,
          { type: 'habit', localDate, habitKey: 'fruit' } as const,
          { type: 'body', localDate, measure: 'bp', systolic: v.sys, diastolic: v.dia } as const,
          { type: 'body', localDate, measure: 'waist', value: v.waist } as const,
          { type: 'body', localDate, measure: 'weight', value: v.weight } as const,
          { type: 'body', localDate, measure: 'sleep', value: v.sleep } as const,
          { type: 'ausdrisk', localDate, score: v.score } as const,
          { type: 'snoreCheck', localDate, outcome: v.snore } as const,
        ])
      await saveAll(well, stepsFor({ checkin: 3, sys: 115, dia: 75, waist: 84, weight: 78, sleep: 8, score: 2, snore: 'none' }))
      await saveAll(unwell, stepsFor({ checkin: 1, sys: 195, dia: 125, waist: 140, weight: 165, sleep: 3, score: 28, snore: 'drowsy' }))
      const a = await ledgerOf(well)
      const b = await ledgerOf(unwell)
      expect(a.length).toBeGreaterThan(20)
      expect(b).toEqual(a)
    }))

  it('has points code that never mentions a health value', async () => {
    const rows = await db.admin.query<{ name: string; source: string }>(
      `select p.proname as name, p.prosrc as source
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'private' and (p.proname like 'points_on_%' or p.proname in ('award', 'settle_streaks', 'lock_points'))`,
    )
    expect(rows.map((r) => r.name).sort()).toEqual([
      'award',
      'lock_points',
      'points_on_ausdrisk',
      'points_on_body_entry',
      'points_on_checkin',
      'points_on_habit',
      'points_on_routine',
      'points_on_snore_check',
      'points_on_task',
      'settle_streaks',
    ])
    for (const r of rows) {
      expect(r.source, r.name).not.toMatch(/\b(value|systolic|diastolic|score|band|answers|outcome|topic|status|height_cm|sex|body_entries|ausdrisk_results|snore_checks|follow_ups|driver_settings)\b/i)
    }
  })

  it('has rules with no reward for any result', () => {
    expect(Object.keys(pointsRules.awards).sort()).toEqual(['ausdrisk', 'body', 'checkin', 'checkinAll', 'habit', 'routine', 'snoreCheck', 'task'])
    expect(pointsRules.principle).toMatch(/never for results/i)
  })
})

// ---------------------------------------------------------------------------
// Phone and database must agree
// ---------------------------------------------------------------------------

describe('the phone and the database always agree', () => {
  /** Keeps count of what the made-up weeks covered, so we know the comparison was a real one. */
  const covered = { kinds: new Set<string>(), ledgerLines: 0, stepsThatEarnedNothing: 0, weeks: 0 }
  const noteCoverage = (steps: Step[], ledger: LedgerLine[]) => {
    covered.weeks += 1
    covered.ledgerLines += ledger.length
    for (const line of ledger) covered.kinds.add(line.kind)
    covered.stepsThatEarnedNothing += Math.max(0, steps.length - ledger.length)
  }

  it('uses the same rules file in both places', async () => {
    const rules = readRules()
    const migrations = readRulesMigrations()
    const latest = migrations[migrations.length - 1]
    expect(latest, 'no points-rules migration found; run: npm run points:sync').toBeDefined()
    expect(
      isDeepStrictEqual(latest!.rules, rules),
      'src/domain/points-rules.json changed. Raise its "version" and run: npm run points:sync',
    ).toBe(true)
    expect(latest!.version).toBe(rules.version)
    // Versions only ever go up, one file per version.
    const versions = migrations.map((m) => m.version)
    expect(versions).toEqual([...versions].sort((a, b) => a - b))
    expect(new Set(versions).size).toBe(versions.length)
    // And the database really serves those rules.
    expect(await db.admin.value(`select private.points_rules()`)).toEqual(rules)
    expect(rules).toEqual(pointsRules)
  })

  const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

  it.each(seeds)('made-up weeks %i: same ledger when each action is saved on its own', async (seed) =>
    withToday(async (today) => {
      const driver = await db.createDriver()
      const steps = madeUpWeeks(seed, today)
      expect(steps.length).toBeGreaterThan(10)
      if (seed % 3 === 0) {
        await saveAll(driver, steps)
      } else {
        await db.asUser(driver, async (s) => {
          for (const step of steps) await save(s, driver, step)
        })
      }
      const expected = phoneLedger(steps, today)
      expect(await ledgerOf(driver)).toEqual(expected)
      noteCoverage(steps, expected)
    }),
  )

  it.each([21, 22, 23, 24, 25, 26])(
    'made-up weeks %i: same ledger when a phone that was offline sends everything later, table by table',
    async (seed) =>
      withToday(async (today) => {
        const driver = await db.createDriver()
        const steps = madeUpWeeks(seed, today)
        // What the phone holds after the fortnight: one row per check-in / task / habit tick.
        const lastOf = <T extends Step>(items: T[], keyOf: (s: T) => string): T[] => [...new Map(items.map((s) => [keyOf(s), s])).values()]
        const checkins = lastOf(steps.filter((s) => s.type === 'checkin'), (s) => `${s.localDate}:${s.area}`)
        const tasks = lastOf(steps.filter((s) => s.type === 'task'), (s) => `${s.localDate}:${s.slot}`)
        const habits = lastOf(steps.filter((s) => s.type === 'habit'), (s) => `${s.localDate}:${s.habitKey}`)
        const routines = steps.filter((s) => s.type === 'routine')
        const body = steps.filter((s) => s.type === 'body')
        const ausdrisk = steps.filter((s) => s.type === 'ausdrisk')
        const snoreChecks = steps.filter((s) => s.type === 'snoreCheck')

        // Sent the way the app's sync sends them: one request per table, many rows at once.
        await db.asUser(driver, async (s) => {
          await s.run(
            `insert into public.checkins (user_id, local_date, area, value)
             select $1, r."localDate", r.area, r.value from jsonb_to_recordset($2::jsonb) as r("localDate" date, area text, value smallint)
             on conflict (user_id, local_date, area) do update set value = excluded.value`,
            [driver, JSON.stringify(checkins)],
          )
        })
        await db.asUser(driver, async (s) => {
          await s.run(
            `insert into public.task_done (user_id, local_date, slot, task_id, done)
             select $1, r."localDate", r.slot, 'demo.task', r.done from jsonb_to_recordset($2::jsonb) as r("localDate" date, slot smallint, done boolean)
             on conflict (user_id, local_date, slot) do update set done = excluded.done`,
            [driver, JSON.stringify(tasks)],
          )
        })
        await db.asUser(driver, async (s) => {
          await s.run(
            `insert into public.routine_done (id, user_id, local_date, routine_id)
             select gen_random_uuid(), $1, r."localDate", 'demo.routine' from jsonb_to_recordset($2::jsonb) as r("localDate" date)
             on conflict (id) do update set routine_id = excluded.routine_id`,
            [driver, JSON.stringify(routines)],
          )
        })
        await db.asUser(driver, async (s) => {
          await s.run(
            `insert into public.habit_logs (user_id, local_date, habit_key, done)
             select $1, r."localDate", r."habitKey", true from jsonb_to_recordset($2::jsonb) as r("localDate" date, "habitKey" text)
             on conflict (user_id, local_date, habit_key) do update set done = excluded.done`,
            [driver, JSON.stringify(habits)],
          )
        })
        await db.asUser(driver, async (s) => {
          await s.run(
            `insert into public.body_entries (id, user_id, measure, local_date, taken_at, systolic, diastolic, value)
             select gen_random_uuid(), $1, r.measure, r."localDate", now(), r.systolic, r.diastolic, r.value
             from jsonb_to_recordset($2::jsonb) as r(measure text, "localDate" date, systolic smallint, diastolic smallint, value numeric)`,
            [driver, JSON.stringify(body)],
          )
          for (const step of ausdrisk) await save(s, driver, step)
          for (const step of snoreChecks) await save(s, driver, step)
        })

        const expected = phoneLedger(steps, today)
        expect(await ledgerOf(driver)).toEqual(expected)
        noteCoverage(steps, expected)
      }),
  )

  it('compared real, varied ledgers (not empty ones)', () => {
    expect(covered.weeks).toBe(18)
    expect([...covered.kinds].sort()).toEqual(['ausdrisk', 'body', 'checkin', 'checkin_all', 'habit', 'routine', 'snore_check', 'streak', 'task'])
    expect(covered.ledgerLines).toBeGreaterThan(18 * 30)
    // Repeats, capped actions and out-of-window days were in the mix too.
    expect(covered.stepsThatEarnedNothing).toBeGreaterThan(18 * 5)
  })

  it.each([31, 32, 33, 34, 35, 36, 37, 38, 39, 40])('long streak history %i: the same bonuses on the phone and in the database', async (seed) => {
    // Streak rules over many months, including the 30, 60 and 100 day bonuses.
    // The check-in awards are placed straight into the ledger so the dates can be far in the past.
    const random = randomSource(seed)
    const user = await db.createUser()
    const start = '2025-01-01'
    const dates: LocalDate[] = []
    const span = 120 + Math.floor(random() * 300)
    const missChance = [0.01, 0.03, 0.08, 0.15, 0.3][seed % 5]!
    for (let i = 0; i < span; i++) if (random() > missChance) dates.push(addDays(start, i))
    await db.admin.run(
      `insert into public.points_ledger (user_id, award_key, kind, points, local_date)
       select $1, 'checkin:' || d || ':eat', 'checkin', 5, d::date from jsonb_array_elements_text($2::jsonb) as d`,
      [user, JSON.stringify(dates)],
    )
    await db.admin.query(`select private.settle_streaks($1)`, [user])
    const fromDatabase = (await ledgerOf(user)).filter((l) => l.kind === 'streak')
    const fromPhone = streakAwards(dates)
      .map((a) => ({ key: a.key, kind: a.kind as string, points: a.points, localDate: a.localDate }))
      .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    expect(fromDatabase).toEqual(fromPhone)
    if (missChance <= 0.03) expect(fromPhone.length).toBeGreaterThan(3)

    // Working it out again changes nothing.
    await db.admin.query(`select private.settle_streaks($1)`, [user])
    expect((await ledgerOf(user)).filter((l) => l.kind === 'streak')).toEqual(fromPhone)
  })
})
