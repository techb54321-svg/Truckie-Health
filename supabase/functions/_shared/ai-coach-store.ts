/**
 * The AI coach's database calls.
 *
 * Two connections are used, on purpose:
 *
 *   asCaller   signed in as the driver who sent the message. The row locks apply, so even
 *              if this code had a mistake in it, it could only ever read that driver's own rows.
 *              Used to ask "who is this, and what did they agree to?" and to read their recent chat.
 *
 *   asServer   our own server key. Used for just two things the app itself is not allowed to do:
 *              counting the message against the daily limit, and saving the chat.
 *              Both are always done for the caller's own account and nobody else's.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { ChatRow, CoachPorts, CoachSettings, NewChatRow } from './ai-coach.ts'

type Store = Pick<CoachPorts, 'whoIsAsking' | 'takeQuota' | 'recentChat' | 'saveChat'>

/** A database problem, by its code only. The wording stays out of the server log. */
function problem(step: string, error: { code?: string } | null, status?: number): Error {
  const e = new Error(`${step}:${error?.code ?? status ?? 'unknown'}`)
  e.name = `database_${step}`
  return e
}

export function coachStore(asCaller: SupabaseClient, asServer: SupabaseClient): Store {
  return {
    async whoIsAsking(): Promise<CoachSettings | null> {
      const { data, error, status } = await asCaller.rpc('my_ai_coach_settings')
      if (error) {
        // The sign-in is missing, has run out, or is not a person's sign-in at all.
        if (status === 401 || status === 403 || error.code === '42501') return null
        throw problem('settings', error, status)
      }
      const row = (data ?? {}) as { user_id?: unknown; allowed?: unknown; activity?: unknown; body?: unknown }
      return {
        userId: typeof row.user_id === 'string' && row.user_id ? row.user_id : null,
        allowed: row.allowed === true,
        activity: row.activity === true,
        body: row.body === true,
      }
    },

    async takeQuota(userId: string, dailyLimit: number): Promise<boolean> {
      const { data, error, status } = await asServer.rpc('ai_take_quota', { p_user_id: userId, p_daily_limit: dailyLimit })
      if (error) throw problem('limit', error, status)
      return data === true
    },

    async recentChat(userId: string, count: number) {
      const { data, error, status } = await asCaller.from('ai_messages').select('role, body').eq('user_id', userId).order('created_at', { ascending: false }).limit(count)
      if (error) throw problem('history', error, status)
      return (data ?? []) as Array<Pick<ChatRow, 'role' | 'body'>>
    },

    async saveChat(userId: string, rows: NewChatRow[]): Promise<ChatRow[]> {
      const { data, error, status } = await asServer
        .from('ai_messages')
        .insert(rows.map((row) => ({ user_id: userId, role: row.role, body: row.body, flag: row.flag, created_at: row.created_at })))
        .select('id, role, body, flag, created_at')
      if (error) throw problem('save', error, status)
      return (data ?? []) as ChatRow[]
    },
  }
}
