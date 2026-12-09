// @vitest-environment node
/**
 * The AI coach's server function, started for real.
 *
 * Everything else about the AI coach is tested piece by piece. This file starts the actual
 * function file on Deno (the kind of program Supabase runs it on) and sends it real web
 * requests, the same way the phone does. A stand-in Supabase address and a pretend AI service
 * stand around it (live-stand-ins.ts), so nothing leaves this machine.
 *
 * It proves the things the other tests cannot:
 *   - the function file starts and its two code libraries load
 *   - a web browser is allowed to call it (the "may I?" request browsers send first)
 *   - what really goes over the wire to the AI service, byte for byte, and what does not
 *   - the app's own code can call it and understand the answer
 */
import { createClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { content } from '../../health-content/index.ts'
import { BackendError } from '../../src/data/backend.ts'
import { SupabaseBackend } from '../../src/data/supabase-backend.ts'
import { AI_SERVICE } from '../../src/domain/ai-payload.ts'
import { TEST_ACCESS_CODE, TestDb } from '../db/harness'
import { AI_KEY, DENO_AVAILABLE, PUBLIC_KEY, SERVER_KEY, signInFor, startFunction, startPretendAi, startStandInSupabase, type PretendAiService, type RunningFunction, type StandInSupabase } from './live-stand-ins'

const START_TIMEOUT = 300_000
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/

let db: TestDb
let ai: PretendAiService
let supabase: StandInSupabase
let fn: RunningFunction

/** The settings Supabase hands a function on a new project, with our stand-ins in place of the real services. */
const settings = () => ({
  SUPABASE_URL: supabase.url,
  SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: PUBLIC_KEY }),
  SUPABASE_SECRET_KEYS: JSON.stringify({ default: SERVER_KEY }),
  ANTHROPIC_API_KEY: AI_KEY,
  ANTHROPIC_BASE_URL: ai.url,
})

async function newDriver(consents: string[] = ['core', 'ai_basic']): Promise<string> {
  const userId = await db.createUser('Jordan Example')
  await db.ensureAccessCode(TEST_ACCESS_CODE)
  await db.asUser(userId, (s) => s.query(`select public.redeem_access_code($1)`, [TEST_ACCESS_CODE]))
  for (const kind of consents) await db.grantConsent(userId, kind, true)
  return userId
}

/** A web request straight to the function, as a browser would send it. */
function call(userId: string | null, body: unknown, init: RequestInit = {}): Promise<Response> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: PUBLIC_KEY }
  if (userId) headers.Authorization = `Bearer ${signInFor(userId)}`
  return fetch(fn.url, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body), ...init })
}

/** The app's own server connection, signed in as this driver and pointed at the stand-in address. */
function phoneFor(userId: string): SupabaseBackend {
  const client = createClient(supabase.url, PUBLIC_KEY, { accessToken: async () => signInFor(userId) })
  return new SupabaseBackend(supabase.url, PUBLIC_KEY, { client })
}

const savedChat = (userId: string) => db.admin.query<{ role: string; body: string; flag: string | null }>(`select role, body, flag from public.ai_messages where user_id = $1 order by created_at`, [userId])

