// @vitest-environment node
/**
 * PRIVACY TESTS
 *
 * These prove the rule "lock every table so people only see what they should":
 *   - every table has its lock switched on, and nobody is exempt
 *   - someone who is not signed in can do nothing at all
 *   - one driver can never read, add to, change or delete another driver's rows
 *   - health information can only be saved by a driver who currently agrees to it
 *   - consent and points records are permanent
 *   - a driver can always download and delete their own information
 *
 * They run against a real Postgres database in memory, loaded with the real migrations.
 */
import { randomUUID } from 'node:crypto'
import { CONSENT_KINDS, FOLLOW_UP_STATUSES, FOLLOW_UP_TOPICS, SHIFT_TYPES, SNORE_OUTCOMES } from '../../src/data/types'
import { AREA_IDS, AWARD_KINDS, BODY_MEASURES } from '../../src/domain/points'
import { DENIED, TestDb, USES_REAL_SUPABASE } from './harness'
import {
  HEALTH_INSERTS,
  HEALTH_TABLES,
  HEALTH_UPDATES,
  OWNED_TABLES,
  TABLES,
  expectBlocked,
  fingerprint,
  rowCounts,
  seedEverything,
} from './fixtures'

const PERMANENT = /permanent record/i
const ALL_PRIVILEGES = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'] as const

let db: TestDb
let today: string

beforeAll(async () => {
  db = await TestDb.create()
  today = await db.utcToday()
})

afterAll(async () => {
  await db?.close()
})

