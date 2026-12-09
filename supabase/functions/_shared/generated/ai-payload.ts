// GENERATED FILE. Do not edit by hand: your change would be overwritten.
// Made by scripts/sync-generated.ts from src/domain/ai-payload.ts.
// To change it, edit the original and run: npm run content:sync

/**
 * EXACTLY what is sent to the AI coach is decided in this file. Nothing else adds to it.
 * AI-DATA.md describes it in plain words, and a test checks the two agree.
 *
 * This file is used in the app (to show the driver a preview) and in the server function
 * that calls the AI. A copy is generated for the server, so THIS FILE MUST NOT IMPORT ANYTHING.
 *
 * What is sent:
 *   always (once the driver has switched the AI coach on):
 *     - the message the driver typed, and up to the last 10 chat messages
 *     - shift type today (day, night, long-haul or day off)
 *     - time of day (early, morning, afternoon, evening or night)
 *   only if the driver switched on "activity":
 *     - program name and day number, check-in streak, and counts for the last 7 days
 *   only if the driver switched on "body check numbers":
 *     - latest blood pressure, waist and weight, and average sleep hours
 * Never sent: name, email, phone, account id, employer, location, date of birth,
 * AUSDRISK answers or score, medical due date, coach chat, or anything else.
 *
 * A message that sets off a safety card (an emergency, a mental-health crisis or a medicine
 * question) is never sent to the AI at all.
 */

/**
 * Settings for the AI service itself. None of these carry anything about the driver.
 * They were chosen for the model named here; if the model is changed, check them again.
 */
export const AI_SERVICE = {
  /** Which AI model answers. The server can be told to use another one (AI_COACH_MODEL). */
  defaultModel: 'claude-opus-5-5',
  /**
   * The most the AI may write for one answer, counted in "tokens" (roughly 4 letters each).
   * It includes the AI's own working-out, which is never shown. It also caps the cost of one answer.
   */
  maxTokens: 4000,
  /** How long the AI thinks before it answers. "low" is quick and suits a short tip. */
  effort: 'low',
  /**
   * If the AI model wrongly declines a harmless question, the AI service may try once more
   * on its own back-up model. The same request goes to the same company. Nothing extra is sent.
   */
  fallbacks: 'default',
  fallbackSwitch: 'server-side-fallback-2026-07-01',
} as const

export const AI_SHIFTS = ['off', 'day', 'night', 'longhaul'] as const
export type AiShift = (typeof AI_SHIFTS)[number]
export const AI_TIMES = ['early', 'morning', 'afternoon', 'evening', 'night'] as const
export type AiTimeOfDay = (typeof AI_TIMES)[number]
export const AI_AREAS = ['eat', 'move', 'sleep', 'mind', 'checkups'] as const
export type AiArea = (typeof AI_AREAS)[number]

/** The three switches the driver controls. */
export interface AiConsents {
  basic: boolean
  activity: boolean
  body: boolean
}

export interface AiCheckinCounts {
  good: number
  ok: number
  rough: number
}

export interface AiActivityFacts {
  programId: string | null
  programDay: number | null
  streakDays: number
  checkins: Partial<Record<AiArea, AiCheckinCounts>>
  tasksDone: number
  habitsTicked: number
}

export interface AiBodyFacts {
  bloodPressure?: { systolic: number; diastolic: number; daysAgo: number }
  waistCm?: { value: number; daysAgo: number }
  weightKg?: { value: number; daysAgo: number }
  sleepHoursAverage?: { value: number }
}

export interface AiFacts {
  shift: AiShift
  timeOfDay: AiTimeOfDay
  activity?: AiActivityFacts
  body?: AiBodyFacts
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function num(v: unknown, min: number, max: number, decimals = 0): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) return undefined
  const f = 10 ** decimals
  return Math.round(v * f) / f
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[]): T | undefined {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : undefined
}

/**
 * The gatekeeper. Takes whatever the phone sent and returns ONLY the allowed facts:
 *   - anything the driver has not agreed to is dropped
 *   - anything that is not a plain number or a known word is dropped (no free text gets through)
 *   - numbers outside sensible limits are dropped
 * Returns null if the AI coach is switched off.
 */
