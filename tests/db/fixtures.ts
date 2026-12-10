/**
 * Test helper: what every table should allow, and how to put one made-up row in each.
 *
 * If a later migration adds a table, the privacy tests fail until the table is listed
 * here. That is on purpose: nobody can add a table without deciding who may see it.
 */
import { DENIED, type TestDb } from './harness'

export type Privilege = 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE'

export interface TableSpec {
  name: string
  /** The column that says whose row it is. Null for tables that belong to nobody. */
  ownerColumn: 'user_id' | 'driver_id' | null
  /** Exactly what a signed-in user may do to the table as a whole (their own rows only, by the row locks). */
  appMay: Privilege[]
  /** True for the driver's health tables: writing needs the driver role and the core consent. */
  health: boolean
  /** A change someone else might try to make to this table's rows. */
  tamper: string
  /** An insert that claims the new row belongs to `ownerId` ($1). $2 is today's date. */
  insertAs: string
}

const FULL: Privilege[] = ['SELECT', 'INSERT', 'UPDATE', 'DELETE']

export const TABLES: TableSpec[] = [
  {
    name: 'profiles',
    ownerColumn: 'user_id',
    appMay: ['SELECT', 'INSERT', 'UPDATE'],
    health: false,
    tamper: `display_name = 'hacked'`,
    insertAs: `insert into public.profiles (user_id, display_name) values ($1, 'hacked ' || $2::text)`,
  },
  {
    name: 'user_roles',
    ownerColumn: 'user_id',
    appMay: ['SELECT'],
    health: false,
    tamper: `role = 'admin'`,
    insertAs: `insert into public.user_roles (user_id, role, granted_at) values ($1, 'admin', $2::date)`,
  },
  {
    name: 'consents',
    ownerColumn: 'user_id',
    appMay: ['SELECT', 'INSERT'],
    health: false,
    tamper: `granted = false`,
    insertAs: `insert into public.consents (id, user_id, kind, granted, wording_version) values (gen_random_uuid(), $1, 'coach_body', true, 'forged ' || $2::text)`,
  },
  {
    name: 'access_codes',
    ownerColumn: null,
    appMay: [],
    health: false,
    tamper: `max_uses = 999999`,
    insertAs: `insert into public.access_codes (code_hash, kind, max_uses, label) values (repeat('a', 64), 'driver', 99, $1::text || $2::text)`,
  },
  {
    name: 'access_code_redemptions',
    ownerColumn: 'user_id',
    appMay: [],
    health: false,
    tamper: `redeemed_at = now()`,
    insertAs: `insert into public.access_code_redemptions (code_id, user_id, redeemed_at) values (gen_random_uuid(), $1, $2::date)`,
  },
  {
    name: 'access_code_attempts',
    ownerColumn: 'user_id',
    appMay: [],
    health: false,
    tamper: `attempted_at = now() - interval '1 year'`,
    insertAs: `insert into public.access_code_attempts (user_id, attempted_at) values ($1, $2::date)`,
  },
  {
    name: 'driver_settings',
    ownerColumn: 'user_id',
    appMay: FULL,
    health: true,
    tamper: `program_id = 'hacked'`,
    insertAs: `insert into public.driver_settings (user_id, program_id, medical_due_on) values ($1, 'kickstart', $2::date)`,
  },
  {
    name: 'shift_days',
    ownerColumn: 'user_id',
    appMay: FULL,
    health: true,
    tamper: `shift = 'off'`,
    insertAs: `insert into public.shift_days (user_id, local_date, shift) values ($1, $2::date - 1, 'day')`,
  },
  {
    name: 'checkins',
    ownerColumn: 'user_id',
    appMay: FULL,
    health: true,
    tamper: `value = 1`,
    insertAs: `insert into public.checkins (user_id, local_date, area, value) values ($1, $2::date, 'mind', 1)`,
  },
  {
    name: 'task_done',
    ownerColumn: 'user_id',
    appMay: FULL,
    health: true,
    tamper: `done = false`,
    insertAs: `insert into public.task_done (user_id, local_date, slot, task_id) values ($1, $2::date, 3, 'forged.task')`,
  },
  {
    name: 'routine_done',
    ownerColumn: 'user_id',
    appMay: FULL,
    health: true,
    tamper: `deleted = true`,
    insertAs: `insert into public.routine_done (id, user_id, local_date, routine_id) values (gen_random_uuid(), $1, $2::date, 'forged.routine')`,
  },
  {
    name: 'habits',
    ownerColumn: 'user_id',
    appMay: FULL,
    health: true,
    tamper: `active = false`,
    insertAs: `insert into public.habits (user_id, habit_key, started_on) values ($1, 'forged-habit', $2::date)`,
  },
  {
    name: 'habit_logs',
    ownerColumn: 'user_id',
    appMay: FULL,
    health: true,
    tamper: `done = false`,
    insertAs: `insert into public.habit_logs (user_id, local_date, habit_key) values ($1, $2::date, 'forged-habit')`,
  },
  {
    name: 'body_entries',
    ownerColumn: 'user_id',
    appMay: FULL,
    health: true,
    tamper: `deleted = true`,
    insertAs: `insert into public.body_entries (id, user_id, measure, local_date, taken_at, value) values (gen_random_uuid(), $1, 'weight', $2::date, now(), 99)`,
  },
  {
    name: 'ausdrisk_results',
    ownerColumn: 'user_id',
    appMay: FULL,
    health: true,
    tamper: `deleted = true`,
    insertAs: `insert into public.ausdrisk_results (id, user_id, local_date, score, band, content_version) values (gen_random_uuid(), $1, $2::date, 3, 'low', 'forged')`,
  },
  {
    name: 'snore_checks',
    ownerColumn: 'user_id',
    appMay: FULL,
    health: true,
    tamper: `deleted = true`,
    insertAs: `insert into public.snore_checks (id, user_id, local_date, outcome, content_version) values (gen_random_uuid(), $1, $2::date, 'none', 'forged')`,
  },
  {
    name: 'follow_ups',
    ownerColumn: 'user_id',
    appMay: FULL,
    health: true,
    tamper: `status = 'dropped'`,
    insertAs: `insert into public.follow_ups (id, user_id, topic, raised_on, status, status_on) values (gen_random_uuid(), $1, 'bp', $2::date, 'seen', $2::date)`,
  },
  {
    name: 'points_ledger',
    ownerColumn: 'user_id',
    appMay: ['SELECT'],
    health: false,
    tamper: `points = 99999`,
    insertAs: `insert into public.points_ledger (user_id, award_key, kind, points, local_date) values ($1, 'task:forged', 'task', 99999, $2::date)`,
  },
  {
    name: 'coach_messages',
    ownerColumn: 'driver_id',
    appMay: ['SELECT', 'INSERT'],
    health: false,
    tamper: `read_at = now()`,
    insertAs: `insert into public.coach_messages (id, driver_id, sender, sender_id, body) values (gen_random_uuid(), $1, 'driver', $1, 'forged ' || $2::text)`,
  },
  {
    name: 'ai_messages',
    ownerColumn: 'user_id',
    appMay: ['SELECT', 'DELETE'],
    health: false,
    tamper: `body = 'hacked'`,
    insertAs: `insert into public.ai_messages (user_id, role, body) values ($1, 'assistant', 'forged ' || $2::text)`,
  },
  {
    name: 'ai_usage',
    ownerColumn: 'user_id',
    appMay: [],
    health: false,
    tamper: `count = 0`,
    insertAs: `insert into public.ai_usage (user_id, day, count) values ($1, $2::date, 1)`,
  },
]

