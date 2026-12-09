// @vitest-environment node
/**
 * The AI coach's server steps against the real database rules.
 *
 * tests/server/ai-coach.test.ts checks every step with a pretend database. This file runs the
 * same steps with the real migrations and row locks underneath (and a pretend AI), to prove:
 *   - the database, not the phone, decides whether the AI coach may be used and what it may be told
 *   - the chat is saved for the right driver, in the right order, and nobody else can read it
 *   - what the server sends back is exactly what the phone later downloads (no doubles)
 *
 * NORMAL USE: the web address in front of the database is a stand-in (rest-shim.ts).
 *
 * OPTIONAL: against a real local Supabase started with `supabase start`, add to the settings
 * listed in phone-sync.test.ts:
 *   TRUCKIE_TEST_SUPABASE_SECRET_KEY=<the secret (service role) key that `supabase status` prints>
 */
import { randomUUID } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { content } from '../../health-content/index.ts'
import { toLocal } from '../../src/data/server-map.ts'
import { SupabaseBackend } from '../../src/data/supabase-backend.ts'
import type { AiAnswer, AiRequest } from '../../src/domain/ai-payload.ts'
import { handleCoachMessage, type ChatRow, type CoachPorts } from '../../supabase/functions/_shared/ai-coach.ts'
import { coachStore } from '../../supabase/functions/_shared/ai-coach-store.ts'
import { TEST_ACCESS_CODE, TestDb, USES_REAL_SUPABASE } from './harness'
import { RestShim } from './rest-shim'

const REAL_URL = process.env.TRUCKIE_TEST_SUPABASE_URL
const REAL_KEY = process.env.TRUCKIE_TEST_SUPABASE_KEY
const REAL_SECRET = process.env.TRUCKIE_TEST_SUPABASE_SECRET_KEY
const REAL = Boolean(REAL_URL && REAL_KEY && REAL_SECRET)
if (REAL && !USES_REAL_SUPABASE) throw new Error('TRUCKIE_TEST_SUPABASE_URL also needs TRUCKIE_TEST_DATABASE_URL and TRUCKIE_TEST_DATABASE_MODE=supabase')

const PASSWORD = 'made-up-password-123'
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/
const noMemory = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }

let db: TestDb

/** One signed-up person and the two connections the server function would hold for their call. */
interface Caller {
  userId: string
  asCaller: SupabaseClient
  asServer: SupabaseClient
  /** Only on a real local Supabase: the person's sign-in, for calling the function itself. */
  email: string
  token: string
}

function serverConnection(): SupabaseClient {
  return REAL ? createClient(REAL_URL!, REAL_SECRET!, { auth: noMemory }) : new RestShim(db, { server: true }).client
}

/** A call that carries no sign-in at all (only the app's public key). */
function notSignedIn(): Caller {
  const asCaller = REAL ? createClient(REAL_URL!, REAL_KEY!, { auth: noMemory }) : new RestShim(db).client
  return { userId: '', asCaller, asServer: serverConnection(), email: '', token: '' }
}

/** Signs up a new person. They have no access code and have agreed to nothing yet. */
async function signUp(): Promise<Caller> {
  if (REAL) {
    const client = createClient(REAL_URL!, REAL_KEY!, { auth: noMemory })
    const email = `${randomUUID()}@example.test`
    const { data, error } = await client.auth.signUp({ email, password: PASSWORD })
    if (error || !data.session || !data.user) throw new Error(`Test setup: sign-up failed (${error?.message ?? 'no session'})`)
    const token = data.session.access_token
    const asCaller = createClient(REAL_URL!, REAL_KEY!, { auth: noMemory, global: { headers: { Authorization: `Bearer ${token}` } } })
    return { userId: data.user.id, asCaller, asServer: serverConnection(), email, token }
  }
  const userId = await db.createUser()
  const shim = new RestShim(db)
  shim.signInAs(userId, `${userId}@example.test`)
  return { userId, asCaller: shim.client, asServer: serverConnection(), email: '', token: '' }
}

