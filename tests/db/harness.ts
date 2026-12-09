/**
 * Test helper: a real Postgres database to try the privacy and points rules against.
 *
 * NORMAL USE (nothing to install): the database lives in memory for the length of a
 * test file (PGlite). It loads a small stand-in for Supabase (supabase-shim.sql), then
 * every migration in supabase/migrations in name order, exactly as Supabase would.
 * Tests then act as different people (not signed in, driver A, driver B, our own
 * server) and check what each one can and cannot do.
 *
 * OPTIONAL, for extra confidence, the same tests can run against a real server:
 *
 *   TRUCKIE_TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:5432/postgres
 *       A plain local Postgres. Each test file gets its own throwaway database,
 *       loaded with the stand-in and the migrations, and dropped afterwards.
 *
 *   TRUCKIE_TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
 *   TRUCKIE_TEST_DATABASE_MODE=supabase
 *       A local Supabase stack started with `supabase start` (migrations already
 *       applied by the Supabase tool). Used as it is: the real roles, the real
 *       sign-in tables, the real defaults. Made-up test accounts are left behind,
 *       so only ever point this at a throwaway local stack.
 *
 * As a safety catch, a server that is not on this machine is refused.
 */
import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'

export const MIGRATIONS_DIR = fileURLToPath(new URL('../../supabase/migrations/', import.meta.url))
const SHIM_FILE = fileURLToPath(new URL('./supabase-shim.sql', import.meta.url))

export type Row = Record<string, unknown>

/** Runs SQL as whoever the surrounding helper says we are. */
export interface Session {
  /** Returns the rows. */
  query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]>
  /** Returns how many rows were changed. */
  run(sql: string, params?: unknown[]): Promise<number>
  /** Returns the first column of the first row. */
  value<T = unknown>(sql: string, params?: unknown[]): Promise<T>
}

/** The little that the tests need from a database connection. */
interface Connection {
  query(sql: string, params: unknown[]): Promise<{ rows: Row[]; affected: number }>
  /** Runs one or more statements with no parameters. */
  exec(sql: string): Promise<void>
  close(): Promise<void>
}

export function migrationFiles(): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort()
}

/** A different access code for every test file run, so runs never use each other's codes up. */
export const TEST_ACCESS_CODE = `test-code-${randomUUID()}`

/** True when the tests were pointed at a running local Supabase stack (see the top of this file). */
export const USES_REAL_SUPABASE =
  Boolean(process.env.TRUCKIE_TEST_DATABASE_URL) && process.env.TRUCKIE_TEST_DATABASE_MODE === 'supabase'

/** Errors Postgres gives when a lock (a privilege or a row-level rule) says no. */
export const DENIED = /permission denied|row-level security|violates row-level security/i

async function openInMemory(): Promise<Connection> {
  const pg = new PGlite()
  return {
    async query(sql, params) {
      const res = await pg.query<Row>(sql, params)
      return { rows: res.rows, affected: res.affectedRows ?? 0 }
    },
    async exec(sql) {
      await pg.exec(sql)
    },
    async close() {
      await pg.close()
    },
  }
}

/** The same server address, pointing at another database on it. */
function withDatabase(url: string, database: string): string {
  const address = new URL(url)
  address.pathname = `/${database}`
  return address.toString()
}

async function openServer(url: string): Promise<Connection> {
  const { default: pg } = await import('pg')
  // Whole numbers and decimals come back as numbers, as they do from the in-memory database.
  const types = {
    getTypeParser: (oid: number, format?: 'text' | 'binary') => {
      if (oid === 20 || oid === 1700) return (value: string) => Number(value)
      return pg.types.getTypeParser(oid, format as 'text')
    },
  }
  const client = new pg.Client({ connectionString: url, types: types as never })
  await client.connect()
  return {
    async query(sql, params) {
      const res = await client.query(sql, params)
      return { rows: (res.rows ?? []) as Row[], affected: res.rowCount ?? 0 }
    },
    async exec(sql) {
      await client.query(sql)
    },
    async close() {
      await client.end()
    },
  }
}

function assertLocal(url: string): void {
  const host = new URL(url).hostname
  if (!['127.0.0.1', 'localhost', '::1', '[::1]'].includes(host)) {
    throw new Error(`Refusing to run the database tests against "${host}". They are only for a throwaway database on this machine.`)
  }
}

/**
 * Supabase projects come in two kinds. In the older kind every new table starts wide
 * open to the app until a migration locks it; in the newer kind new tables start closed.
 * The stand-in copies the open kind (the risky one). This turns it into the closed kind.
 */
const NEW_TABLES_START_CLOSED = `
  alter default privileges for role app_owner in schema public revoke all on tables from anon, authenticated, service_role;
  alter default privileges for role app_owner in schema public revoke all on functions from anon, authenticated, service_role;
  alter default privileges for role app_owner in schema public revoke all on sequences from anon, authenticated, service_role;
`

async function loadShimAndMigrations(conn: Connection, newTablesStartOpen: boolean): Promise<void> {
  await conn.exec(readFileSync(SHIM_FILE, 'utf8'))
  if (!newTablesStartOpen) await conn.exec(NEW_TABLES_START_CLOSED)
  // Migrations run as the non-superuser owner role, as they do on Supabase.
  await conn.exec('set role app_owner')
  for (const file of migrationFiles()) {
    try {
      await conn.exec(readFileSync(MIGRATIONS_DIR + file, 'utf8'))
    } catch (err) {
      throw new Error(`Migration ${file} failed: ${(err as Error).message}`, { cause: err })
    }
  }
  await conn.exec('reset role')
}