describe.skipIf(!DENO_AVAILABLE)('the AI coach function, started for real', () => {
  beforeAll(async () => {
    db = await TestDb.create()
    ai = await startPretendAi()
    supabase = await startStandInSupabase(db)
    fn = await startFunction(settings())
    supabase.functionUrl = fn.url
  }, START_TIMEOUT)

  afterAll(async () => {
    await fn?.stop()
    await supabase?.close()
    await ai?.close()
    await db?.close()
  })

  it('tells a web browser it may call, with the headers the app sends', async () => {
    const answer = await fetch(fn.url, {
      method: 'OPTIONS',
      headers: { Origin: 'https://example.github.io', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization, apikey, content-type, x-client-info, x-region' },
    })
    expect(answer.status).toBe(204)
    expect(answer.headers.get('access-control-allow-origin')).toBe('*')
    const allowed = answer.headers.get('access-control-allow-headers') ?? ''
    for (const name of ['authorization', 'apikey', 'content-type', 'x-client-info', 'x-region']) expect(allowed).toContain(name)
    expect(answer.headers.get('access-control-allow-methods')).toContain('POST')
  })

  it('turns away anything that is not a signed-in driver sending a message', async () => {
    const driver = await newDriver()
    const before = ai.calls.length
    expect((await fetch(fn.url, { method: 'GET' })).status).toBe(405)
    // No sign-in at all, a made-up sign-in, and only the app's public key.
    expect((await call(null, { message: 'hello' })).status).toBe(401)
    expect((await fetch(fn.url, { method: 'POST', headers: { Authorization: 'Bearer made-up' }, body: '{"message":"hello"}' })).status).toBe(401)
    expect((await fetch(fn.url, { method: 'POST', headers: { Authorization: `Bearer ${PUBLIC_KEY}` }, body: '{"message":"hello"}' })).status).toBe(401)
    // Signed in, but not something the function can use.
    expect((await call(driver, 'this is not JSON')).status).toBe(400)
    expect((await call(driver, { message: '' })).status).toBe(400)
    expect((await call(driver, { message: 'x'.repeat(30_000) })).status).toBe(413)
    // Signed in, but has not switched the AI coach on.
    const noAi = await newDriver(['core'])
    const refused = await call(noAi, { message: 'What should I eat?' })
    expect(refused.status).toBe(403)
    expect(await refused.json()).toEqual({ error: 'not_allowed' })
    // Every answer, even a refusal, carries the browser permission header, or the app could not read it.
    expect(refused.headers.get('access-control-allow-origin')).toBe('*')
    expect(ai.calls.length).toBe(before)
  })

  it('sends the AI service exactly the agreed request and nothing else (checked on the wire)', async () => {
    const driver = await newDriver(['core', 'ai_basic', 'ai_body'])
    ai.calls.length = 0
    ai.answerWith('Go for something grilled with salad.')
    const answer = await call(driver, {
      message: 'What should I eat at a roadhouse?',
      facts: {
        shift: 'longhaul',
        timeOfDay: 'night',
        name: 'Jordan Example',
        email: 'jordan@example.com',
        employer: 'Example Haulage',
        activity: { streakDays: 6, tasksDone: 12, habitsTicked: 9, checkins: {} },
        body: { weightKg: { value: 98.4, daysAgo: 2 } },
      },
    })
    expect(answer.status).toBe(200)

    expect(ai.calls).toHaveLength(1)
    const sent = ai.calls[0]!
    expect(sent.method).toBe('POST')
    expect(sent.path).toBe('/v1/messages')
    // The body: the fixed settings, the standing rules, the few lines of context, and the message.
    expect(sent.body).toEqual({
      model: AI_SERVICE.defaultModel,
      max_tokens: AI_SERVICE.maxTokens,
      output_config: { effort: 'low' },
      fallbacks: 'default',
      system: [
        { type: 'text', text: content.aiCoach.systemPrompt },
        // Body numbers were agreed to. Activity was not, so it is missing even though the phone sent it.
        { type: 'text', text: 'Driver context\n- Shift today: long-haul trip\n- Time of day for the driver: night\n- Latest weight: 98.4 kg (2 days ago)' },
      ],
      messages: [{ role: 'user', content: 'What should I eat at a roadhouse?' }],
    })
    // The headers: our key for the AI service, the feature switch, and details of the server program. Nothing about the driver.
    expect(sent.headers['x-api-key'] ?? sent.headers.authorization).toContain(AI_KEY)
    expect(sent.headers['anthropic-beta']).toBe('server-side-fallback-2026-07-01')
    const everything = JSON.stringify(sent)
    for (const secret of [driver, 'Jordan', 'jordan@example.com', 'Example Haulage', signInFor(driver), SERVER_KEY, PUBLIC_KEY]) expect(everything, secret).not.toContain(secret)
    const known = /^(accept|accept-encoding|accept-language|anthropic-beta|anthropic-version|authorization|connection|content-length|content-type|host|user-agent|x-api-key|x-stainless-[a-z-]+)$/
    expect(Object.keys(sent.headers).filter((name) => !known.test(name))).toEqual([])
  })

  it('works from the app\'s own code, end to end', async () => {
    const driver = await newDriver()
    ai.calls.length = 0
    ai.answerWith('Wind down with the lights low, and keep the cab cool and dark.')
    const reply = await phoneFor(driver).askAi({ message: 'How do I wind down after night shift?', facts: { shift: 'night', timeOfDay: 'early' } })

    expect(reply.messages.map((m) => [m.role, m.flag, m.body])).toEqual([
      ['user', null, 'How do I wind down after night shift?'],
      ['assistant', null, 'Wind down with the lights low, and keep the cab cool and dark.'],
    ])
    for (const m of reply.messages) expect(m.createdAt).toMatch(STAMP)
    expect(reply.messages[0]!.createdAt < reply.messages[1]!.createdAt).toBe(true)
    expect(await savedChat(driver)).toEqual([
      { role: 'user', body: 'How do I wind down after night shift?', flag: null },
      { role: 'assistant', body: 'Wind down with the lights low, and keep the cab cool and dark.', flag: null },
    ])
    // The app asked for the function to run in Sydney.
    expect(supabase.functionCalls.at(-1)).toEqual({ regionHeader: 'ap-southeast-2', regionInAddress: 'ap-southeast-2' })
    // The second message carries the first as history.
    await phoneFor(driver).askAi({ message: 'And food before bed?', facts: { shift: 'night', timeOfDay: 'early' } })
    expect(ai.calls[1]!.body.messages).toEqual([
      { role: 'user', content: 'How do I wind down after night shift?' },
      { role: 'assistant', content: 'Wind down with the lights low, and keep the cab cool and dark.' },
      { role: 'user', content: 'And food before bed?' },
    ])
  })

  it('answers a red-flag message with a safety card, without asking the AI or saving anything', async () => {
    const driver = await newDriver()
    ai.calls.length = 0
    const reply = await phoneFor(driver).askAi({ message: 'I have chest pain', facts: { shift: 'day', timeOfDay: 'morning' } })
    expect(reply.messages.map((m) => [m.role, m.flag])).toEqual([['user', null], ['safety', 'emergency']])
    expect(ai.calls).toHaveLength(0)
    expect(await savedChat(driver)).toEqual([])
  })

  it('never shows an unsafe answer, or one the AI service declined to give', async () => {
    const driver = await newDriver()
    ai.answerWith('Take 2 tablets of ibuprofen with food.')
    const blocked = await phoneFor(driver).askAi({ message: 'My feet are sore', facts: {} })
    expect(blocked.messages.map((m) => [m.role, m.flag, m.body])).toEqual([['user', null, 'My feet are sore'], ['safety', 'refused', '']])

    ai.answerWith({ stop_reason: 'refusal', content: [] })
    const declined = await phoneFor(driver).askAi({ message: 'Something else', facts: {} })
    expect(declined.messages.map((m) => [m.role, m.flag])).toEqual([['user', null], ['safety', 'refused']])
    expect(JSON.stringify(await savedChat(driver))).not.toContain('ibuprofen')
  })

  it('reads only the plain words of an answer that also holds the AI\'s hidden working-out', async () => {
    const driver = await newDriver()
    ai.answerWith({
      stop_reason: 'end_turn',
      content: [
        { type: 'thinking', thinking: '', signature: 'abc' },
        { type: 'text', text: 'Have some water and a short walk.' },
      ],
    })
    const reply = await phoneFor(driver).askAi({ message: 'Feeling flat this arvo', facts: {} })
    expect(reply.messages[1]!.body).toBe('Have some water and a short walk.')
  })

  it('tells the app plainly when the daily limit is reached or the AI service is down', async () => {
    const driver = await newDriver()
    ai.answerWith({ status: 500 })
    ai.calls.length = 0
    await expect(phoneFor(driver).askAi({ message: 'Any tips?', facts: {} })).rejects.toMatchObject({ code: 'unknown' })
    // One retry, then give up. Nothing is saved.
    expect(ai.calls).toHaveLength(2)
    expect(await savedChat(driver)).toEqual([])

    ai.answerWith('A tip.')
    await db.asService((s) => s.run(`update public.ai_usage set count = $2 where user_id = $1`, [driver, content.aiCoach.limits.maxMessagesPerDay]))
    const limited = await phoneFor(driver).askAi({ message: 'Any tips?', facts: {} }).catch((error: unknown) => error)
    expect(limited).toBeInstanceOf(BackendError)
    expect((limited as BackendError).code).toBe('rate_limited')
  }, 60_000)

  it('keeps everything a driver typed, and every key, out of the server log', async () => {
    const log = await fn.logWith('"event":"answered"')
    expect(log).toContain('"event":"answered"')
    for (const secret of ['roadhouse', 'wind down', 'chest', 'feet', 'ibuprofen', 'Jordan', AI_KEY, SERVER_KEY, 'signed-in.']) expect(log, secret).not.toContain(secret)
  })

  it('says "not set up" instead of failing oddly when the AI key has not been added yet', async () => {
    const { ANTHROPIC_API_KEY: _left_out, ...withoutAiKey } = settings()
    const bare = await startFunction(withoutAiKey)
    try {
      const driver = await newDriver()
      const answer = await fetch(bare.url, { method: 'POST', headers: { Authorization: `Bearer ${signInFor(driver)}`, 'Content-Type': 'application/json' }, body: '{"message":"hello"}' })
      expect(answer.status).toBe(503)
      expect(await answer.json()).toEqual({ error: 'not_set_up' })
      expect(await bare.logWith('"event":"not_set_up"')).toContain('"event":"not_set_up"')
    } finally {
      await bare.stop()
    }
  }, START_TIMEOUT)
})