/** A driver who agreed to the core consent and switched the AI coach on. */
async function driverWithAiOn(): Promise<Caller> {
  const caller = await signUp()
  await db.ensureAccessCode(TEST_ACCESS_CODE)
  const redeemed = await db.asUser(caller.userId, (s) => s.value<{ ok: boolean }>(`select public.redeem_access_code($1)`, [TEST_ACCESS_CODE]))
  expect(redeemed.ok).toBe(true)
  await db.grantConsent(caller.userId, 'core', true)
  await db.grantConsent(caller.userId, 'ai_basic', true)
  return caller
}

interface PretendAi {
  asked: AiRequest[]
  answer: AiAnswer
}

function ports(caller: Caller, ai: PretendAi): CoachPorts {
  return {
    ...coachStore(caller.asCaller, caller.asServer),
    askAi: async (request) => {
      ai.asked.push(request)
      return ai.answer
    },
    now: () => new Date(),
    newId: () => randomUUID(),
    log: () => {},
  }
}

const said = (text: string): AiAnswer => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }] })
const pretendAi = (text = 'Go for something grilled with salad.'): PretendAi => ({ asked: [], answer: said(text) })
const send = (caller: Caller, ai: PretendAi, message: string, facts: unknown = { shift: 'night', timeOfDay: 'evening' }) => handleCoachMessage({ message, facts }, ports(caller, ai), { model: 'test-model' })
const messagesOf = (result: Awaited<ReturnType<typeof send>>): ChatRow[] => ('messages' in result.body ? result.body.messages : [])
const savedChat = (userId: string) => db.admin.query<{ role: string; body: string; flag: string | null }>(`select role, body, flag from public.ai_messages where user_id = $1 order by created_at`, [userId])
const usedToday = async (userId: string) => Number((await db.admin.value(`select coalesce(sum(count), 0) from public.ai_usage where user_id = $1`, [userId])) ?? 0)

beforeAll(async () => {
  db = await TestDb.create()
})

afterAll(async () => {
  await db.close()
})

describe('AI coach and the database: who may use it', () => {
  it('knows nobody when the call carries no sign-in', async () => {
    const caller = notSignedIn()
    expect(await coachStore(caller.asCaller, caller.asServer).whoIsAsking()).toBeNull()
    const ai = pretendAi()
    expect((await send(caller, ai, 'What should I eat?')).status).toBe(401)
    expect(ai.asked).toHaveLength(0)
  })

  it('says no until the person is a driver, has agreed to the core consent AND has switched the AI coach on', async () => {
    const caller = await signUp()
    const who = () => coachStore(caller.asCaller, caller.asServer).whoIsAsking()
    expect(await who()).toEqual({ userId: caller.userId, allowed: false, activity: false, body: false })

    await db.ensureAccessCode(TEST_ACCESS_CODE)
    await db.asUser(caller.userId, (s) => s.query(`select public.redeem_access_code($1)`, [TEST_ACCESS_CODE]))
    await db.grantConsent(caller.userId, 'ai_basic', true)
    expect((await who())!.allowed, 'AI switched on but no core consent').toBe(false)

    await db.grantConsent(caller.userId, 'core', true)
    expect(await who()).toEqual({ userId: caller.userId, allowed: true, activity: false, body: false })

    await db.grantConsent(caller.userId, 'ai_activity', true)
    await db.grantConsent(caller.userId, 'ai_body', true)
    expect(await who()).toEqual({ userId: caller.userId, allowed: true, activity: true, body: true })
  })

  it('follows the newest choice: switching something off takes effect on the very next message', async () => {
    const caller = await driverWithAiOn()
    await db.grantConsent(caller.userId, 'ai_body', true)
    const ai = pretendAi()
    const facts = { shift: 'day', timeOfDay: 'morning', body: { weightKg: { value: 98.4, daysAgo: 2 } } }
    await send(caller, ai, 'Any tips?', facts)
    expect(ai.asked[0]!.system[1]!.text).toContain('- Latest weight: 98.4 kg')

    await db.grantConsent(caller.userId, 'ai_body', false)
    await send(caller, ai, 'Any more tips?', facts)
    expect(ai.asked[1]!.system[1]!.text).not.toContain('weight')

    await db.grantConsent(caller.userId, 'ai_basic', false)
    expect((await send(caller, ai, 'And now?', facts)).status).toBe(403)
    expect(ai.asked).toHaveLength(2)

    // Withdrawing the core consent switches the AI coach off too, whatever the AI switch says.
    await db.grantConsent(caller.userId, 'ai_basic', true)
    await db.grantConsent(caller.userId, 'core', false)
    expect((await send(caller, ai, 'And now?', facts)).status).toBe(403)
    expect(ai.asked).toHaveLength(2)
  })
})

