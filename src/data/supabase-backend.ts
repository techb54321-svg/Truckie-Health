/**
 * The real server: Supabase.
 *
 * The database and sign-in are hosted in Sydney. Every table is locked so that a signed-in
 * driver can only read and write their own rows (see supabase/migrations, proved by tests/db).
 *
 * This file only translates between the phone's names (localDate) and the database's names
 * (local_date), and turns the server's errors into the few plain ones the screens know.
 * It never decides who can see what. The database does that.
 */
import {
  FunctionRegion,
  FunctionsFetchError,
  FunctionsHttpError,
  createClient,
  isAuthApiError,
  isAuthRetryableFetchError,
  isAuthWeakPasswordError,
  type Session as SupabaseSession,
  type SupabaseClient,
} from '@supabase/supabase-js'
import { fixStamp, stampMs } from '../domain/times.ts'
import { BackendError, type AiReply, type AskAiInput, type Backend, type PullPage, type PullTable, type PushTable, type RemoteRow, type Session } from './backend.ts'
import { TABLES, toLocal, toRemote } from './server-map.ts'
import type { AiMessage } from './types.ts'

/** The server never hands back more than this many rows in one go (supabase/config.toml, max_rows). */
const PAGE = 1000
/** Ask again for the last few seconds each time, in case two saves finished out of order. */
const OVERLAP_MS = 5000

function toSession(session: SupabaseSession | null): Session | null {
  return session ? { userId: session.user.id, email: session.user.email ?? '' } : null
}

function authError(error: unknown): BackendError {
  if (isAuthRetryableFetchError(error)) return new BackendError('network')
  if (isAuthWeakPasswordError(error)) return new BackendError('weak_password')
  if (isAuthApiError(error)) {
    switch (error.code) {
      case 'invalid_credentials':
        return new BackendError('invalid_credentials')
      case 'user_already_exists':
      case 'email_exists':
        return new BackendError('email_taken')
      case 'weak_password':
        return new BackendError('weak_password')
      case 'email_not_confirmed':
        return new BackendError('confirm_email')
      case 'over_request_rate_limit':
      case 'over_email_send_rate_limit':
        return new BackendError('rate_limited')
      case 'signup_disabled':
        return new BackendError('not_allowed')
    }
    if (error.status === 429) return new BackendError('rate_limited')
  }
  return new BackendError('unknown', error instanceof Error ? error.message : undefined)
}

/** Errors from the database's web address. A status of 0 means the request never got there. */
function dataError(error: { code?: string; message?: string }, status: number): BackendError {
  if (status === 0 || (!error.code && /fetch|network|load failed/i.test(error.message ?? ''))) return new BackendError('network')
  if (status === 429) return new BackendError('rate_limited')
  // 42501 = a row lock or a missing permission said no. 401 and 403 = the sign-in is no longer good.
  if (error.code === '42501' || error.code === '28000' || status === 401 || status === 403) return new BackendError('not_allowed', error.message)
  return new BackendError('unknown', error.message)
}

export interface SupabaseBackendOptions {
  /** Tests pass their own client. */
  client?: SupabaseClient
}

export class SupabaseBackend implements Backend {
  readonly configured = true
  private readonly client: SupabaseClient

