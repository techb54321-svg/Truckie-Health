/**
 * Test helper: a stand-in for the web address in front of the database.
 *
 * On Supabase the phone never talks to the database directly. It sends requests to a web
 * address, and a program there (PostgREST) turns each request into ONE database command,
 * run as the signed-in person, so the row locks apply. This file does that same job for the
 * tests: it takes the calls the app makes (save these rows, give me my rows, run this function)
 * and runs the matching command against the test database as that person.
 *
 * It only knows the handful of calls the app really makes (src/data/supabase-backend.ts),
 * plus the few the AI coach's server function makes (supabase/functions/_shared/ai-coach-store.ts).
 * Anything else stops the test, so the app cannot quietly start using something untested.
 *
 * The same end-to-end tests can also run against a real local Supabase (see phone-sync.test.ts),
 * which is how this stand-in is kept honest.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Row, Session, TestDb } from './harness'

interface RestError {
  code?: string
  message: string
}

interface RestResult {
  data: unknown
  error: RestError | null
  status: number
}

/** The most rows the address hands back in one go (supabase/config.toml, max_rows). */
const MAX_ROWS = 1000

/** Names go straight into the command, so only plain lower-case names are accepted. */
function name(value: string): string {
  if (!/^[a-z_][a-z0-9_]*$/.test(value)) throw new Error(`The stand-in does not accept the name "${value}"`)
  return value
}

function failure(err: unknown, signedIn: boolean): RestResult {
  const e = err as { code?: string; message?: string }
  // 42501: a lock said no. PostgREST answers "403 Forbidden" for a signed-in person,
  // and "401 Unauthorized" for someone who is not signed in.
  return { data: null, error: { code: e.code, message: e.message ?? String(err) }, status: e.code === '42501' ? (signedIn ? 403 : 401) : 400 }
}

type Filter = { column: string; op: '=' | '>='; value: unknown }

class Query implements PromiseLike<RestResult> {
  private action: 'select' | 'upsert' | 'insert' | 'delete' | null = null
  private columns: string[] = []
  private filters: Filter[] = []
  private orders: string[] = []
  private from = 0
  private count: number | null = null
  private rows: Row[] = []
  private conflict: string[] = []
  private ignoreDuplicates = false

  constructor(
    private readonly shim: RestShim,
    private readonly table: string,
  ) {}

  /** On its own: read rows. After insert(): hand back the saved rows. */
  select(columns: string): this {
    if (this.action !== 'insert') this.action = 'select'
    this.columns = columns.split(',').map((c) => name(c.trim()))
    return this
  }

  insert(rows: Row[]): this {
    this.action = 'insert'
    this.rows = rows
    return this
  }

  upsert(rows: Row[], options: { onConflict: string; ignoreDuplicates?: boolean }): this {
    this.action = 'upsert'
    this.rows = rows
    this.conflict = options.onConflict.split(',').map((c) => name(c.trim()))
    this.ignoreDuplicates = options.ignoreDuplicates === true
    return this
  }

  delete(): this {
    this.action = 'delete'
    return this
  }

  eq(column: string, value: unknown): this {
    this.filters.push({ column: name(column), op: '=', value })
    return this
  }

  gte(column: string, value: unknown): this {
    this.filters.push({ column: name(column), op: '>=', value })
    return this
  }

  order(column: string, options: { ascending: boolean }): this {
    this.orders.push(`${name(column)} ${options.ascending ? 'asc' : 'desc'}`)
    return this
  }

  range(from: number, to: number): this {
    this.from = from
    this.count = to - from + 1
    return this
  }

  limit(count: number): this {
    this.count = count
    return this
  }