describe('AI coach and the database: saving the chat', () => {
  it('saves the question and the answer for that driver, in order, and hands back what the phone will later download', async () => {
    const caller = await driverWithAiOn()
    const ai = pretendAi()
    const result = await send(caller, ai, 'What should I eat?')
    expect(result.status).toBe(200)
    expect(await savedChat(caller.userId)).toEqual([
      { role: 'user', body: 'What should I eat?', flag: null },
      { role: 'assistant', body: 'Go for something grilled with salad.', flag: null },
    ])

    // The phone turns the answer into its own rows...
    const fromReply = messagesOf(result).map((m) => toLocal('aiMessages', m as unknown as Record<string, unknown>))
    expect(fromReply.map((m) => m.role)).toEqual(['user', 'assistant'])
    for (const m of fromReply) expect(m.createdAt).toMatch(STAMP)
    expect(String(fromReply[0]!.createdAt) < String(fromReply[1]!.createdAt)).toBe(true)
    // ...and a later download brings the very same rows, so nothing shows twice.
    const backend = new SupabaseBackend('http://stand-in.invalid', 'stand-in', { client: caller.asCaller })
    if (!REAL) {
      const page = await backend.pull('aiMessages', null)
      expect(page.rows).toEqual(fromReply)
    }
  })

  it('gives the AI the earlier chat next time, but never a question that ended in a safety answer', async () => {
    const caller = await driverWithAiOn()
    const ai = pretendAi('Water is the best drink.')
    await send(caller, ai, 'What should I drink?')
    ai.answer = said('Take 2 tablets of ibuprofen.')
    const blocked = await send(caller, ai, 'My feet are sore')
    expect(messagesOf(blocked).map((m) => [m.role, m.flag, m.body])).toEqual([
      ['user', null, 'My feet are sore'],
      ['safety', 'refused', ''],
    ])
    ai.answer = said('A short walk at each stop helps.')
    await send(caller, ai, 'And for my back?')

    expect(ai.asked[2]!.messages).toEqual([
      { role: 'user', content: 'What should I drink?' },
      { role: 'assistant', content: 'Water is the best drink.' },
      { role: 'user', content: 'And for my back?' },
    ])
    // The unsafe answer was never saved anywhere.
    const saved = await savedChat(caller.userId)
    expect(saved.map((r) => [r.role, r.flag])).toEqual([['user', null], ['assistant', null], ['user', null], ['safety', 'refused'], ['user', null], ['assistant', null]])
    expect(JSON.stringify(saved)).not.toContain('ibuprofen')
  })

  it('saves nothing, asks nothing and counts nothing for a red-flag message', async () => {
    const caller = await driverWithAiOn()
    const ai = pretendAi()
    const result = await send(caller, ai, 'I have chest pain')
    expect(messagesOf(result).map((m) => [m.role, m.flag])).toEqual([['user', null], ['safety', 'emergency']])
    expect(ai.asked).toHaveLength(0)
    expect(await savedChat(caller.userId)).toEqual([])
    expect(await usedToday(caller.userId)).toBe(0)
  })

  it('counts each message that reaches the AI, and stops at the daily limit', async () => {
    const caller = await driverWithAiOn()
    const ai = pretendAi()
    const limit = content.aiCoach.limits.maxMessagesPerDay
    // Use up all but one of today's messages directly, then send two through the front door.
    await db.asService((s) => s.run(`insert into public.ai_usage (user_id, day, count) values ($1, (now() at time zone 'utc')::date, $2)`, [caller.userId, limit - 1]))
    expect((await send(caller, ai, 'Last one for today?')).status).toBe(200)
    expect(await send(caller, ai, 'One more?')).toEqual({ status: 429, body: { error: 'daily_limit' } })
    expect(ai.asked).toHaveLength(1)
    expect(await savedChat(caller.userId)).toHaveLength(2)
  })

  it('keeps one driver\'s chat away from another, even if the server code asked for the wrong person', async () => {
    const first = await driverWithAiOn()
    const second = await driverWithAiOn()
    await send(first, pretendAi('An answer for the first driver.'), 'A question from the first driver')

    // The second driver's connection cannot read the first driver's chat, whoever it asks for.
    const store = coachStore(second.asCaller, second.asServer)
    expect(await store.recentChat(first.userId, 50)).toEqual([])
    expect(await store.recentChat(second.userId, 50)).toEqual([])

    const ai = pretendAi()
    await send(second, ai, 'A question from the second driver')
    expect(JSON.stringify(ai.asked)).not.toContain('first driver')
    expect((await savedChat(second.userId)).map((r) => r.body)).toEqual(['A question from the second driver', 'Go for something grilled with salad.'])
  })

  it('the driver can still wipe their AI chat, and the next message starts fresh', async () => {
    const caller = await driverWithAiOn()
    const ai = pretendAi()
    await send(caller, ai, 'First question')
    const backend = new SupabaseBackend('http://stand-in.invalid', 'stand-in', { client: caller.asCaller })
    if (!REAL) await backend.clearAiChat()
    else await caller.asCaller.from('ai_messages').delete().eq('user_id', caller.userId)
    expect(await savedChat(caller.userId)).toEqual([])
    await send(caller, ai, 'Second question')
    expect(ai.asked[1]!.messages).toEqual([{ role: 'user', content: 'Second question' }])
  })
})

