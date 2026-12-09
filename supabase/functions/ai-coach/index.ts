/**
 * The AI coach's front door on the server.
 *
 * The phone calls this address with a driver's message. This file only does the plumbing:
 * it reads the request, connects to the database and to the AI service, and sends the answer back.
 * Every safety step lives in ../_shared/ai-coach.ts, where it is tested.
 *
 * Settings it reads (none of them are in the code or in GitHub's public files):
 *   ANTHROPIC_API_KEY   the key for the AI service. A secret, stored in Supabase.
 *   AI_COACH_MODEL      optional. Which AI model to ask. Leave it out to use the one in ai-payload.ts.
 *   ALLOWED_ORIGINS     optional. Web addresses allowed to call this, separated by commas.
 *   SUPABASE_...        the database address and keys. Supabase fills these in by itself.
 *
 * It runs in Supabase's "edge function" service (on a program called Deno, not in the phone).
 */
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'
import { corsHeaders, handleCoachMessage, MAX_REQUEST_CHARS, readKey, type LogDetail } from '../_shared/ai-coach.ts'
import { coachStore } from '../_shared/ai-coach-store.ts'
import { AI_SERVICE } from '../_shared/generated/ai-payload.ts'

/** Server log lines carry a short code and nothing the driver typed. */
function log(event: string, detail: LogDetail = {}) {
  console.error(JSON.stringify({ event, ...detail }))
}

/** No sign-in is remembered between calls: each call stands alone. */
const noMemory = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }

export default {
  async fetch(req: Request): Promise<Response> {
    const cors = corsHeaders(req.headers.get('origin'), Deno.env.get('ALLOWED_ORIGINS'))
    const send = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

    // A browser first asks "may I call this?". Answer with the rules and nothing else.
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' })

    // The driver's sign-in travels with the call. Without one, stop here.
    const token = /^Bearer\s+(\S+)$/i.exec(req.headers.get('authorization') ?? '')?.[1]
    if (!token) return send(401, { error: 'not_signed_in' })

    const url = Deno.env.get('SUPABASE_URL')
    const publicKey = readKey(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS'), Deno.env.get('SUPABASE_ANON_KEY'))
    const serverKey = readKey(Deno.env.get('SUPABASE_SECRET_KEYS'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))
    const aiKey = Deno.env.get('ANTHROPIC_API_KEY')
    if (!url || !publicKey || !serverKey || !aiKey) {
      log('not_set_up', { database: Boolean(url && publicKey && serverKey), ai_key: Boolean(aiKey) })
      return send(503, { error: 'not_set_up' })
    }

    const text = await req.text()
    if (text.length > MAX_REQUEST_CHARS) return send(413, { error: 'too_large' })
    let input: unknown
    try {
      input = JSON.parse(text)
    } catch {
      return send(400, { error: 'bad_request' })
    }

    // Signed in as the driver: the row locks apply to everything read through this connection.
    const asCaller = createClient(url, publicKey, { auth: noMemory, global: { headers: { Authorization: `Bearer ${token}` } } })
    // Our own server key: used only to count the message and to save the chat.
    const asServer = createClient(url, serverKey, { auth: noMemory })
    // The AI company's own code library. One retry, and give up after a minute.
    const ai = new Anthropic({ apiKey: aiKey, timeout: 60_000, maxRetries: 1 })

    const result = await handleCoachMessage(
      input,
      {
        ...coachStore(asCaller, asServer),
        askAi: (request) => ai.beta.messages.create(request),
        now: () => new Date(),
        newId: () => crypto.randomUUID(),
        log,
      },
      { model: Deno.env.get('AI_COACH_MODEL')?.trim() || AI_SERVICE.defaultModel },
    )
    return send(result.status, result.body)
  },
}