export function allowedFacts(raw: unknown, consents: AiConsents, knownProgramIds: readonly string[] = []): AiFacts | null {
  if (!consents.basic) return null
  const input = isObject(raw) ? raw : {}
  const facts: AiFacts = {
    shift: oneOf(input.shift, AI_SHIFTS) ?? 'day',
    timeOfDay: oneOf(input.timeOfDay, AI_TIMES) ?? 'morning',
  }

  if (consents.activity && isObject(input.activity)) {
    const a = input.activity
    const checkins: Partial<Record<AiArea, AiCheckinCounts>> = {}
    if (isObject(a.checkins)) {
      for (const area of AI_AREAS) {
        const c = a.checkins[area]
        if (!isObject(c)) continue
        checkins[area] = { good: num(c.good, 0, 7) ?? 0, ok: num(c.ok, 0, 7) ?? 0, rough: num(c.rough, 0, 7) ?? 0 }
      }
    }
    const programId = typeof a.programId === 'string' && knownProgramIds.includes(a.programId) ? a.programId : null
    facts.activity = {
      programId,
      programDay: programId ? (num(a.programDay, 1, 400) ?? null) : null,
      streakDays: num(a.streakDays, 0, 2000) ?? 0,
      checkins,
      tasksDone: num(a.tasksDone, 0, 21) ?? 0,
      habitsTicked: num(a.habitsTicked, 0, 35) ?? 0,
    }
  }

  if (consents.body && isObject(input.body)) {
    const b = input.body
    const body: AiBodyFacts = {}
    if (isObject(b.bloodPressure)) {
      const systolic = num(b.bloodPressure.systolic, 60, 260)
      const diastolic = num(b.bloodPressure.diastolic, 30, 160)
      const daysAgo = num(b.bloodPressure.daysAgo, 0, 3650)
      if (systolic !== undefined && diastolic !== undefined && daysAgo !== undefined) body.bloodPressure = { systolic, diastolic, daysAgo }
    }
    if (isObject(b.waistCm)) {
      const value = num(b.waistCm.value, 40, 250, 1)
      const daysAgo = num(b.waistCm.daysAgo, 0, 3650)
      if (value !== undefined && daysAgo !== undefined) body.waistCm = { value, daysAgo }
    }
    if (isObject(b.weightKg)) {
      const value = num(b.weightKg.value, 30, 350, 1)
      const daysAgo = num(b.weightKg.daysAgo, 0, 3650)
      if (value !== undefined && daysAgo !== undefined) body.weightKg = { value, daysAgo }
    }
    if (isObject(b.sleepHoursAverage)) {
      const value = num(b.sleepHoursAverage.value, 0, 24, 1)
      if (value !== undefined) body.sleepHoursAverage = { value }
    }
    if (Object.keys(body).length > 0) facts.body = body
  }
  return facts
}

const SHIFT_WORDS: Record<AiShift, string> = { off: 'day off', day: 'day shift', night: 'night shift', longhaul: 'long-haul trip' }
const TIME_WORDS: Record<AiTimeOfDay, string> = {
  early: 'early morning',
  morning: 'morning',
  afternoon: 'afternoon',
  evening: 'evening',
  night: 'night',
}
const AREA_WORDS: Record<AiArea, string> = { eat: 'Eat', move: 'Move', sleep: 'Sleep', mind: 'Mind', checkups: 'Check-ups' }

function ago(days: number): string {
  if (days === 0) return 'today'
  if (days === 1) return 'yesterday'
  return `${days} days ago`
}

/**
 * Writes the facts as a few plain lines. This text is what the AI is given about the driver.
 * `programNames` turns a program id into its name (names come from health-content, never from the phone).
 */
export function buildDriverContext(facts: AiFacts, programNames: Readonly<Record<string, string>> = {}): string {
  const lines: string[] = ['Driver context', `- Shift today: ${SHIFT_WORDS[facts.shift]}`, `- Time of day for the driver: ${TIME_WORDS[facts.timeOfDay]}`]
  const a = facts.activity
  if (a) {
    const name = a.programId ? programNames[a.programId] : undefined
    if (name) lines.push(`- Program: ${name}${a.programDay ? ` (day ${a.programDay})` : ''}`)
    lines.push(`- Check-in streak: ${a.streakDays} ${a.streakDays === 1 ? 'day' : 'days'}`)
    const parts: string[] = []
    for (const area of AI_AREAS) {
      const c = a.checkins[area]
      if (!c || c.good + c.ok + c.rough === 0) continue
      parts.push(`${AREA_WORDS[area]} ${c.good} good, ${c.ok} OK, ${c.rough} rough`)
    }
    if (parts.length > 0) lines.push(`- Daily check-ins, last 7 days: ${parts.join('; ')}`)
    lines.push(`- Daily tasks done, last 7 days: ${a.tasksDone}`)
    lines.push(`- Habits ticked, last 7 days: ${a.habitsTicked}`)
  }
  const b = facts.body
  if (b) {
    if (b.bloodPressure) lines.push(`- Latest blood pressure: ${b.bloodPressure.systolic}/${b.bloodPressure.diastolic} (${ago(b.bloodPressure.daysAgo)})`)
    if (b.waistCm) lines.push(`- Latest waist: ${b.waistCm.value} cm (${ago(b.waistCm.daysAgo)})`)
    if (b.weightKg) lines.push(`- Latest weight: ${b.weightKg.value} kg (${ago(b.weightKg.daysAgo)})`)
    if (b.sleepHoursAverage) lines.push(`- Average sleep, last 7 days: ${b.sleepHoursAverage.value} hours`)
  }
  return lines.join('\n')
}