export const HEALTH_TABLES = TABLES.filter((t) => t.health)
export const OWNED_TABLES = TABLES.filter((t): t is TableSpec & { ownerColumn: 'user_id' | 'driver_id' } => t.ownerColumn !== null)

/** One valid row for each health table, as the app would save it. $1 = user id, $2 = date. */
export const HEALTH_INSERTS: Record<string, string> = {
  driver_settings: `insert into public.driver_settings (user_id, program_id, program_started_on, height_cm, sex, medical_due_on, medical_checklist, onboarded_at)
     values ($1, 'kickstart', $2::date, 181.5, 'male', $2::date + 90, '["book-appointment"]', now())`,
  shift_days: `insert into public.shift_days (user_id, local_date, shift) values ($1, $2::date, 'night')`,
  checkins: `insert into public.checkins (user_id, local_date, area, value) values ($1, $2::date, 'eat', 2)`,
  task_done: `insert into public.task_done (user_id, local_date, slot, task_id) values ($1, $2::date, 1, 'kickstart.walk-10')`,
  routine_done: `insert into public.routine_done (id, user_id, local_date, routine_id) values (gen_random_uuid(), $1, $2::date, 'cab-stretch')`,
  habits: `insert into public.habits (user_id, habit_key, started_on) values ($1, 'water-first', $2::date)`,
  habit_logs: `insert into public.habit_logs (user_id, local_date, habit_key) values ($1, $2::date, 'water-first')`,
  body_entries: `insert into public.body_entries (id, user_id, measure, local_date, taken_at, systolic, diastolic)
     values (gen_random_uuid(), $1, 'bp', $2::date, now(), 128, 82)`,
  ausdrisk_results: `insert into public.ausdrisk_results (id, user_id, local_date, score, band, content_version)
     values (gen_random_uuid(), $1, $2::date, 9, 'intermediate', 'v1')`,
  snore_checks: `insert into public.snore_checks (id, user_id, local_date, outcome, content_version)
     values (gen_random_uuid(), $1, $2::date, 'signs', 'v1')`,
  follow_ups: `insert into public.follow_ups (id, user_id, topic, raised_on, status, status_on)
     values (gen_random_uuid(), $1, 'snore', $2::date, 'open', $2::date)`,
}

