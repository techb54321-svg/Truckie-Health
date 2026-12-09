/**
 * The AI coach, step by step. This is the part that runs on the server.
 *
 * A driver's message only reaches the AI if it gets through every step, in this order:
 *
 *   1. The message is in the right shape (a short piece of text).
 *   2. The database confirms who is signed in, that they are a driver who agreed to the
 *      core consent, and that they switched the AI coach on. Otherwise: stop.
 *   3. The message is checked for red-flag words. An emergency, a mental-health crisis or a
 *      medicine question gets a fixed safety answer. The AI is NOT asked, and nothing is saved.
 *   4. The daily limit is checked, so one account cannot run up a large bill.
 *   5. Only the facts the driver agreed to share are kept. Everything else the phone sent is dropped.
 *   6. The AI is asked, with the standing safety instructions in front of the message.
 *   7. The AI's answer is checked. A dose, medicine advice or a diagnosis is never shown;
 *      the driver gets a fixed "talk to your GP or pharmacist" message instead.
 *   8. The question and the answer are saved, and sent back to the phone.
 *
 * Exactly what is sent to the AI is decided in generated/ai-payload.ts (a copy of
 * src/domain/ai-payload.ts) and described in plain words in AI-DATA.md.
 *
 * This file knows nothing about the database or the AI service. It is handed those as
 * "ports", so the tests can run every step with pretend ones (tests/server/ai-coach.test.ts).
 */
import { AI_SERVICE, allowedFacts, buildAiRequest, buildDriverContext, historyFromStored, readAiAnswer, type AiAnswer, type AiRequest } from './generated/ai-payload.ts'
import { coachContent } from './generated/content.ts'
import { replyIsSafe, screenMessage } from './generated/screen.ts'

/** Why a safety answer was shown instead of an AI answer. */
export type ChatFlag = 'emergency' | 'mental_health' | 'medicine' | 'refused'

/** One line of the AI chat, as the database keeps it. */
export interface ChatRow {
  id: string
  /** 'user' = what the driver typed, 'assistant' = the AI's answer, 'safety' = a fixed safety answer. */
  role: 'user' | 'assistant' | 'safety'
  body: string
  flag: ChatFlag | null
  created_at: string
}

export type NewChatRow = Omit<ChatRow, 'id'>

/** The database's answer to "who is asking, and what did they agree to?" */
export interface CoachSettings {
  userId: string | null
  allowed: boolean
  activity: boolean
  body: boolean
}

export type LogDetail = Record<string, string | number | boolean | null>

export interface CoachPorts {
  /** Asks the database who is signed in and what they agreed to. Null means: not signed in. */
  whoIsAsking(): Promise<CoachSettings | null>
  /** Counts one more AI message for today. False means the daily limit is used up. */
  takeQuota(userId: string, dailyLimit: number): Promise<boolean>
  /** The driver's newest saved chat lines, newest first. */
  recentChat(userId: string, count: number): Promise<Array<Pick<ChatRow, 'role' | 'body'>>>
  saveChat(userId: string, rows: NewChatRow[]): Promise<ChatRow[]>
  /** Sends the request to the AI service and returns its answer. */
  askAi(request: AiRequest): Promise<AiAnswer>
  now(): Date
  newId(): string
  /** A line for the server log. It is never given the driver's words or anything about the driver. */
  log(event: string, detail?: LogDetail): void
}

export interface CoachOptions {
  /** Which AI model to ask. */
  model: string
}

export interface CoachResult {
  /** The web status code: 200 worked, 4xx the request was turned away, 5xx something broke. */
  status: number
  body: { messages: ChatRow[] } | { error: string }
}

/** A request bigger than this is turned away before it is even read. A real one is far smaller. */
export const MAX_REQUEST_CHARS = 20_000
/** The longest text the chat table accepts. */
const MAX_BODY_CHARS = 4000

const stop = (status: number, error: string): CoachResult => ({ status, body: { error } })

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** What went wrong, without any of the wording (an error message could repeat what the driver typed). */
function describeError(error: unknown): LogDetail {
  const e = error as { name?: unknown; status?: unknown } | null
  return { name: typeof e?.name === 'string' ? e.name : 'unknown', status: typeof e?.status === 'number' ? e.status : null }
}

