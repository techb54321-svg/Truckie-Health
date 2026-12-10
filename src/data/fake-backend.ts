/**
 * A pretend server that lives in memory. Used by tests only.
 *
 * It copies the real server's rules that matter to the app:
 *   - sign-up, sign-in and wrong-password errors
 *   - no driver permission until an access code is redeemed
 *   - health rows are refused without permission and consent
 *   - each driver only ever gets their own rows back
 *   - the server works out points itself, using the shared rules
 *   - the server, not the phone, decides when a consent or a chat message was recorded,
 *     and its clock is not the phone's clock (here it runs years ahead, on purpose)
 *   - only the fields listed in server-map.ts ever come back
 */
import { currentConsents } from '../domain/consent.ts'
import { toLocalDate } from '../domain/dates.ts'
import { awardsForAction, type Award, type PointsAction } from '../domain/points.ts'
import { microsToStamp } from '../domain/times.ts'
import { newId } from '../lib/ids.ts'
import { TABLES } from './server-map.ts'
import { BackendError, type AiReply, type AskAiInput, type Backend, type PullPage, type PullTable, type PushTable, type RemoteRow, type Session } from './backend.ts'
import type { AiMessage, Consent } from './types.ts'

interface FakeUser {
  userId: string
  email: string
  password: string
  displayName: string
  driver: boolean
  tables: Map<PullTable, Map<string, RemoteRow>>
}

const KEYS: Record<PullTable, string[]> = {
  consents: ['id'],
  profile: [],
  settings: [],
  shiftDays: ['localDate'],
  checkins: ['localDate', 'area'],
  taskDone: ['localDate', 'slot'],
  routineDone: ['id'],
  habits: ['habitKey'],
  habitLogs: ['localDate', 'habitKey'],
  bodyEntries: ['id'],
  ausdrisk: ['id'],
  snoreChecks: ['id'],
  followUps: ['id'],
  coachMessages: ['id'],
  ledger: ['awardKey'],
  aiMessages: ['id'],
}

const NEEDS_CONSENT: PushTable[] = ['settings', 'shiftDays', 'checkins', 'taskDone', 'routineDone', 'habits', 'habitLogs', 'bodyEntries', 'ausdrisk', 'snoreChecks', 'followUps', 'coachMessages']

export interface FakeBackendOptions {
  accessCode?: string
  now?: () => Date
  /** Where the pretend server's clock starts. By default it is years ahead of the phone, to catch code that trusts the phone's clock. */
  serverStartsAt?: Date
}

/** The field that says when the server last touched a row of this table. */
function changedField(table: PullTable): 'createdAt' | 'updatedAt' {
  return TABLES[table].changedAt === 'created_at' ? 'createdAt' : 'updatedAt'
}

export class FakeBackend implements Backend {
  readonly configured = true
  /** Set to true to pretend the phone has no signal. */
  offline = false
  /** Every push the app made, for tests to inspect. */
  readonly pushes: { table: PushTable; rows: RemoteRow[] }[] = []
  readonly aiCalls: AskAiInput[] = []

  private users = new Map<string, FakeUser>()
  private session: Session | null = null
  private listeners = new Set<(s: Session | null) => void>()
  private tick = 0
  private readonly accessCode: string
  private readonly clock: () => Date
  private readonly serverStart: number

  constructor(options: FakeBackendOptions = {}) {
    this.accessCode = options.accessCode ?? 'TEST-CODE'
    this.clock = options.now ?? (() => new Date())
    this.serverStart = (options.serverStartsAt ?? new Date(Date.UTC(2030, 0, 1))).getTime()
  }

  private checkOnline() {
    if (this.offline) throw new BackendError('network')
  }

  private me(): FakeUser {
    this.checkOnline()
    const user = this.session && [...this.users.values()].find((u) => u.userId === this.session!.userId)
    if (!user) throw new BackendError('not_allowed', 'Not signed in')
    return user
  }