  then<A = RestResult, B = never>(done?: ((value: RestResult) => A | PromiseLike<A>) | null, failed?: ((reason: unknown) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    return this.run().then(done, failed)
  }

  private where(params: unknown[]): string {
    if (this.filters.length === 0) return ''
    return ` where ${this.filters.map((f) => `${f.column} ${f.op} $${params.push(f.value)}`).join(' and ')}`
  }

  private async run(): Promise<RestResult> {
    const table = `public.${name(this.table)}`
    const params: unknown[] = []
    try {
      if (this.action === 'select') {
        const limit = Math.min(this.count ?? MAX_ROWS, MAX_ROWS)
        const inner = `select ${this.columns.join(', ')} from ${table}${this.where(params)}${this.orders.length ? ` order by ${this.orders.join(', ')}` : ''} limit ${limit} offset ${this.from}`
        // The database itself writes the answer as JSON, exactly as it does for the real address
        // (so times, dates and decimals come back in the same form).
        const body = await this.shim.run((s) => s.value<string>(`select coalesce(json_agg(t), '[]'::json)::text from (${inner}) t`, params))
        return { data: JSON.parse(body), error: null, status: 200 }
      }
      if (this.action === 'upsert') {
        const columns = [...new Set(this.rows.flatMap((r) => Object.keys(r)))].map(name)
        const onConflict = this.ignoreDuplicates
          ? 'do nothing'
          : `do update set ${columns.map((c) => `${c} = excluded.${c}`).join(', ')}`
        const sql = `insert into ${table} (${columns.join(', ')}) select ${columns.join(', ')} from json_populate_recordset(null::${table}, $1::json) on conflict (${this.conflict.join(', ')}) ${onConflict}`
        await this.shim.run((s) => s.run(sql, [JSON.stringify(this.rows)]))
        return { data: null, error: null, status: 201 }
      }
      if (this.action === 'insert') {
        const columns = [...new Set(this.rows.flatMap((r) => Object.keys(r)))].map(name)
        const insert = `insert into ${table} (${columns.join(', ')}) select ${columns.join(', ')} from json_populate_recordset(null::${table}, $1::json)`
        if (this.columns.length === 0) {
          await this.shim.run((s) => s.run(insert, [JSON.stringify(this.rows)]))
          return { data: null, error: null, status: 201 }
        }
        const sql = `with saved as (${insert} returning ${this.columns.join(', ')}) select coalesce(json_agg(saved), '[]'::json)::text from saved`
        const body = await this.shim.run((s) => s.value<string>(sql, [JSON.stringify(this.rows)]))
        return { data: JSON.parse(body), error: null, status: 201 }
      }
      if (this.action === 'delete') {
        await this.shim.run((s) => s.run(`delete from ${table}${this.where(params)}`, params))
        return { data: null, error: null, status: 204 }
      }
    } catch (err) {
      return failure(err, this.shim.signedIn)
    }
    throw new Error('The stand-in was asked to do nothing')
  }
}

export class RestShim {
  private userId: string | null = null
  private email = ''
  private readonly server: boolean

  /** `server: true` stands in for a connection made with our own server key (no person signed in). */
  constructor(
    private readonly db: TestDb,
    options: { server?: boolean } = {},
  ) {
    this.server = options.server === true
  }

  /** Runs one request as whoever is signed in (or as "not signed in"), or as our own server code. */
  run<T>(fn: (s: Session) => Promise<T>): Promise<T> {
    if (this.server) return this.db.asService(fn)
    return this.userId ? this.db.asUser(this.userId, fn) : this.db.asAnon(fn)
  }

  get signedIn(): boolean {
    return this.server || this.userId !== null
  }

  /** As if this person had just signed in on the phone. */
  signInAs(userId: string | null, email = ''): void {
    this.userId = userId
    this.email = email
  }

  /** The object the app uses, cut down to the calls it really makes. */
  get client(): SupabaseClient {
    const fake = {
      auth: {
        getSession: async () => ({ data: { session: this.userId ? { user: { id: this.userId, email: this.email } } : null }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        signOut: async () => {
          this.userId = null
          return { error: null }
        },
      },
      from: (table: string) => new Query(this, table),
      rpc: async (fn: string, args: Record<string, unknown> = {}): Promise<RestResult> => {
        const names = Object.keys(args).map(name)
        const call = `select public.${name(fn)}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as result`
        try {
          const rows = await this.run((s) => s.query<{ result: unknown }>(call, Object.values(args)))
          const result = rows[0]?.result
          return { data: result === '' || result === undefined ? null : result, error: null, status: 200 }
        } catch (err) {
          return failure(err, this.signedIn)
        }
      },
    }
    return fake as unknown as SupabaseClient
  }
}