export async function handleCoachMessage(input: unknown, ports: CoachPorts, options: CoachOptions): Promise<CoachResult> {
  const limits = coachContent.limits

  // 1. The right shape.
  if (!isObject(input) || typeof input.message !== 'string') return stop(400, 'bad_request')
  const message = input.message.trim().slice(0, limits.maxMessageChars)
  if (!message) return stop(400, 'bad_request')

  try {
    // 2. Who is asking, and did they agree?
    const who = await ports.whoIsAsking()
    if (!who || !who.userId) return stop(401, 'not_signed_in')
    if (!who.allowed) return stop(403, 'not_allowed')
    const userId = who.userId

    const at = ports.now().getTime()
    const asked: NewChatRow = { role: 'user', body: message, flag: null, created_at: new Date(at).toISOString() }
    const answerRow = (role: 'assistant' | 'safety', body: string, flag: ChatFlag | null): NewChatRow => ({ role, body, flag, created_at: new Date(at + 1).toISOString() })

    // 3. Red-flag words: a fixed safety answer. The AI is not asked and nothing is saved.
    //    (The phone fills in the wording of the card, so it can be shown in the driver's language.)
    const flag = screenMessage(message, coachContent.screen)
    if (flag) {
      ports.log('safety_card', { flag })
      return { status: 200, body: { messages: [asked, answerRow('safety', '', flag)].map((row) => ({ id: ports.newId(), ...row })) } }
    }

    // 4. The daily limit.
    if (!(await ports.takeQuota(userId, limits.maxMessagesPerDay))) return stop(429, 'daily_limit')

    // 5. Only what the driver agreed to share.
    const facts = allowedFacts(input.facts, { basic: true, activity: who.activity, body: who.body }, Object.keys(coachContent.programNames))
    if (!facts) return stop(403, 'not_allowed')
    const recent = await ports.recentChat(userId, limits.historyMessages * 2 + 2)

    // 6. Ask the AI.
    const request = buildAiRequest({
      model: options.model,
      maxTokens: AI_SERVICE.maxTokens,
      systemPrompt: coachContent.systemPrompt,
      context: buildDriverContext(facts, coachContent.programNames),
      history: historyFromStored([...recent].reverse()),
      message,
      maxMessageChars: limits.maxMessageChars,
      historyMessages: limits.historyMessages,
    })
    let answer: AiAnswer
    try {
      answer = await ports.askAi(request)
    } catch (error) {
      ports.log('ai_error', describeError(error))
      return stop(502, 'ai_unavailable')
    }

    // 7. Check the answer before anyone sees it.
    const outcome = readAiAnswer(answer, MAX_BODY_CHARS)
    if (outcome.kind === 'failed') {
      ports.log('ai_answer_unusable', { why: outcome.why })
      return stop(502, 'ai_unavailable')
    }
    const safe = outcome.kind === 'reply' && replyIsSafe(outcome.text, coachContent.replyMustNotMatch)
    const reply = outcome.kind === 'reply' && safe ? answerRow('assistant', outcome.text, null) : answerRow('safety', '', 'refused')
    ports.log('answered', { rules: coachContent.version, model: options.model, result: outcome.kind === 'declined' ? 'declined_by_ai' : safe ? 'shown' : 'blocked_by_check' })

    // 8. Save, and send back. The question always comes first.
    const saved = await ports.saveChat(userId, [asked, reply])
    if (saved.length !== 2) throw new Error('save')
    return { status: 200, body: { messages: [...saved].sort((a, b) => Number(a.role !== 'user') - Number(b.role !== 'user')) } }
  } catch (error) {
    ports.log('server_error', describeError(error))
    return stop(500, 'server_error')
  }
}

/** The headers the app's own code library sends with a call. A browser asks permission for each one first. */
const ALLOWED_HEADERS = 'authorization, x-client-info, apikey, content-type, x-region, x-retry-count, traceparent, tracestate, baggage'

/**
 * Tells a web browser which web pages may call the AI coach.
 * `allowedOrigins` is an optional list of web addresses, separated by commas (the ALLOWED_ORIGINS setting).
 *   - no list: any page may call. That is safe on its own, because every call still needs a driver's own sign-in.
 *   - a list:  only pages at those addresses may call. Any other page gets no permission, so the browser refuses.
 */
export function corsHeaders(origin: string | null, allowedOrigins: string | undefined): Record<string, string> {
  const base = { 'Access-Control-Allow-Headers': ALLOWED_HEADERS, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Max-Age': '86400' }
  const tidy = (address: string) => address.trim().replace(/\/+$/, '').toLowerCase()
  const list = (allowedOrigins ?? '').split(',').map(tidy).filter(Boolean)
  if (list.length === 0) return { ...base, 'Access-Control-Allow-Origin': '*' }
  const allowed = origin !== null && list.includes(tidy(origin))
  return { ...base, Vary: 'Origin', ...(allowed ? { 'Access-Control-Allow-Origin': origin } : {}) }
}

/**
 * Supabase hands a server function its keys in one of two forms, depending on the age of the project:
 * a list in JSON form with a "default" entry (new), or a plain value (old). This reads either.
 */
export function readKey(list: string | undefined, plain: string | undefined): string | undefined {
  if (list) {
    try {
      const value = (JSON.parse(list) as { default?: unknown } | null)?.default
      if (typeof value === 'string' && value) return value
    } catch {
      // Not a list after all. Fall through to the plain value.
    }
  }
  return plain || undefined
}