  private setSession(session: Session | null) {
    this.session = session
    for (const l of this.listeners) l(session)
  }

  /**
   * A server time that always moves forward, like the real one. Rows saved by the same
   * request are a millionth of a second apart. Each new request starts a second later.
   */
  private stamp(): string {
    return microsToStamp(this.serverStart * 1000 + ++this.tick)
  }

  private newRequest() {
    this.tick = (Math.floor(this.tick / 1_000_000) + 1) * 1_000_000
  }

  private table(user: FakeUser, name: PullTable): Map<string, RemoteRow> {
    let t = user.tables.get(name)
    if (!t) user.tables.set(name, (t = new Map()))
    return t
  }

  async getSession() {
    return this.session
  }

  onAuthChange(listener: (session: Session | null) => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  async signUp(input: { email: string; password: string; displayName: string }): Promise<Session> {
    this.checkOnline()
    const email = input.email.trim().toLowerCase()
    if (this.users.has(email)) throw new BackendError('email_taken')
    if (input.password.length < 10) throw new BackendError('weak_password')
    const user: FakeUser = { userId: newId(), email, password: input.password, displayName: input.displayName, driver: false, tables: new Map() }
    this.users.set(email, user)
    this.table(user, 'profile').set('me', { displayName: input.displayName.trim().slice(0, 40), locale: 'en-AU', updatedAt: this.stamp() })
    const session = { userId: user.userId, email }
    this.setSession(session)
    return session
  }

  async signIn(email: string, password: string): Promise<Session> {
    this.checkOnline()
    const user = this.users.get(email.trim().toLowerCase())
    if (!user || user.password !== password) throw new BackendError('invalid_credentials')
    const session = { userId: user.userId, email: user.email }
    this.setSession(session)
    return session
  }

  async signOut() {
    this.setSession(null)
  }

  async redeemAccessCode(code: string): Promise<boolean> {
    const user = this.me()
    if (code.trim().toLowerCase() !== this.accessCode.toLowerCase()) return false
    user.driver = true
    return true
  }

  async hasDriverRole() {
    return this.me().driver
  }

  private hasCoreConsent(user: FakeUser): boolean {
    const rows = [...this.table(user, 'consents').values()] as unknown as Consent[]
    return currentConsents(rows).core
  }

  async push(table: PushTable, rows: RemoteRow[]): Promise<void> {
    const user = this.me()
    this.newRequest()
    this.pushes.push({ table, rows: structuredClone(rows) })
    if (NEEDS_CONSENT.includes(table) && !(user.driver && this.hasCoreConsent(user))) throw new BackendError('not_allowed')
    const store = this.table(user, table)
    for (const row of rows) {
      const key = KEYS[table].length === 0 ? 'me' : KEYS[table].map((k) => String(row[k])).join('|')
      const existing = store.get(key)
      if (TABLES[table].addOnly && existing) continue // permanent records are never overwritten
      if (table === 'coachMessages' && row.sender !== 'driver') throw new BackendError('not_allowed')
      const saved: RemoteRow = { ...row, updatedAt: this.stamp() }
      // The server decides when a consent or a chat message was recorded, whatever the phone's clock says.
      if (table === 'consents' || table === 'coachMessages') saved.createdAt = this.stamp()
      else if (existing?.createdAt) saved.createdAt = existing.createdAt
      if (table === 'coachMessages') saved.readAt = null
      store.set(key, saved)
      this.awardFor(user, table, row)
    }
  }

  /** The server works out points itself. The phone's own tally is only a preview. */
  private awardFor(user: FakeUser, table: PushTable, row: RemoteRow) {
    const localDate = String(row.localDate ?? '')
    let action: PointsAction | null = null
    if (table === 'checkins') action = { type: 'checkin', localDate, area: row.area as never }
    else if (table === 'taskDone' && row.done) action = { type: 'task', localDate, slot: Number(row.slot) }
    else if (table === 'routineDone' && !row.deleted) action = { type: 'routine', localDate }
    else if (table === 'habitLogs' && row.done) action = { type: 'habit', localDate, habitKey: String(row.habitKey) }
    else if (table === 'bodyEntries' && !row.deleted) action = { type: 'body', localDate, measure: row.measure as never }
    else if (table === 'ausdrisk' && !row.deleted) action = { type: 'ausdrisk', localDate }
    else if (table === 'snoreChecks' && !row.deleted) action = { type: 'snoreCheck', localDate }
    if (!action) return
    const ledger = this.table(user, 'ledger')
    const existing = [...ledger.values()].map((l) => ({ key: String(l.awardKey), kind: l.kind, points: l.points, localDate: l.localDate }) as Award)
    for (const a of awardsForAction(action, existing, toLocalDate(this.clock()))) {
      const createdAt = this.stamp()
      ledger.set(a.key, { awardKey: a.key, kind: a.kind, points: a.points, localDate: a.localDate, createdAt, updatedAt: createdAt })
    }
  }

  async pull(table: PullTable, cursor: string | null): Promise<PullPage> {
    const user = this.me()
    const changed = changedField(table)
    const rows = [...this.table(user, table).values()]
      .filter((r) => !cursor || String(r[changed]) >= cursor)
      .sort((a, b) => (String(a[changed]) < String(b[changed]) ? -1 : 1))
    const last = rows[rows.length - 1]
    // Only the listed fields come back, exactly as from the real server.
    const fields = Object.keys(TABLES[table].columns)
    return {
      rows: rows.map((r) => Object.fromEntries(fields.map((f) => [f, structuredClone(r[f] ?? null)]))),
      cursor: last ? String(last[changed]) : cursor,
    }
  }

  async askAi(input: AskAiInput): Promise<AiReply> {
    const user = this.me()
    this.newRequest()
    this.aiCalls.push(structuredClone(input))
    const rows = [...this.table(user, 'consents').values()] as unknown as Consent[]
    if (!currentConsents(rows).ai_basic) throw new BackendError('not_allowed')
    const store = this.table(user, 'aiMessages')
    const mk = (role: AiMessage['role'], body: string): AiMessage => ({ id: newId(), role, body, flag: null, createdAt: this.stamp() })
    const messages = [mk('user', input.message), mk('assistant', 'Test reply from the pretend AI coach.')]
    for (const m of messages) store.set(m.id, { ...m, updatedAt: m.createdAt })
    return { messages }
  }

  async clearAiChat(): Promise<void> {
    this.checkOnline()
    this.table(this.me(), 'aiMessages').clear()
  }

  async exportMyData(): Promise<unknown> {
    const user = this.me()
    return Object.fromEntries([...user.tables.entries()].map(([name, rows]) => [name, [...rows.values()]]))
  }

  async deleteAccount(): Promise<void> {
    const user = this.me()
    this.users.delete(user.email)
    this.setSession(null)
  }

  /** Pretends the server ended the sign-in (the account was deleted on another phone, or the sign-in ran out). */
  endSessionFromServer() {
    this.setSession(null)
  }

  // ---- Helpers for tests ------------------------------------------------------

  /** What the pretend server holds for one driver. */
  serverRows(email: string, table: PullTable): RemoteRow[] {
    const user = this.users.get(email.toLowerCase())
    return user ? [...this.table(user, table).values()] : []
  }

  hasUser(email: string): boolean {
    return this.users.has(email.toLowerCase())
  }

  /** Puts a row on the server as if it came from another device or from a coach. */
  plant(email: string, table: PullTable, key: string, row: RemoteRow) {
    const user = this.users.get(email.toLowerCase())
    if (!user) throw new Error('No such test user')
    this.newRequest()
    const stamp = this.stamp()
    // The server stamps the time a row was first saved, unless the test gives one.
    const created = 'createdAt' in TABLES[table].columns ? { createdAt: stamp } : {}
    this.table(user, table).set(key, { ...created, ...row, [changedField(table)]: stamp, updatedAt: stamp })
  }
}