/**
 * Only on a real local Supabase: the function itself, running in Supabase's own function
 * service, reached through the real web address with a real sign-in.
 * (The AI key there is made up and the AI address is a dead end, so no AI service is reached.)
 */
describe.runIf(REAL)('AI coach function on a real local Supabase', () => {
  const functionUrl = `${REAL_URL}/functions/v1/ai-coach`
  const post = (bearer: string, body: unknown) =>
    fetch(functionUrl, { method: 'POST', headers: { Authorization: `Bearer ${bearer}`, apikey: REAL_KEY!, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

  /** The app's own server connection, signed in as this person. */
  async function phoneFor(caller: Caller): Promise<SupabaseBackend> {
    const client = createClient(REAL_URL!, REAL_KEY!, { auth: noMemory })
    const { error } = await client.auth.signInWithPassword({ email: caller.email, password: PASSWORD })
    if (error) throw new Error(`Test setup: sign-in failed (${error.message})`)
    return new SupabaseBackend(REAL_URL!, REAL_KEY!, { client })
  }

  it('starts, and tells a web browser it may call with the headers the app sends', async () => {
    const answer = await fetch(functionUrl, { method: 'OPTIONS', headers: { Origin: 'https://example.github.io', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization, apikey, content-type, x-client-info, x-region' } })
    expect(answer.status).toBeLessThan(300)
    expect(answer.headers.get('access-control-allow-origin')).toBe('*')
    expect(answer.headers.get('access-control-allow-headers') ?? '').toContain('x-region')
  }, 120_000)

  it('turns away a call that carries only the app\'s public key', async () => {
    expect((await post(REAL_KEY!, { message: 'hello' })).status).toBe(401)
  })

  it('turns away a signed-in person who has not switched the AI coach on', async () => {
    const caller = await signUp()
    const answer = await post(caller.token, { message: 'What should I eat?' })
    expect(answer.status).toBe(403)
    expect(await answer.json()).toEqual({ error: 'not_allowed' })
  })

  it('answers a red-flag message from the app with a safety card, and saves nothing', async () => {
    const caller = await driverWithAiOn()
    const reply = await (await phoneFor(caller)).askAi({ message: 'I have chest pain', facts: { shift: 'day', timeOfDay: 'morning' } })
    expect(reply.messages.map((m) => [m.role, m.flag])).toEqual([['user', null], ['safety', 'emergency']])
    for (const m of reply.messages) expect(m.createdAt).toMatch(STAMP)
    expect(await savedChat(caller.userId)).toEqual([])
    expect(await usedToday(caller.userId)).toBe(0)
  })

  it('counts an ordinary message, and says the AI is unavailable when the AI service cannot be reached', async () => {
    const caller = await driverWithAiOn()
    await expect((await phoneFor(caller)).askAi({ message: 'What should I eat?', facts: { shift: 'day', timeOfDay: 'morning' } })).rejects.toMatchObject({ code: 'unknown' })
    expect(await savedChat(caller.userId)).toEqual([])
    expect(await usedToday(caller.userId)).toBe(1)
  }, 120_000)
})