describe('every table is locked', () => {
  it('knows about every table (add new tables to tests/db/fixtures.ts)', async () => {
    const rows = await db.admin.query<{ name: string }>(
      `select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind in ('r', 'p') order by 1`,
    )
    expect(rows.map((r) => r.name)).toEqual(TABLES.map((t) => t.name).sort())
  })

  it('has row level security switched on AND forced on every table', async () => {
    const rows = await db.admin.query<{ name: string; enabled: boolean; forced: boolean }>(
      `select c.relname as name, c.relrowsecurity as enabled, c.relforcerowsecurity as forced
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind in ('r', 'p')`,
    )
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) expect(row, row.name).toMatchObject({ enabled: true, forced: true })
  })

  it('has no views or other objects in "public" that could show rows around the locks', async () => {
    const rows = await db.admin.query(
      `select c.relname, c.relkind from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind in ('v', 'm', 'f')`,
    )
    expect(rows).toEqual([])
  })

  it('gives someone who is not signed in no rights on any table, column or sequence', async () => {
    const tables = await db.admin.query<{ name: string; table_rights: string[]; column_rights: string[] }>(
      `select c.relname as name,
              array(select p from unnest($1::text[]) p where has_table_privilege('anon', c.oid, p)) as table_rights,
              array(select p from unnest(array['SELECT','INSERT','UPDATE','REFERENCES']) p
                    where has_any_column_privilege('anon', c.oid, p)) as column_rights
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind in ('r', 'p')`,
      [[...ALL_PRIVILEGES]],
    )
    for (const t of tables) expect(t, t.name).toMatchObject({ table_rights: [], column_rights: [] })

    const sequences = await db.admin.query<{ name: string; anon: boolean; app: boolean }>(
      `select c.relname as name,
              has_sequence_privilege('anon', c.oid, 'USAGE') or has_sequence_privilege('anon', c.oid, 'SELECT') as anon,
              has_sequence_privilege('authenticated', c.oid, 'USAGE') or has_sequence_privilege('authenticated', c.oid, 'SELECT') as app
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'S'`,
    )
    for (const s of sequences) expect(s, s.name).toMatchObject({ anon: false, app: false })
  })

  it('gives a signed-in user exactly the listed rights on each table and nothing more', async () => {
    const rows = await db.admin.query<{ name: string; rights: string[] }>(
      `select c.relname as name,
              array(select p from unnest($1::text[]) p where has_table_privilege('authenticated', c.oid, p)) as rights
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind in ('r', 'p')`,
      [[...ALL_PRIVILEGES]],
    )
    const actual = Object.fromEntries(rows.map((r) => [r.name, [...r.rights].sort()]))
    const expected = Object.fromEntries(TABLES.map((t) => [t.name, [...t.appMay].sort()]))
    expect(actual).toEqual(expected)

    // Rights on single columns (finer than whole-table rights): only one is allowed.
    const columnRights = await db.admin.query<{ grant: string }>(
      `select c.relname || '.' || a.attname || ':' || p as grant
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
       cross join unnest(array['SELECT','INSERT','UPDATE','REFERENCES']) p
       where n.nspname = 'public' and c.relkind in ('r', 'p')
         and has_column_privilege('authenticated', c.oid, a.attnum, p)
         and not has_table_privilege('authenticated', c.oid, p)
       order by 1`,
    )
    expect(columnRights.map((r) => r.grant)).toEqual(['coach_messages.read_at:UPDATE'])
  })

  it('starts a table added later closed to the app, even before anyone remembers to lock it', async () => {
    // Whoever ran the migrations (on Supabase: the "postgres" role) adds a table and forgets everything else.
    const migrationRole = await db.admin.value<string>(
      `select tableowner::text from pg_tables where schemaname = 'public' and tablename = 'profiles'`,
    )
    await db.admin.run('begin')
    try {
      await db.admin.run(`set local role ${JSON.stringify(migrationRole)}`)
      await db.admin.run(`create table public.zz_added_later (id bigint generated always as identity primary key, note text)`)
      const rights = await db.admin.query<{ who: string; may: string }>(
        `select who, may
         from unnest(array['anon', 'authenticated']) who
         cross join lateral (
           select p as may from unnest($1::text[]) p where has_table_privilege(who, 'public.zz_added_later', p)
           union all
           select 'SEQUENCE ' || p from unnest(array['USAGE', 'SELECT', 'UPDATE']) p
           where has_sequence_privilege(who, 'public.zz_added_later_id_seq', p)
         ) found`,
        [[...ALL_PRIVILEGES]],
      )
      expect(rights).toEqual([])
    } finally {
      await db.admin.run('rollback')
    }
  })

  it('lets nobody call a database function unless it is on the short allow-list', async () => {
    const rows = await db.admin.query<{
      fn: string
      anon: boolean
      app: boolean
      server: boolean
      definer: boolean
      config: string[] | null
    }>(
      `select n.nspname || '.' || p.proname as fn,
              has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
              has_function_privilege('authenticated', p.oid, 'EXECUTE') as app,
              has_function_privilege('service_role', p.oid, 'EXECUTE') as server,
              p.prosecdef as definer,
              p.proconfig as config
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'private')
       order by 1`,
    )
    expect(rows.length).toBeGreaterThan(10)
    // Not signed in: nothing.
    expect(rows.filter((r) => r.anon).map((r) => r.fn)).toEqual([])
    // Signed in: only these.
    expect(rows.filter((r) => r.app).map((r) => r.fn)).toEqual([
      'private.can_write_health',
      'private.export_my_server_rows',
      'private.has_consent',
      'private.has_role',
      'public.delete_my_account',
      'public.export_my_data',
      'public.my_ai_coach_settings',
      'public.redeem_access_code',
    ])
    // Our own server code (the secret key): only these.
    expect(rows.filter((r) => r.server).map((r) => r.fn)).toEqual([
      'private.can_write_health',
      'private.has_consent',
      'private.has_role',
      'public.admin_upsert_access_code',
      'public.ai_take_quota',
    ])
    // Every function pins where it looks for tables, so it cannot be tricked into using a fake one.
    for (const r of rows) expect(r.config ?? [], r.fn).toContain('search_path=""')

    const schemaRights = await db.admin.value<boolean>(
      `select has_schema_privilege('anon', 'private', 'USAGE') or has_schema_privilege('anon', 'private', 'CREATE')
           or has_schema_privilege('authenticated', 'private', 'CREATE') or has_schema_privilege('authenticated', 'public', 'CREATE')
           or has_schema_privilege('anon', 'public', 'CREATE')`,
    )
    expect(schemaRights).toBe(false)
  })

  it('only writes policies for signed-in users (never for "everyone")', async () => {
    const rows = await db.admin.query<{ tablename: string; policyname: string; roles: string }>(
      `select tablename, policyname, roles::text as roles from pg_policies where schemaname = 'public'`,
    )
    expect(rows.length).toBeGreaterThan(30)
    for (const r of rows) expect(r.roles, `${r.tablename}: ${r.policyname}`).toBe('{authenticated}')
  })

  it('writes every row rule as "this row is mine", with no "or" that could let other rows through', async () => {
    const rules = await db.admin.query<{ rule: string; cmd: string; reads: string | null; writes: string | null }>(
      `select tablename || ': ' || policyname as rule, cmd, qual as reads, with_check as writes
       from pg_policies where schemaname = 'public' order by 1`,
    )
    const mine = /\b(user_id|driver_id) = \(\s*SELECT auth\.uid\(\)/
    for (const r of rules) {
      expect(['SELECT', 'INSERT', 'UPDATE', 'DELETE'], r.rule).toContain(r.cmd)
      // Which existing rows the rule lets someone reach (not used when adding a row).
      if (r.cmd !== 'INSERT') expect(r.reads ?? '', r.rule).toMatch(mine)
      // What a new or changed row must look like.
      if (r.cmd === 'INSERT' || r.cmd === 'UPDATE') expect(r.writes ?? '', r.rule).toMatch(mine)
      expect(`${r.reads ?? ''} ${r.writes ?? ''}`, r.rule).not.toMatch(/\bOR\b/i)
    }
  })

  it('ties every person-related column to the account, so deleting the account removes the rows', async () => {
    // Every column that points at a person must be a real link to the accounts table...
    const loose = await db.admin.query(
      `select c.relname, a.attname
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
       where n.nspname = 'public' and c.relkind in ('r', 'p')
         and a.atttypid = 'uuid'::regtype
         and (a.attname like '%user_id' or a.attname in ('driver_id', 'sender_id', 'coach_id', 'owner_id'))
         and not exists (
           select 1 from pg_constraint k
           where k.contype = 'f' and k.conrelid = c.oid and k.confrelid = 'auth.users'::regclass
             and a.attnum = any (k.conkey)
         )`,
    )
    expect(loose).toEqual([])

    // ...and the link must delete the rows with the account ("c" = cascade).
    const links = await db.admin.query<{ link: string; on_delete: string }>(
      `select k.conrelid::regclass::text || '.' || a.attname as link, k.confdeltype::text as on_delete
       from pg_constraint k
       join pg_class c on c.oid = k.conrelid
       join pg_namespace n on n.oid = c.relnamespace
       join pg_attribute a on a.attrelid = k.conrelid and a.attnum = any (k.conkey)
       where k.contype = 'f' and k.confrelid = 'auth.users'::regclass
         -- Our own tables only. Supabase's own sign-in tables (schema "auth") are looked after by Supabase.
         and n.nspname in ('public', 'private')
       order by 1`,
    )
    const notCascading = links.filter((l) => l.on_delete !== 'c').map((l) => l.link)
    // The one exception: who typed a coach message. The row still goes when the driver's account goes.
    expect(notCascading).toEqual(['coach_messages.sender_id'])
    for (const t of OWNED_TABLES) {
      expect(links.map((l) => l.link), t.name).toContain(`${t.name}.${t.ownerColumn}`)
    }
  })

  it('can find a person’s rows in every table without reading the whole table, so deleting an account stays quick', async () => {
    const slow = await db.admin.query<{ link: string }>(
      `select k.conrelid::regclass::text || '.' || a.attname as link
       from pg_constraint k
       join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
       where k.contype = 'f' and k.connamespace = 'public'::regnamespace
         and not exists (select 1 from pg_index i where i.indrelid = k.conrelid and i.indkey[0] = a.attnum)
       order by 1`,
    )
    expect(slow.map((r) => r.link)).toEqual([])
  })

  // Supabase projects come in two kinds: new tables start open to the app, or start closed.
  // All the other tests use the open kind (the risky one). This one builds the closed kind
  // as well and checks that every single right, for everyone, comes out the same. So the
  // locks never depend on how the project happens to be set up.
  it.skipIf(USES_REAL_SUPABASE)('ends up with exactly the same rights whichever way the project starts out', async () => {
    const everyRight = `
      with roles as (
        select oid, rolname from pg_roles
        union all
        select 0::oid, 'public'
      ),
      objects as (
        select case c.relkind when 'S' then 'sequence' else 'table' end as kind,
               n.nspname || '.' || c.relname as name,
               coalesce(c.relacl, acldefault((case c.relkind when 'S' then 's' else 'r' end)::"char", c.relowner)) as acl
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname in ('public', 'private') and c.relkind in ('r', 'p', 'S', 'v', 'm', 'f')
        union all
        select 'column', n.nspname || '.' || c.relname || '.' || a.attname, a.attacl
        from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
        where n.nspname in ('public', 'private') and a.attacl is not null and not a.attisdropped
        union all
        select 'function', n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
               coalesce(p.proacl, acldefault('f'::"char", p.proowner))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'private')
        union all
        select 'schema', n.nspname, coalesce(n.nspacl, acldefault('n'::"char", n.nspowner))
        from pg_namespace n
        where n.nspname in ('public', 'private')
      )
      select o.kind || ' ' || o.name || ' -> ' || r.rolname || ': ' || x.privilege_type as granted
      from objects o cross join lateral aclexplode(o.acl) x join roles r on r.oid = x.grantee
      order by 1`
    const closedKind = await TestDb.create({ newTablesStartOpen: false })
    try {
      const whenOpen = (await db.admin.query<{ granted: string }>(everyRight)).map((r) => r.granted)
      const whenClosed = (await closedKind.admin.query<{ granted: string }>(everyRight)).map((r) => r.granted)
      expect(whenOpen.length).toBeGreaterThan(300)
      expect(whenOpen.some((g) => g.includes('-> authenticated: SELECT'))).toBe(true)
      expect(whenOpen.some((g) => g.includes('-> service_role: EXECUTE'))).toBe(true)
      expect(whenClosed).toEqual(whenOpen)
    } finally {
      await closedKind.close()
    }
  })
})