function sessionOn(conn: Connection): Session {
  return {
    async query<T extends Row = Row>(sql: string, params: unknown[] = []) {
      return (await conn.query(sql, params)).rows as T[]
    },
    async run(sql: string, params: unknown[] = []) {
      return (await conn.query(sql, params)).affected
    },
    async value<T = unknown>(sql: string, params: unknown[] = []) {
      const first = (await conn.query(sql, params)).rows[0]
      if (!first) throw new Error(`No rows returned by: ${sql}`)
      return Object.values(first)[0] as T
    },
  }
}

export class TestDb {
  private constructor(
    private readonly conn: Connection,
    private readonly cleanUp: () => Promise<void>,
  ) {}

  /** Full access, for setting things up and for looking at what really happened. */
  get admin(): Session {
    return sessionOn(this.conn)
  }

  /**
   * Builds a fresh database. `newTablesStartOpen: false` builds the other kind of
   * Supabase project (see NEW_TABLES_START_CLOSED above); the tests use it to prove the
   * locks end up the same either way.
   */
  static async create(options: { newTablesStartOpen?: boolean } = {}): Promise<TestDb> {
    const newTablesStartOpen = options.newTablesStartOpen ?? true
    const url = process.env.TRUCKIE_TEST_DATABASE_URL
    if (!url) {
      const conn = await openInMemory()
      await loadShimAndMigrations(conn, newTablesStartOpen)
      return new TestDb(conn, () => conn.close())
    }

    assertLocal(url)
    if (USES_REAL_SUPABASE) {
      if (!newTablesStartOpen) throw new Error('A running Supabase stack is used as it is; it cannot be rebuilt a second way.')
      // A local Supabase stack: everything is already there. Use it as it is.
      const conn = await openServer(url)
      return new TestDb(conn, () => conn.close())
    }

    // A plain Postgres server: a fresh throwaway database for this test file.
    const name = `truckie_test_${randomUUID().replaceAll('-', '')}`
    const server = await openServer(url)
    await server.exec(`create database ${name}`)
    try {
      const conn = await openServer(withDatabase(url, name))
      try {
        await loadShimAndMigrations(conn, newTablesStartOpen)
      } catch (err) {
        await conn.close().catch(() => undefined)
        throw err
      }
      return new TestDb(conn, async () => {
        await conn.close()
        await server.exec(`drop database if exists ${name} with (force)`)
        await server.close()
      })
    } catch (err) {
      await server.exec(`drop database if exists ${name} with (force)`).catch(() => undefined)
      await server.close()
      throw err
    }
  }

  async close(): Promise<void> {
    await this.cleanUp()
  }

  private async as<T>(role: string, claims: Record<string, unknown>, fn: (s: Session) => Promise<T>): Promise<T> {
    await this.conn.exec('begin')
    try {
      await this.conn.exec(`set local role ${role}`)
      await this.conn.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)])
      const result = await fn(sessionOn(this.conn))
      await this.conn.exec('commit')
      return result
    } catch (err) {
      await this.conn.exec('rollback')
      throw err
    }
  }

  /** Act as a signed-in user. Everything inside is one request: it all saves, or none of it does. */
  asUser<T>(userId: string, fn: (s: Session) => Promise<T>): Promise<T> {
    return this.as('authenticated', { sub: userId, role: 'authenticated' }, fn)
  }

  /** Act as someone who is not signed in. */
  asAnon<T>(fn: (s: Session) => Promise<T>): Promise<T> {
    return this.as('anon', { role: 'anon' }, fn)
  }

  /** Act as our own server code (the secret service key). */
  asService<T>(fn: (s: Session) => Promise<T>): Promise<T> {
    return this.as('service_role', { role: 'service_role' }, fn)
  }

  /** Creates a sign-in account (as Supabase Auth would) and returns its id. */
  async createUser(displayName = ''): Promise<string> {
    const id = randomUUID()
    await this.admin.run(
      `insert into auth.users (id, email, raw_user_meta_data, created_at)
       values ($1, $2, jsonb_build_object('display_name', $3::text), now())`,
      [id, `${id}@example.test`, displayName],
    )
    return id
  }

  async grantConsent(userId: string, kind = 'core', granted = true): Promise<void> {
    await this.asUser(userId, (s) =>
      s.run(
        `insert into public.consents (id, user_id, kind, granted, wording_version)
         values (gen_random_uuid(), $1, $2, $3, 'test-1')`,
        [userId, kind, granted],
      ),
    )
  }

  /** Makes sure an access code exists (through the same server-only function the setup workflow uses). */
  async ensureAccessCode(code: string, maxUses = 1000, expiresAt: string | null = null): Promise<void> {
    await this.asService((s) =>
      s.query(`select public.admin_upsert_access_code($1, 'driver', 'test code', $2, $3::timestamptz)`, [code, maxUses, expiresAt]),
    )
  }

  /** A signed-up user who has used an access code (so has the driver role) but has not agreed to anything yet. */
  async createDriverWithoutConsent(displayName = ''): Promise<string> {
    const userId = await this.createUser(displayName)
    await this.ensureAccessCode(TEST_ACCESS_CODE)
    const result = await this.asUser(userId, (s) => s.value<{ ok: boolean }>(`select public.redeem_access_code($1)`, [TEST_ACCESS_CODE]))
    if (!result.ok) throw new Error('Test setup: could not redeem the test access code')
    return userId
  }

  /** A driver who can use the app: has the driver role and has agreed to the core health-data consent. */
  async createDriver(displayName = ''): Promise<string> {
    const userId = await this.createDriverWithoutConsent(displayName)
    await this.grantConsent(userId, 'core', true)
    return userId
  }

  /** Today's date as the database sees it (UTC), as "YYYY-MM-DD". */
  utcToday(): Promise<string> {
    return this.admin.value<string>(`select to_char((now() at time zone 'utc')::date, 'YYYY-MM-DD')`)
  }
}