/** A harmless change to an existing row in each health table. $1 = user id. */
export const HEALTH_UPDATES: Record<string, string> = {
  driver_settings: `update public.driver_settings set height_cm = 182 where user_id = $1`,
  shift_days: `update public.shift_days set shift = 'day' where user_id = $1`,
  checkins: `update public.checkins set value = 3 where user_id = $1`,
  task_done: `update public.task_done set done = false where user_id = $1`,
  routine_done: `update public.routine_done set deleted = true where user_id = $1`,
  habits: `update public.habits set active = false where user_id = $1`,
  habit_logs: `update public.habit_logs set done = false where user_id = $1`,
  body_entries: `update public.body_entries set systolic = 130 where user_id = $1`,
  ausdrisk_results: `update public.ausdrisk_results set score = 10 where user_id = $1`,
  snore_checks: `update public.snore_checks set outcome = 'none' where user_id = $1`,
  follow_ups: `update public.follow_ups set status = 'booked' where user_id = $1`,
}

/**
 * Gives a driver at least one row in EVERY table that can hold something about a person.
 * `coachId` is another account that plays the coach in the chat.
 */
export async function seedEverything(db: TestDb, userId: string, coachId: string): Promise<void> {
  const today = await db.utcToday()
  await db.asUser(userId, async (s) => {
    for (const table of HEALTH_TABLES) await s.run(HEALTH_INSERTS[table.name]!, [userId, today])
    await s.run(
      `insert into public.coach_messages (id, driver_id, sender, sender_id, body) values (gen_random_uuid(), $1, 'driver', $1, 'Hi coach')`,
      [userId],
    )
    await s.query(`select public.redeem_access_code('definitely-not-a-real-code')`)
  })
  await db.asService(async (s) => {
    await s.run(
      `insert into public.coach_messages (id, driver_id, sender, sender_id, body) values (gen_random_uuid(), $1, 'coach', $2, 'Good on you')`,
      [userId, coachId],
    )
    await s.run(`insert into public.ai_messages (user_id, role, body) values ($1, 'user', 'How do I sleep after nights?')`, [userId])
    await s.run(`insert into public.ai_messages (user_id, role, body) values ($1, 'assistant', 'Keep the room dark and cool.')`, [userId])
    await s.query(`select public.ai_take_quota($1, 30)`, [userId])
  })
}

/** How many rows each table holds for this person (looked up with full access). */
export async function rowCounts(db: TestDb, userId: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {}
  for (const t of OWNED_TABLES) {
    out[t.name] = Number(await db.admin.value(`select count(*) from public.${t.name} where ${t.ownerColumn} = $1`, [userId]))
  }
  return out
}

/** A fingerprint of this person's rows in a table, to prove nothing was changed. */
export function fingerprint(db: TestDb, table: TableSpec, userId: string): Promise<string> {
  return db.admin.value<string>(
    `select md5(coalesce(string_agg(to_jsonb(t)::text, '|' order by to_jsonb(t)::text), ''))
     from public.${table.name} t where ${table.ownerColumn} = $1`,
    [userId],
  )
}

/** Runs something that must be blocked. Blocked means: an error from the locks, or zero rows touched. */
export async function expectBlocked(attempt: Promise<number>): Promise<void> {
  let touched: number
  try {
    touched = await attempt
  } catch (err) {
    expect((err as Error).message).toMatch(DENIED)
    return
  }
  expect(touched).toBe(0)
}