export interface AiChatMessage {
  role: 'user' | 'assistant'
  text: string
}

/**
 * Tidies the chat history for the AI: newest messages only, starting with the driver,
 * and strictly taking turns (driver, AI, driver, AI…).
 */
export function tidyHistory(history: readonly AiChatMessage[], keep: number): AiChatMessage[] {
  const out: AiChatMessage[] = []
  for (const m of history.slice(-keep)) {
    const text = m.text.trim()
    if (!text) continue
    const last = out[out.length - 1]
    if (last && last.role === m.role) last.text = `${last.text}\n${text}`
    else out.push({ role: m.role, text })
  }
  while (out[0] && out[0].role !== 'user') out.shift()
  while (out.length > 0 && out[out.length - 1]!.role !== 'assistant') out.pop()
  return out
}

/** A saved chat row, as the server keeps it. */
export interface StoredChatRow {
  role: string
  body: string
}

/**
 * Picks what the AI is shown from the saved chat (oldest first):
 *   - only what the driver typed and what the AI answered
 *   - a question that ended in a safety card or a blocked reply is left out, card and all
 */
export function historyFromStored(rows: readonly StoredChatRow[]): AiChatMessage[] {
  const out: AiChatMessage[] = []
  for (const row of rows) {
    if (row.role === 'user' || row.role === 'assistant') out.push({ role: row.role, text: row.body })
    else if (out[out.length - 1]?.role === 'user') out.pop()
  }
  return out
}

export interface AiRequestInput {
  model: string
  maxTokens: number
  systemPrompt: string
  context: string
  history: readonly AiChatMessage[]
  message: string
  maxMessageChars: number
  historyMessages: number
}

/**
 * The complete request sent to the AI service. If it is not in here, it is not sent.
 * The server hands this object to the AI company's own code library exactly as it is.
 *
 *   model, max_tokens, output_config, fallbacks, betas   settings (see AI_SERVICE above)
 *   system     the standing safety instructions, then the few lines of driver context
 *   messages   the recent chat, then the new message
 */
export function buildAiRequest(input: AiRequestInput) {
  const message = input.message.trim().slice(0, input.maxMessageChars)
  const messages = [
    ...tidyHistory(input.history, input.historyMessages).map((m) => ({ role: m.role, content: m.text })),
    { role: 'user' as const, content: message },
  ]
  return {
    model: input.model,
    max_tokens: input.maxTokens,
    output_config: { effort: AI_SERVICE.effort },
    fallbacks: AI_SERVICE.fallbacks,
    betas: [AI_SERVICE.fallbackSwitch],
    system: [
      { type: 'text' as const, text: input.systemPrompt },
      { type: 'text' as const, text: input.context },
    ],
    messages,
  }
}

export type AiRequest = ReturnType<typeof buildAiRequest>

/** The parts of the AI service's answer that the server reads. */
export interface AiAnswer {
  stop_reason: string | null
  content: ReadonlyArray<{ type: string; text?: string }>
}

export type AiOutcome = { kind: 'reply'; text: string } | { kind: 'declined' } | { kind: 'failed'; why: 'cut_off' | 'empty' | 'too_long' }

/**
 * Reads the AI service's answer.
 *   - "declined": the AI service refused the question. The driver sees the fixed "can't help with that" message.
 *   - "failed":   the answer was cut short, empty or far too long. Nothing is shown and nothing is saved.
 *   - "reply":    the words to check and then show. Only plain text is read. The AI's hidden working-out is ignored.
 */
export function readAiAnswer(answer: AiAnswer, maxReplyChars: number): AiOutcome {
  if (answer.stop_reason === 'refusal') return { kind: 'declined' }
  if (answer.stop_reason !== 'end_turn') return { kind: 'failed', why: 'cut_off' }
  const text = answer.content
    .filter((block) => block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n')
    .trim()
  if (!text) return { kind: 'failed', why: 'empty' }
  if (text.length > maxReplyChars) return { kind: 'failed', why: 'too_long' }
  return { kind: 'reply', text }
}

/** Plain-language list of what will be sent, for the "What the AI can see" screen. */
export function whatIsSent(consents: AiConsents): { always: boolean; activity: boolean; body: boolean } {
  return { always: consents.basic, activity: consents.basic && consents.activity, body: consents.basic && consents.body }
}