  constructor(url: string, publishableKey: string, options: SupabaseBackendOptions = {}) {
    this.client =
      options.client ??
      createClient(url, publishableKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          // Sign-in is by email and password only, so nothing is ever read from the web address.
          detectSessionInUrl: false,
          storageKey: 'truckie.signin',
        },
      })
  }

  private async userId(): Promise<string> {
    const { data, error } = await this.client.auth.getSession()
    if (error) throw authError(error)
    if (!data.session) throw new BackendError('not_allowed', 'Not signed in')
    return data.session.user.id
  }

  async getSession(): Promise<Session | null> {
    const { data, error } = await this.client.auth.getSession()
    if (error) throw authError(error)
    return toSession(data.session)
  }

  onAuthChange(listener: (session: Session | null) => void): () => void {
    const { data } = this.client.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') return
      // Hand over on the next tick: the sign-in library must not be called back from inside its own event.
      setTimeout(() => listener(event === 'SIGNED_OUT' ? null : toSession(session)), 0)
    })
    return () => data.subscription.unsubscribe()
  }

  async signUp(input: { email: string; password: string; displayName: string }): Promise<Session> {
    const displayName = input.displayName.trim().slice(0, 40)
    const { data, error } = await this.client.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      // The database makes the profile row from this name.
      options: { data: { display_name: displayName } },
    })
    if (error) throw authError(error)
    const session = toSession(data.session)
    // No session back means the project still wants the email address confirmed first.
    if (!session) throw new BackendError('confirm_email')
    return session
  }

  async signIn(email: string, password: string): Promise<Session> {
    const { data, error } = await this.client.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw authError(error)
    const session = toSession(data.session)
    if (!session) throw new BackendError('unknown')
    return session
  }

  async signOut(): Promise<void> {
    // "local" ends the sign-in on this phone only. Other phones stay signed in.
    const { error } = await this.client.auth.signOut({ scope: 'local' })
    if (error) throw authError(error)
  }

  async redeemAccessCode(code: string): Promise<boolean> {
    const { data, error, status } = await this.client.rpc('redeem_access_code', { p_code: code })
    if (error) throw dataError(error, status)
    const answer = (data ?? {}) as { ok?: boolean; reason?: string }
    if (answer.reason === 'too_many_attempts') throw new BackendError('rate_limited')
    return answer.ok === true
  }

  async hasDriverRole(): Promise<boolean> {
    const userId = await this.userId()
    const { data, error, status } = await this.client.from('user_roles').select('role').eq('user_id', userId).eq('role', 'driver').limit(1)
    if (error) throw dataError(error, status)
    return (data ?? []).length > 0
  }

  async push(table: PushTable, rows: RemoteRow[]): Promise<void> {
    if (rows.length === 0) return
    const userId = await this.userId()
    const map = TABLES[table]
    // A driver only ever sends their own chat messages. A coach's message is never sent back up.
    const mine = table === 'coachMessages' ? rows.filter((row) => row.sender === 'driver') : rows
    const remote = mine.map((row) => toRemote(table, row, userId))
    for (let from = 0; from < remote.length; from += PAGE) {
      const { error, status } = await this.client
        .from(map.remote)
        .upsert(remote.slice(from, from + PAGE), { onConflict: map.key.join(','), ignoreDuplicates: map.addOnly === true })
      if (error) throw dataError(error, status)
    }
  }

  async pull(table: PullTable, cursor: string | null): Promise<PullPage> {
    const userId = await this.userId()
    const map = TABLES[table]
    const columns = [...new Set([...Object.values(map.columns), map.changedAt])].join(',')
    const since = cursor ? new Date(stampMs(cursor) - OVERLAP_MS).toISOString() : null
    const rows: RemoteRow[] = []
    let newest = cursor
    for (let from = 0; ; from += PAGE) {
      let query = this.client.from(map.remote).select(columns).eq(map.owner, userId)
      if (since) query = query.gte(map.changedAt, since)
      query = query.order(map.changedAt, { ascending: true })
      for (const column of map.key) if (column !== map.owner) query = query.order(column, { ascending: true })
      const { data, error, status } = await query.range(from, from + PAGE - 1)
      if (error) throw dataError(error, status)
      const page = (data ?? []) as unknown as Record<string, unknown>[]
      for (const remote of page) {
        rows.push(toLocal(table, remote))
        const changed = fixStamp(String(remote[map.changedAt]))
        if (!newest || changed > newest) newest = changed
      }
      if (page.length < PAGE) break
    }
    return { rows, cursor: newest }
  }

  async askAi(input: AskAiInput): Promise<AiReply> {
    // Pinned to Sydney, so the function that handles the message runs in Australia.
    const { data, error } = await this.client.functions.invoke('ai-coach', { body: input, region: FunctionRegion.ApSoutheast2 })
    if (error) {
      if (error instanceof FunctionsFetchError) throw new BackendError('network')
      if (error instanceof FunctionsHttpError) {
        const status = (error.context as Response | undefined)?.status
        if (status === 429) throw new BackendError('rate_limited')
        if (status === 401 || status === 403) throw new BackendError('not_allowed')
      }
      throw new BackendError('unknown')
    }
    const messages = (data as { messages?: Record<string, unknown>[] } | null)?.messages
    if (!Array.isArray(messages)) throw new BackendError('unknown')
    return { messages: messages.map((m) => toLocal('aiMessages', m) as unknown as AiMessage) }
  }

  async clearAiChat(): Promise<void> {
    const userId = await this.userId()
    const { error, status } = await this.client.from('ai_messages').delete().eq('user_id', userId)
    if (error) throw dataError(error, status)
  }

  async exportMyData(): Promise<unknown> {
    const { data, error, status } = await this.client.rpc('export_my_data')
    if (error) throw dataError(error, status)
    return data
  }

  async deleteAccount(): Promise<void> {
    const { error, status } = await this.client.rpc('delete_my_account')
    if (error) throw dataError(error, status)
    // The account is gone, so the sign-in kept on this phone is no use any more.
    await this.client.auth.signOut({ scope: 'local' }).catch(() => {})
  }
}