// The app has its own lists of choices (kinds of consent, shift types and so on). If a
// choice is added to the app but not to the database, saving it would fail on a driver's
// phone. These tests fail first, so the two are always changed together.
describe('the app and the database know the same lists of choices', () => {
  /** The values a column's "must be one of these" rule allows, read from the database itself. */
  const allowedBy = async (table: string, column: string): Promise<string[]> => {
    const rules = await db.admin.query<{ def: string }>(
      `select pg_get_constraintdef(k.oid) as def
       from pg_constraint k
       where k.contype = 'c' and k.conrelid = ('public.' || $1::text)::regclass
         and k.conkey = array[(select a.attnum from pg_attribute a where a.attrelid = k.conrelid and a.attname = $2::text)]`,
      [table, column],
    )
    const lists = rules.map((r) => [...r.def.matchAll(/'([^']+)'::text/g)].map((m) => m[1]!)).filter((list) => list.length > 0)
    expect(lists, `${table}.${column}`).toHaveLength(1)
    return [...lists[0]!].sort()
  }

  it.each([
    ['consents', 'kind', CONSENT_KINDS],
    ['shift_days', 'shift', SHIFT_TYPES],
    ['checkins', 'area', AREA_IDS],
    ['body_entries', 'measure', BODY_MEASURES],
    ['snore_checks', 'outcome', SNORE_OUTCOMES],
    ['follow_ups', 'topic', FOLLOW_UP_TOPICS],
    ['follow_ups', 'status', FOLLOW_UP_STATUSES],
    ['points_ledger', 'kind', AWARD_KINDS],
  ] as const)('%s.%s allows exactly what the app offers', async (table, column, appList) => {
    expect(await allowedBy(table, column)).toEqual([...appList].sort())
  })

  it('accepts a weekly roster made of any of the app’s shift types, and no other word', async () => {
    const driver = await db.createDriver()
    const save = (pattern: string[]) =>
      db.asUser(driver, (s) =>
        s.run(
          `insert into public.driver_settings (user_id, roster) values ($1, jsonb_build_object('pattern', $2::jsonb))
           on conflict (user_id) do update set roster = excluded.roster`,
          [driver, JSON.stringify(pattern)],
        ),
      )
    for (const shift of SHIFT_TYPES) expect(await save(Array.from({ length: 7 }, () => shift)), shift).toBe(1)
    await expect(save(['day', 'day', 'day', 'day', 'day', 'off', 'holiday'])).rejects.toThrow(/roster_shape/)
  })
})

describe('someone who is not signed in', () => {
  it('cannot read or write any table', async () => {
    const victim = await db.createDriver()
    for (const t of TABLES) {
      await expect(db.asAnon((s) => s.query(`select * from public.${t.name} limit 1`)), `read ${t.name}`).rejects.toThrow(DENIED)
      await expect(db.asAnon((s) => s.run(t.insertAs, [victim, today])), `insert ${t.name}`).rejects.toThrow(DENIED)
      await expect(db.asAnon((s) => s.run(`update public.${t.name} set ${t.tamper}`)), `update ${t.name}`).rejects.toThrow(DENIED)
      await expect(db.asAnon((s) => s.run(`delete from public.${t.name}`)), `delete ${t.name}`).rejects.toThrow(DENIED)
    }
  })

  it('cannot call any of the app functions', async () => {
    const victim = await db.createDriver()
    const calls = [
      `select public.redeem_access_code('anything-at-all')`,
      `select public.export_my_data()`,
      `select public.delete_my_account()`,
      `select public.ai_take_quota('${victim}', 30)`,
      `select public.admin_upsert_access_code('sneaky-code-123', 'driver', '', 5, null)`,
      `select private.has_role('driver')`,
      `select private.points_rules()`,
    ]
    for (const sql of calls) await expect(db.asAnon((s) => s.query(sql)), sql).rejects.toThrow(DENIED)
  })
})

describe('one driver can never touch another driver’s rows', () => {
  let alice: string
  let bob: string
  let coach: string
  /** A real driver who has agreed to everything needed, but has saved nothing yet. */
  let mallory: string

  beforeAll(async () => {
    alice = await db.createDriver('Alice')
    bob = await db.createDriver('Bob')
    mallory = await db.createDriver('Mallory')
    coach = await db.createUser('Coach Sam')
    await seedEverything(db, alice, coach)
    await seedEverything(db, bob, coach)
  })

  it('starts with at least one row for Alice in every table', async () => {
    const counts = await rowCounts(db, alice)
    for (const t of OWNED_TABLES) expect(counts[t.name], t.name).toBeGreaterThan(0)
  })

  for (const t of OWNED_TABLES) {
    describe(t.name, () => {
      it('Bob cannot read Alice’s rows', async () => {
        const attempt = db.asUser(bob, (s) => s.query(`select * from public.${t.name} where ${t.ownerColumn} = $1`, [alice]))
        if (t.appMay.includes('SELECT')) expect(await attempt).toEqual([])
        else await expect(attempt).rejects.toThrow(DENIED)
      })

      it('Bob only ever sees his own rows, even when he asks for everything', async () => {
        if (!t.appMay.includes('SELECT')) return
        const owners = await db.asUser(bob, (s) => s.query<{ owner: string }>(`select distinct ${t.ownerColumn} as owner from public.${t.name}`))
        expect(owners.map((r) => r.owner)).toEqual([bob])
      })

      it('Bob cannot add a row in Alice’s name', async () => {
        const before = await fingerprint(db, t, alice)
        await expect(db.asUser(bob, (s) => s.run(t.insertAs, [alice, today]))).rejects.toThrow(DENIED)
        expect(await fingerprint(db, t, alice)).toBe(before)
      })

      it('Bob cannot change Alice’s rows', async () => {
        const before = await fingerprint(db, t, alice)
        await expectBlocked(db.asUser(bob, (s) => s.run(`update public.${t.name} set ${t.tamper} where ${t.ownerColumn} = $1`, [alice])))
        // Asking for "all rows" must not reach Alice's either.
        await db.asUser(bob, (s) => s.run(`update public.${t.name} set ${t.tamper}`)).catch(() => 0)
        expect(await fingerprint(db, t, alice)).toBe(before)
      })

      it('Bob cannot hand one of his rows to Alice', async () => {
        if (!t.appMay.includes('UPDATE')) return
        await expect(
          db.asUser(bob, (s) => s.run(`update public.${t.name} set ${t.ownerColumn} = $1 where ${t.ownerColumn} = $2`, [alice, bob])),
        ).rejects.toThrow(/row-level security|duplicate key|permission denied/i)
      })

      it('Bob cannot delete Alice’s rows', async () => {
        const before = await fingerprint(db, t, alice)
        await expectBlocked(db.asUser(bob, (s) => s.run(`delete from public.${t.name} where ${t.ownerColumn} = $1`, [alice])))
        expect(await fingerprint(db, t, alice)).toBe(before)
      })

      // No "where": the request is for every row in the table. Mallory owns none of these
      // rows, so anything that moves or disappears would have been somebody else's.
      it('Mallory cannot grab or wipe other people’s rows by asking for every row at once', async () => {
        const count = () => db.admin.value(`select count(*)::int from public.${t.name} where ${t.ownerColumn} = $1`, [mallory])
        const [aliceBefore, bobBefore, hersBefore] = [await fingerprint(db, t, alice), await fingerprint(db, t, bob), await count()]
        await db.asUser(mallory, (s) => s.run(`update public.${t.name} set ${t.ownerColumn} = $1`, [mallory])).catch(() => 0)
        expect(await count()).toBe(hersBefore)
        if (hersBefore === 0) await db.asUser(mallory, (s) => s.run(`delete from public.${t.name}`)).catch(() => 0)
        expect(await fingerprint(db, t, alice)).toBe(aliceBefore)
        expect(await fingerprint(db, t, bob)).toBe(bobBefore)
      })
    })
  }

  // The phone saves rows with "add this, or replace the row that has the same id".
  // These prove that cannot be used to grab or overwrite somebody else's row.
  describe('saving a row under an id that is already used', () => {
    const SAVE_OVER: Record<string, string> = {
      routine_done: `insert into public.routine_done (id, user_id, local_date, routine_id) values ($1, $2, $3::date, 'cab-stretch')
         on conflict (id) do update set user_id = excluded.user_id, routine_id = excluded.routine_id, deleted = true`,
      body_entries: `insert into public.body_entries (id, user_id, measure, local_date, taken_at, systolic, diastolic)
         values ($1, $2, 'bp', $3::date, now(), 200, 120)
         on conflict (id) do update set user_id = excluded.user_id, systolic = excluded.systolic, diastolic = excluded.diastolic`,
      ausdrisk_results: `insert into public.ausdrisk_results (id, user_id, local_date, score, band, content_version)
         values ($1, $2, $3::date, 30, 'high', 'v1')
         on conflict (id) do update set user_id = excluded.user_id, score = excluded.score, band = excluded.band`,
      snore_checks: `insert into public.snore_checks (id, user_id, local_date, outcome, content_version)
         values ($1, $2, $3::date, 'drowsy', 'v1')
         on conflict (id) do update set user_id = excluded.user_id, outcome = excluded.outcome`,
      follow_ups: `insert into public.follow_ups (id, user_id, topic, raised_on, status, status_on)
         values ($1, $2, 'bp', $3::date, 'dropped', $3::date)
         on conflict (id) do update set user_id = excluded.user_id, status = excluded.status`,
    }
    const spec = (name: string) => OWNED_TABLES.find((t) => t.name === name)!
    const aliceRowId = (table: string, where = '') =>
      db.admin.value<string>(`select id from public.${table} where ${spec(table).ownerColumn} = $1 ${where} limit 1`, [alice])

    for (const [table, saveOver] of Object.entries(SAVE_OVER)) {
      it(`Bob cannot take over one of Alice’s ${table} rows`, async () => {
        const id = await aliceRowId(table)
        const [aliceBefore, bobBefore] = [await fingerprint(db, spec(table), alice), await fingerprint(db, spec(table), bob)]
        await expect(db.asUser(bob, (s) => s.run(saveOver, [id, bob, today]))).rejects.toThrow(DENIED)
        expect(await fingerprint(db, spec(table), alice)).toBe(aliceBefore)
        expect(await fingerprint(db, spec(table), bob)).toBe(bobBefore)
      })
    }

    it('Bob cannot overwrite one of Alice’s consent records', async () => {
      const id = await aliceRowId('consents')
      const [aliceBefore, bobBefore] = [await fingerprint(db, spec('consents'), alice), await fingerprint(db, spec('consents'), bob)]
      const forged = `insert into public.consents (id, user_id, kind, granted, wording_version) values ($1, $2, 'core', false, 'forged')`
      // "Keep the one that is there" quietly does nothing...
      expect(await db.asUser(bob, (s) => s.run(`${forged} on conflict (id) do nothing`, [id, bob]))).toBe(0)
      // ...and "replace the one that is there" is refused.
      await expect(
        db.asUser(bob, (s) => s.run(`${forged} on conflict (id) do update set granted = excluded.granted`, [id, bob])),
      ).rejects.toThrow(DENIED)
      expect(await fingerprint(db, spec('consents'), alice)).toBe(aliceBefore)
      expect(await fingerprint(db, spec('consents'), bob)).toBe(bobBefore)
    })

    it('Bob cannot overwrite one of Alice’s chat messages, or mark it as read', async () => {
      const id = await aliceRowId('coach_messages', `and sender = 'coach'`)
      const [aliceBefore, bobBefore] = [
        await fingerprint(db, spec('coach_messages'), alice),
        await fingerprint(db, spec('coach_messages'), bob),
      ]
      const forged = `insert into public.coach_messages (id, driver_id, sender, sender_id, body) values ($1, $2, 'driver', $2, 'forged')`
      expect(await db.asUser(bob, (s) => s.run(`${forged} on conflict (id) do nothing`, [id, bob]))).toBe(0)
      for (const change of ['body = excluded.body', 'driver_id = excluded.driver_id', 'read_at = now()']) {
        await expect(
          db.asUser(bob, (s) => s.run(`${forged} on conflict (id) do update set ${change}`, [id, bob])),
          change,
        ).rejects.toThrow(DENIED)
      }
      expect(await fingerprint(db, spec('coach_messages'), alice)).toBe(aliceBefore)
      expect(await fingerprint(db, spec('coach_messages'), bob)).toBe(bobBefore)
    })

    it('sending your own consent or chat message twice is harmless: the first copy is kept', async () => {
      const [consentId, messageId] = [randomUUID(), randomUUID()]
      const consent = `insert into public.consents (id, user_id, kind, granted, wording_version)
         values ($1, $2, 'coach_body', $3, 'v1') on conflict (id) do nothing`
      expect(await db.asUser(bob, (s) => s.run(consent, [consentId, bob, true]))).toBe(1)
      expect(await db.asUser(bob, (s) => s.run(consent, [consentId, bob, true]))).toBe(0)
      expect(await db.asUser(bob, (s) => s.run(consent, [consentId, bob, false]))).toBe(0)
      expect(await db.admin.query(`select granted from public.consents where id = $1`, [consentId])).toEqual([{ granted: true }])

      const message = `insert into public.coach_messages (id, driver_id, sender, sender_id, body)
         values ($1, $2, 'driver', $2, $3) on conflict (id) do nothing`
      expect(await db.asUser(bob, (s) => s.run(message, [messageId, bob, 'first copy']))).toBe(1)
      expect(await db.asUser(bob, (s) => s.run(message, [messageId, bob, 'first copy']))).toBe(0)
      expect(await db.asUser(bob, (s) => s.run(message, [messageId, bob, 'changed copy']))).toBe(0)
      expect(await db.admin.query(`select body from public.coach_messages where id = $1`, [messageId])).toEqual([{ body: 'first copy' }])
    })
  })

  it('Bob cannot see access codes at all', async () => {
    await expect(db.asUser(bob, (s) => s.query(`select * from public.access_codes`))).rejects.toThrow(DENIED)
  })

  it('Bob cannot read Alice’s data through the download function', async () => {
    const mine = await db.asUser(bob, (s) => s.value<Record<string, unknown>>(`select public.export_my_data()`))
    expect(JSON.stringify(mine)).not.toContain(alice)
    expect(JSON.stringify(mine)).toContain(bob)
  })
})

describe('health information needs the driver role and a current "yes" to the core consent', () => {
  it('refuses someone who signed up but never used an access code', async () => {
    const user = await db.createUser()
    await db.grantConsent(user, 'core', true)
    for (const t of HEALTH_TABLES) {
      await expect(db.asUser(user, (s) => s.run(HEALTH_INSERTS[t.name]!, [user, today])), t.name).rejects.toThrow(DENIED)
    }
    await expect(
      db.asUser(user, (s) =>
        s.run(`insert into public.coach_messages (id, driver_id, sender, sender_id, body) values (gen_random_uuid(), $1, 'driver', $1, 'hi')`, [user]),
      ),
    ).rejects.toThrow(DENIED)
  })

  it('refuses a driver who has not agreed yet', async () => {
    const driver = await db.createDriverWithoutConsent()
    for (const t of HEALTH_TABLES) {
      await expect(db.asUser(driver, (s) => s.run(HEALTH_INSERTS[t.name]!, [driver, today])), t.name).rejects.toThrow(DENIED)
    }
  })

  it('does not count agreeing to something else (for example the AI coach) as the core consent', async () => {
    const driver = await db.createDriverWithoutConsent()
    await db.grantConsent(driver, 'ai_basic', true)
    await db.grantConsent(driver, 'coach_body', true)
    await expect(db.asUser(driver, (s) => s.run(HEALTH_INSERTS.checkins!, [driver, today]))).rejects.toThrow(DENIED)
  })

  it('allows a driver who has agreed, then stops the moment they withdraw, and starts again if they agree again', async () => {
    const driver = await db.createDriver()
    const coach = await db.createUser()
    await seedEverything(db, driver, coach)
    const before = await rowCounts(db, driver)
    for (const t of HEALTH_TABLES) expect(before[t.name], t.name).toBe(1)

    // Withdraw.
    await db.grantConsent(driver, 'core', false)
    for (const t of HEALTH_TABLES) {
      await expect(db.asUser(driver, (s) => s.run(HEALTH_INSERTS[t.name]!, [driver, today])), `insert ${t.name}`).rejects.toThrow()
      await expect(db.asUser(driver, (s) => s.run(HEALTH_UPDATES[t.name]!, [driver])), `update ${t.name}`).rejects.toThrow(DENIED)
    }
    await expect(
      db.asUser(driver, (s) =>
        s.run(`insert into public.coach_messages (id, driver_id, sender, sender_id, body) values (gen_random_uuid(), $1, 'driver', $1, 'hi')`, [driver]),
      ),
    ).rejects.toThrow(DENIED)
    expect(await rowCounts(db, driver)).toEqual({ ...before, consents: before.consents! + 1 })

    // Still allowed after withdrawing: read, download, delete.
    for (const t of HEALTH_TABLES) {
      const rows = await db.asUser(driver, (s) => s.query(`select * from public.${t.name}`))
      expect(rows.length, `read ${t.name}`).toBe(1)
    }
    const exported = await db.asUser(driver, (s) => s.value<Record<string, unknown[]>>(`select public.export_my_data()`))
    expect(exported.body_entries).toHaveLength(1)
    expect(await db.asUser(driver, (s) => s.run(`delete from public.body_entries where user_id = $1`, [driver]))).toBe(1)
    expect(await db.asUser(driver, (s) => s.run(`delete from public.checkins where user_id = $1`, [driver]))).toBe(1)

    // Agree again.
    await db.grantConsent(driver, 'core', true)
    expect(await db.asUser(driver, (s) => s.run(HEALTH_INSERTS.checkins!, [driver, today]))).toBe(1)
    expect(await db.asUser(driver, (s) => s.run(HEALTH_UPDATES.shift_days!, [driver]))).toBe(1)
  })

  it('goes by the newest choice the database received, even if a phone clock is wrong', async () => {
    const driver = await db.createDriver()
    // A "yes" that claims to be from next year (a phone with a wrong clock)...
    await db.asUser(driver, (s) =>
      s.run(
        `insert into public.consents (id, user_id, kind, granted, wording_version, created_at)
         values (gen_random_uuid(), $1, 'core', true, 'test-1', now() + interval '1 year')`,
        [driver],
      ),
    )
    // ...must not outrank a "no" that arrives afterwards with the right time.
    await db.grantConsent(driver, 'core', false)
    await expect(db.asUser(driver, (s) => s.run(HEALTH_INSERTS.checkins!, [driver, today]))).rejects.toThrow(DENIED)

    // Several choices sent in one go are taken in the order they were sent.
    await db.asUser(driver, (s) =>
      s.run(
        `insert into public.consents (id, user_id, kind, granted, wording_version) values
           (gen_random_uuid(), $1, 'core', false, 'test-1'),
           (gen_random_uuid(), $1, 'core', true, 'test-1'),
           (gen_random_uuid(), $1, 'core', false, 'test-1'),
           (gen_random_uuid(), $1, 'core', true, 'test-1')`,
        [driver],
      ),
    )
    expect(await db.asUser(driver, (s) => s.run(HEALTH_INSERTS.checkins!, [driver, today]))).toBe(1)
    const times = await db.admin.query<{ n: number; d: number }>(
      `select count(*)::int as n, count(distinct created_at)::int as d from public.consents where user_id = $1`,
      [driver],
    )
    expect(times[0]!.d).toBe(times[0]!.n)
  })

  it('keeps both times for each consent: what the phone said and when the database recorded it', async () => {
    const driver = await db.createUser()
    await db.asUser(driver, (s) =>
      s.run(
        `insert into public.consents (id, user_id, kind, granted, wording_version, created_at)
         values (gen_random_uuid(), $1, 'core', true, 'test-1', '2026-01-02T03:04:05Z')`,
        [driver],
      ),
    )
    const row = await db.admin.query<{ phone: string; recent: boolean }>(
      `select to_char(client_created_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS') as phone,
              created_at > now() - interval '1 minute' as recent
       from public.consents where user_id = $1`,
      [driver],
    )
    expect(row).toEqual([{ phone: '2026-01-02T03:04:05', recent: true }])
  })
})

describe('permanent records', () => {
  let driver: string
  let coach: string

  beforeAll(async () => {
    driver = await db.createDriver()
    coach = await db.createUser()
    await seedEverything(db, driver, coach)
  })

  it('a driver cannot add, change or remove lines in their own points ledger', async () => {
    const t = TABLES.find((x) => x.name === 'points_ledger')!
    const before = await fingerprint(db, t, driver)
    await expect(db.asUser(driver, (s) => s.run(t.insertAs, [driver, today]))).rejects.toThrow(DENIED)
    await expect(db.asUser(driver, (s) => s.run(`update public.points_ledger set points = 99999 where user_id = $1`, [driver]))).rejects.toThrow(DENIED)
    await expect(db.asUser(driver, (s) => s.run(`delete from public.points_ledger where user_id = $1`, [driver]))).rejects.toThrow(DENIED)
    expect(await fingerprint(db, t, driver)).toBe(before)
  })

  it('even our own server code cannot change or remove ledger lines or consent records', async () => {
    for (const table of ['points_ledger', 'consents']) {
      const t = TABLES.find((x) => x.name === table)!
      const before = await fingerprint(db, t, driver)
      await expect(db.asService((s) => s.run(`update public.${table} set ${t.tamper} where user_id = $1`, [driver])), table).rejects.toThrow(PERMANENT)
      await expect(db.asService((s) => s.run(`delete from public.${table} where user_id = $1`, [driver])), table).rejects.toThrow(PERMANENT)
      await expect(db.asService((s) => s.run(`truncate public.${table}`)), table).rejects.toThrow(PERMANENT)
      expect(await fingerprint(db, t, driver)).toBe(before)
    }
  })

  it('a driver cannot change or remove their own consent records, only add new ones', async () => {
    await expect(db.asUser(driver, (s) => s.run(`update public.consents set granted = false where user_id = $1`, [driver]))).rejects.toThrow(DENIED)
    await expect(db.asUser(driver, (s) => s.run(`delete from public.consents where user_id = $1`, [driver]))).rejects.toThrow(DENIED)
    await db.grantConsent(driver, 'ai_basic', true)
    await db.grantConsent(driver, 'ai_basic', false)
    const history = await db.asUser(driver, (s) =>
      s.query<{ granted: boolean }>(`select granted from public.consents where kind = 'ai_basic' order by created_at`),
    )
    expect(history.map((h) => h.granted)).toEqual([true, false])
  })

  it('refuses a consent of an unknown kind', async () => {
    await expect(
      db.asUser(driver, (s) =>
        s.run(`insert into public.consents (id, user_id, kind, granted, wording_version) values (gen_random_uuid(), $1, 'sell_my_data', true, 'x')`, [driver]),
      ),
    ).rejects.toThrow(/check constraint/i)
  })

  it('nobody can give themselves a role', async () => {
    const user = await db.createUser()
    await expect(db.asUser(user, (s) => s.run(`insert into public.user_roles (user_id, role) values ($1, 'driver')`, [user]))).rejects.toThrow(DENIED)
    await expect(db.asUser(driver, (s) => s.run(`insert into public.user_roles (user_id, role) values ($1, 'admin')`, [driver]))).rejects.toThrow(DENIED)
    await expect(db.asUser(driver, (s) => s.run(`update public.user_roles set role = 'admin' where user_id = $1`, [driver]))).rejects.toThrow(DENIED)
    expect(await db.asUser(driver, (s) => s.query(`select role from public.user_roles`))).toEqual([{ role: 'driver' }])
  })
})

describe('coach chat and AI chat (driver side)', () => {
  let driver: string
  let other: string
  let coach: string

  beforeAll(async () => {
    driver = await db.createDriver()
    other = await db.createDriver()
    coach = await db.createUser()
    await seedEverything(db, driver, coach)
    await seedEverything(db, other, coach)
  })

  it('a driver can only send coach messages as themselves, in their own thread', async () => {
    const send = (driverId: string, sender: string, senderId: string) =>
      db.asUser(driver, (s) =>
        s.run(`insert into public.coach_messages (id, driver_id, sender, sender_id, body) values (gen_random_uuid(), $1, $2, $3, 'test')`, [
          driverId,
          sender,
          senderId,
        ]),
      )
    expect(await send(driver, 'driver', driver)).toBe(1)
    await expect(send(driver, 'coach', driver), 'pretend to be the coach').rejects.toThrow(DENIED)
    await expect(send(driver, 'coach', coach), 'pretend to be the coach').rejects.toThrow(DENIED)
    await expect(send(driver, 'driver', other), 'use someone else as sender').rejects.toThrow(DENIED)
    await expect(send(other, 'driver', driver), 'write in someone else’s thread').rejects.toThrow(DENIED)
  })

  it('the database, not the phone, sets when a message was sent, and it starts unread', async () => {
    await db.asUser(driver, (s) =>
      s.run(
        `insert into public.coach_messages (id, driver_id, sender, sender_id, body, created_at, read_at)
         values (gen_random_uuid(), $1, 'driver', $1, 'backdated', '2020-01-01T00:00:00Z', '2020-01-01T00:00:00Z')`,
        [driver],
      ),
    )
    const row = await db.admin.query<{ recent: boolean; read_at: string | null }>(
      `select created_at > now() - interval '1 minute' as recent, read_at
       from public.coach_messages where driver_id = $1 and body = 'backdated'`,
      [driver],
    )
    expect(row).toEqual([{ recent: true, read_at: null }])
  })

  it('keeps messages that are saved together in the order they were written', async () => {
    // A driver's phone comes back into signal and sends three waiting messages in one go.
    await db.asUser(driver, (s) =>
      s.run(
        `insert into public.coach_messages (id, driver_id, sender, sender_id, body)
         select gen_random_uuid(), $1, 'driver', $1, b
         from unnest(array['in order 1', 'in order 2', 'in order 3']) with ordinality as t (b, n)
         order by n`,
        [driver],
      ),
    )
    const sent = await db.asUser(driver, (s) =>
      s.query<{ body: string; at: string }>(
        `select body, created_at::text as at from public.coach_messages where body like 'in order %' order by created_at`,
      ),
    )
    expect(sent.map((r) => r.body)).toEqual(['in order 1', 'in order 2', 'in order 3'])
    expect(new Set(sent.map((r) => r.at)).size).toBe(3)

    // The same for the AI chat, which our server saves as "question, then answer".
    const other = await db.createDriver()
    await db.asService((s) =>
      s.run(
        `insert into public.ai_messages (user_id, role, body)
         select $1, r, b from unnest(array['user', 'assistant'], array['Question', 'Answer']) with ordinality as t (r, b, n)
         order by n`,
        [other],
      ),
    )
    const chat = await db.asUser(other, (s) =>
      s.query<{ role: string; at: string }>(`select role, created_at::text as at from public.ai_messages order by created_at`),
    )
    expect(chat.map((r) => r.role)).toEqual(['user', 'assistant'])
    expect(new Set(chat.map((r) => r.at)).size).toBe(2)
  })

  it('a driver can mark a coach message as read, and change nothing else', async () => {
    expect(
      await db.asUser(driver, (s) => s.run(`update public.coach_messages set read_at = now() where driver_id = $1 and sender = 'coach'`, [driver])),
    ).toBe(1)
    await expect(db.asUser(driver, (s) => s.run(`update public.coach_messages set body = 'edited' where driver_id = $1`, [driver]))).rejects.toThrow(DENIED)
    await expect(db.asUser(driver, (s) => s.run(`update public.coach_messages set sender = 'coach' where driver_id = $1`, [driver]))).rejects.toThrow(DENIED)
    // Their own messages' "read" mark belongs to the coach, not to them.
    expect(
      await db.asUser(driver, (s) => s.run(`update public.coach_messages set read_at = now() where driver_id = $1 and sender = 'driver'`, [driver])),
    ).toBe(0)
    await expect(db.asUser(driver, (s) => s.run(`delete from public.coach_messages where driver_id = $1`, [driver]))).rejects.toThrow(DENIED)
  })

  it('a coach account has no access to any thread yet (that arrives in Phase 2, with consent)', async () => {
    expect(await db.asUser(coach, (s) => s.query(`select * from public.coach_messages`))).toEqual([])
  })

  it('a driver can read and delete their own AI chat, but only the server can add to it', async () => {
    expect(await db.asUser(driver, (s) => s.query(`select role from public.ai_messages order by created_at, role desc`))).toHaveLength(2)
    await expect(
      db.asUser(driver, (s) => s.run(`insert into public.ai_messages (user_id, role, body) values ($1, 'assistant', 'fake reply')`, [driver])),
    ).rejects.toThrow(DENIED)
    await expect(db.asUser(driver, (s) => s.run(`update public.ai_messages set body = 'edited' where user_id = $1`, [driver]))).rejects.toThrow(DENIED)
    expect(await db.asUser(driver, (s) => s.run(`delete from public.ai_messages`))).toBe(2)
    expect(Number(await db.admin.value(`select count(*) from public.ai_messages where user_id = $1`, [other]))).toBe(2)
  })

  it('the daily AI limit counts up and then says no; the app cannot see or reset the counter', async () => {
    const user = await db.createDriver()
    const take = () => db.asService((s) => s.value<boolean>(`select public.ai_take_quota($1, 3)`, [user]))
    expect([await take(), await take(), await take(), await take(), await take()]).toEqual([true, true, true, false, false])
    await expect(db.asUser(user, (s) => s.query(`select * from public.ai_usage`))).rejects.toThrow(DENIED)
    await expect(db.asUser(user, (s) => s.run(`delete from public.ai_usage`))).rejects.toThrow(DENIED)
    await expect(db.asUser(user, (s) => s.query(`select public.ai_take_quota($1, 1000000)`, [user]))).rejects.toThrow(DENIED)
  })
})

describe('profiles', () => {
  it('gives every new account a profile, with a tidy display name', async () => {
    const user = await db.createUser('   Dazza\n\tfrom Dubbo with a very, very long name that goes on   ')
    const rows = await db.asUser(user, (s) => s.query<{ display_name: string; locale: string }>(`select display_name, locale from public.profiles`))
    expect(rows).toHaveLength(1)
    expect(rows[0]!.locale).toBe('en-AU')
    expect(rows[0]!.display_name.length).toBeLessThanOrEqual(40)
    expect(rows[0]!.display_name.startsWith('Dazzafrom Dubbo')).toBe(true)
  })

  it('never lets the profile row get in the way of signing up, and the app can add the row later', async () => {
    const id = randomUUID()
    await db.admin.run('begin')
    try {
      // Break the profiles table on purpose, for this one moment only.
      await db.admin.run(`alter table public.profiles add constraint zz_always_fails check (false) not valid`)
      await db.admin.run(`insert into auth.users (id, email) values ($1, $2)`, [id, `${id}@example.test`])
      expect(Number(await db.admin.value(`select count(*) from auth.users where id = $1`, [id]))).toBe(1)
      expect(Number(await db.admin.value(`select count(*) from public.profiles where user_id = $1`, [id]))).toBe(0)
    } finally {
      await db.admin.run('rollback')
    }

    // An account that somehow has no profile row: the app's normal "save my profile" creates it.
    const user = await db.createUser('Gone')
    await db.admin.run(`delete from public.profiles where user_id = $1`, [user])
    const save = `insert into public.profiles (user_id, display_name) values ($1, 'Back again')
       on conflict (user_id) do update set display_name = excluded.display_name`
    expect(await db.asUser(user, (s) => s.run(save, [user]))).toBe(1)
    expect(await db.asUser(user, (s) => s.run(save, [user]))).toBe(1)
    expect(await db.asUser(user, (s) => s.query(`select display_name from public.profiles`))).toEqual([{ display_name: 'Back again' }])
  })

  it('lets a person change their own name and language, and see nobody else’s profile', async () => {
    const me = await db.createUser('Me')
    await db.createUser('Someone else')
    expect(await db.asUser(me, (s) => s.run(`update public.profiles set display_name = 'Macca', locale = 'en-AU'`))).toBe(1)
    expect(await db.asUser(me, (s) => s.query(`select display_name from public.profiles`))).toEqual([{ display_name: 'Macca' }])
  })

  it('sets "last changed" itself, whatever the phone sends', async () => {
    const me = await db.createUser('Me')
    await db.asUser(me, (s) => s.run(`update public.profiles set display_name = 'New', updated_at = '2001-01-01', created_at = '2001-01-01'`))
    const row = await db.admin.query<{ fresh: boolean; kept: boolean }>(
      `select updated_at > now() - interval '1 minute' as fresh, created_at > now() - interval '1 hour' as kept from public.profiles where user_id = $1`,
      [me],
    )
    expect(row).toEqual([{ fresh: true, kept: true }])
  })
})

describe('sanity limits on what can be saved', () => {
  let driver: string
  const body = (cols: string, vals: string) =>
    db.asUser(driver, (s) =>
      s.run(`insert into public.body_entries (id, user_id, local_date, taken_at, ${cols}) values (gen_random_uuid(), $1, $2::date, now(), ${vals})`, [driver, today]),
    )

  beforeAll(async () => {
    driver = await db.createDriver()
  })

  it('refuses body check entries that are missing their numbers or are wildly out of range', async () => {
    const bad = /check constraint/i
    await expect(body('measure', `'bp'`)).rejects.toThrow(bad)
    await expect(body('measure, systolic', `'bp', 120`)).rejects.toThrow(bad)
    await expect(body('measure, systolic, diastolic', `'bp', 400, 80`)).rejects.toThrow(bad)
    await expect(body('measure, systolic, diastolic, value', `'bp', 120, 80, 5`)).rejects.toThrow(bad)
    await expect(body('measure', `'waist'`)).rejects.toThrow(bad)
    await expect(body('measure, value', `'waist', 5`)).rejects.toThrow(bad)
    await expect(body('measure, value', `'weight', 900`)).rejects.toThrow(bad)
    await expect(body('measure, value', `'sleep', 30`)).rejects.toThrow(bad)
    await expect(body('measure, value, systolic', `'sleep', 7, 120`)).rejects.toThrow(bad)
    await expect(body('measure, value', `'pulse', 60`)).rejects.toThrow(bad)
    expect(await body('measure, systolic, diastolic', `'bp', 128, 82`)).toBe(1)
    expect(await body('measure, value', `'waist', 101.5`)).toBe(1)
    expect(await body('measure, value', `'weight', 96.4`)).toBe(1)
    expect(await body('measure, value', `'sleep', 6.5`)).toBe(1)
  })

  it('lets a deleted body entry be blanked (numbers removed)', async () => {
    const changed = await db.asUser(driver, (s) =>
      s.run(`update public.body_entries set deleted = true, systolic = null, diastolic = null, value = null where user_id = $1`, [driver]),
    )
    expect(changed).toBe(4)
  })

  it('checks the roster, ids and other shapes', async () => {
    const settings = (cols: string, vals: string) =>
      db.asUser(driver, async (s) => {
        await s.run(`delete from public.driver_settings where user_id = $1`, [driver])
        return s.run(`insert into public.driver_settings (user_id, ${cols}) values ($1, ${vals})`, [driver])
      })
    const bad = /check constraint/i
    await expect(settings('roster', `'{"pattern":["day","day"]}'`)).rejects.toThrow(bad)
    await expect(settings('roster', `'{"pattern":["day","day","day","day","day","off","holiday"]}'`)).rejects.toThrow(bad)
    await expect(settings('roster', `'{"pattern":"day"}'`)).rejects.toThrow(bad)
    await expect(settings('roster', `'[]'`)).rejects.toThrow(bad)
    await expect(settings('height_cm', `20`)).rejects.toThrow(bad)
    await expect(settings('sex', `'other'`)).rejects.toThrow(bad)
    await expect(settings('program_id', `'Has Spaces'`)).rejects.toThrow(bad)
    await expect(settings('medical_checklist', `'{"a":1}'`)).rejects.toThrow(bad)
    expect(await settings('roster, sex, height_cm', `'{"pattern":["night","night","night","night","off","off","longhaul"]}', 'female', 165`)).toBe(1)
    expect(await settings('sex', `null`)).toBe(1)

    await expect(db.asUser(driver, (s) => s.run(`insert into public.checkins (user_id, local_date, area, value) values ($1, $2, 'eat', 4)`, [driver, today]))).rejects.toThrow(bad)
    await expect(db.asUser(driver, (s) => s.run(`insert into public.checkins (user_id, local_date, area, value) values ($1, $2, 'money', 2)`, [driver, today]))).rejects.toThrow(bad)
    await expect(db.asUser(driver, (s) => s.run(`insert into public.task_done (user_id, local_date, slot, task_id) values ($1, $2, 4, 'x')`, [driver, today]))).rejects.toThrow(bad)
    await expect(
      db.asUser(driver, (s) => s.run(`insert into public.task_done (user_id, local_date, slot, task_id) values ($1, $2, 1, $3)`, [driver, today, 'x'.repeat(65)])),
    ).rejects.toThrow(bad)
    await expect(db.asUser(driver, (s) => s.run(`insert into public.shift_days (user_id, local_date, shift) values ($1, $2, 'arvo')`, [driver, today]))).rejects.toThrow(bad)
  })
})

describe('download my data, delete my account', () => {
  it('downloads everything held about the person, and only that', async () => {
    const alice = await db.createDriver('Alice')
    const bob = await db.createDriver('Bob')
    const coach = await db.createUser('Coach')
    await seedEverything(db, alice, coach)
    await seedEverything(db, bob, coach)

    const exported = await db.asUser(alice, (s) => s.value<Record<string, unknown>>(`select public.export_my_data()`))
    const counts = await rowCounts(db, alice)
    for (const t of OWNED_TABLES) {
      const rows = exported[t.name] as Record<string, unknown>[]
      expect(Array.isArray(rows), t.name).toBe(true)
      expect(rows.length, t.name).toBe(counts[t.name])
      expect(rows.length, t.name).toBeGreaterThan(0)
      for (const row of rows) if (t.ownerColumn in row) expect(row[t.ownerColumn], t.name).toBe(alice)
    }
    expect(typeof exported.exported_at).toBe('string')
    // The sign-in account itself: the email address and when the account was made.
    expect(exported.account).toMatchObject({ id: alice, email: `${alice}@example.test` })
    expect(typeof (exported.account as Record<string, unknown>).created_at).toBe('string')
    const text = JSON.stringify(exported)
    expect(text).not.toContain(bob)
    // The access code itself (even scrambled) is not part of anyone's download.
    expect(text).not.toMatch(/code_hash|[0-9a-f]{64}/)
    // Includes the field added for waist ranges.
    expect((exported.driver_settings as Record<string, unknown>[])[0]).toMatchObject({ sex: 'male', height_cm: 181.5 })
  })

  it('lets someone with no role and no consent download and delete too', async () => {
    const user = await db.createUser('No role')
    const exported = await db.asUser(user, (s) => s.value<Record<string, unknown[]>>(`select public.export_my_data()`))
    expect(exported.profiles).toHaveLength(1)
    expect(exported.user_roles).toEqual([])
    await db.asUser(user, (s) => s.query(`select public.delete_my_account()`))
    expect(Number(await db.admin.value(`select count(*) from auth.users where id = $1`, [user]))).toBe(0)
  })

  it('deleting an account removes every row of that person and nothing of anyone else', async () => {
    const alice = await db.createDriver('Alice')
    const bob = await db.createDriver('Bob')
    const coach = await db.createUser('Coach')
    await seedEverything(db, alice, coach)
    await seedEverything(db, bob, coach)
    const bobBefore = await rowCounts(db, bob)
    const aliceBefore = await rowCounts(db, alice)
    for (const t of OWNED_TABLES) expect(aliceBefore[t.name], t.name).toBeGreaterThan(0)

    await db.asUser(alice, (s) => s.query(`select public.delete_my_account()`))

    expect(Number(await db.admin.value(`select count(*) from auth.users where id = $1`, [alice]))).toBe(0)
    const aliceAfter = await rowCounts(db, alice)
    for (const t of OWNED_TABLES) expect(aliceAfter[t.name], t.name).toBe(0)
    expect(Number(await db.admin.value(`select count(*) from public.coach_messages where sender_id = $1`, [alice]))).toBe(0)
    expect(await rowCounts(db, bob)).toEqual(bobBefore)
    expect(Number(await db.admin.value(`select count(*) from auth.users where id = $1`, [bob]))).toBe(1)

    // The old login can no longer save anything.
    await expect(db.asUser(alice, (s) => s.run(HEALTH_INSERTS.checkins!, [alice, today]))).rejects.toThrow()
  })

  it('removing an account from the admin side (as Supabase Auth does) clears the rows too', async () => {
    const carol = await db.createDriver('Carol')
    const coach = await db.createUser('Coach')
    await seedEverything(db, carol, coach)
    await db.admin.run(`delete from auth.users where id = $1`, [carol])
    const after = await rowCounts(db, carol)
    for (const t of OWNED_TABLES) expect(after[t.name], t.name).toBe(0)
  })

  it('removing a coach account keeps the driver’s thread but forgets who the coach was', async () => {
    const driver = await db.createDriver('Driver')
    const coach = await db.createUser('Coach')
    await seedEverything(db, driver, coach)
    await db.admin.run(`delete from auth.users where id = $1`, [coach])
    const rows = await db.admin.query<{ sender: string; sender_id: string | null }>(
      `select sender, sender_id from public.coach_messages where driver_id = $1 and sender = 'coach'`,
      [driver],
    )
    expect(rows).toEqual([{ sender: 'coach', sender_id: null }])
  })

  it('one person cannot delete another person’s account', async () => {
    const alice = await db.createDriver('Alice')
    const bob = await db.createDriver('Bob')
    await db.asUser(bob, (s) => s.query(`select public.delete_my_account()`))
    expect(Number(await db.admin.value(`select count(*) from auth.users where id = $1`, [alice]))).toBe(1)
    await expect(db.asUser(alice, (s) => s.run(`delete from auth.users where id = $1`, [alice]))).rejects.toThrow(DENIED)
  })
})
