/**
 * The "backend" is the server side: sign-in, the database in Sydney, and the AI coach function.
 * The app only ever talks to the server through this interface, which keeps two things simple:
 *   - the demo build has no server at all (NoBackend)
 *   - tests use a pretend server that lives in memory (FakeBackend)
 * The real one is SupabaseBackend (supabase-backend.ts).
 */
import type { AiFacts } from '../domain/ai-payload.ts'
import type { AiMessage } from './types.ts'

export interface Session {
  userId: string
  email: string
}

export type BackendErrorCode =
  | 'not_configured'
  | 'invalid_credentials'
  | 'email_taken'
  | 'weak_password'
  | 'confirm_email'
  | 'network'
  | 'rate_limited'
  | 'not_allowed'
  | 'unknown'

export class BackendError extends Error {
  readonly code: BackendErrorCode
  constructor(code: BackendErrorCode, message?: string) {
    super(message ?? code)
    this.name = 'BackendError'
    this.code = code
  }
}

/** Tables the phone sends up, in the order they are sent. Consent goes first, because the database refuses health rows without it. */
export const PUSH_TABLES = [
  'consents',
  'profile',
  'settings',
  'shiftDays',
  'checkins',
  'taskDone',
  'routineDone',
  'habits',
  'habitLogs',
  'bodyEntries',
  'ausdrisk',
  'snoreChecks',
  'followUps',
  'coachMessages',
] as const
export type PushTable = (typeof PUSH_TABLES)[number]

/** Tables the phone brings down. The points ledger and AI chat are written by the server only. */
export const PULL_TABLES = [...PUSH_TABLES, 'ledger', 'aiMessages'] as const
export type PullTable = (typeof PULL_TABLES)[number]

export type RemoteRow = Record<string, unknown>

export interface PullPage {
  rows: RemoteRow[]
  /** Pass this back next time to get only what changed since. */
  cursor: string | null
}

export interface AiReply {
  /** The driver's message as stored, and the reply (an AI answer or a safety card). */
  messages: AiMessage[]
}

export interface AskAiInput {
  message: string
  facts: Partial<AiFacts> & Record<string, unknown>
}

export interface Backend {
  /** False in the demo-only build (no server set up). */
  readonly configured: boolean
  getSession(): Promise<Session | null>
  onAuthChange(listener: (session: Session | null) => void): () => void
  signUp(input: { email: string; password: string; displayName: string }): Promise<Session>
  signIn(email: string, password: string): Promise<Session>
  signOut(): Promise<void>
  /** Turns an access code into permission to use the app as a driver. */
  redeemAccessCode(code: string): Promise<boolean>
  hasDriverRole(): Promise<boolean>
  push(table: PushTable, rows: RemoteRow[]): Promise<void>
  pull(table: PullTable, cursor: string | null): Promise<PullPage>
  askAi(input: AskAiInput): Promise<AiReply>
  /** Deletes the driver's saved AI chat from the server. */
  clearAiChat(): Promise<void>
  /** Everything the server holds about the signed-in driver. */
  exportMyData(): Promise<unknown>
  /** Deletes the account and every row that belongs to it. Cannot be undone. */
  deleteAccount(): Promise<void>
}

/** Used when no server is set up: the app runs in demo mode only. */
export class NoBackend implements Backend {
  readonly configured = false
  private fail(): never {
    throw new BackendError('not_configured')
  }
  async getSession() {
    return null
  }
  onAuthChange() {
    return () => {}
  }
  async signUp(): Promise<Session> {
    this.fail()
  }
  async signIn(): Promise<Session> {
    this.fail()
  }
  async signOut() {}
  async redeemAccessCode(): Promise<boolean> {
    this.fail()
  }
  async hasDriverRole() {
    return false
  }
  async push(): Promise<void> {
    this.fail()
  }
  async pull(): Promise<PullPage> {
    this.fail()
  }
  async askAi(): Promise<AiReply> {
    this.fail()
  }
  async clearAiChat(): Promise<void> {
    this.fail()
  }
  async exportMyData(): Promise<unknown> {
    this.fail()
  }
  async deleteAccount(): Promise<void> {
    this.fail()
  }
}
