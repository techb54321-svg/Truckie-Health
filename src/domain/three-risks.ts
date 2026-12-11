/**
 * The three lights and the one change: what the Today screen is built around.
 *
 *   Three checks   Sleep, Diabetes risk and Blood pressure. Each is done once and turns into
 *                  a light. The app offers them one at a time.
 *   One change     one small habit, picked for a light and ticked with one tap a day. After a
 *                  week the app asks: keep going, or try another?
 *   One button     the Today screen never has more than one main button. todayFocus picks
 *                  what it is for.
 *
 * Which numbers belong to which light, and which habits are offered for it, is health content
 * (health-content/front-door.ts and one-change.ts). This file only applies it.
 * Pure functions: nothing here is saved or sent, and nothing here scores a driver.
 */
import type { Content } from '../../health-content/index.ts'
import type { Light } from '../../health-content/schema.ts'
import type { Habit, HabitLog } from '../data/types.ts'
import { addDays, type LocalDate } from './dates.ts'
import type { FollowUpCard } from './follow-up.ts'
import { goalNow, type Goal, type GoalId, type GoalNow, type MemberId, type MemberNow } from './front-door.ts'
import { checkNotNowKey, type CheckId, type CheckReason } from './today-plan.ts'

type ChangeRules = Pick<Content['oneChange'], 'weekDays' | 'lights'>
/** One habit on offer for a light, with the line that says why. */
export type ChangeOption = Content['oneChange']['lights'][number]['options'][number]

// ---- The three lights -------------------------------------------------------

/** One of the three lights, as the Today screen shows it. */
export interface RiskRow {
  goal: Goal
  /** Its light, and how many of its numbers are red, amber or not checked yet. */
  now: GoalNow
  /** Every check this light needs has been done at least once. */
  checked: boolean
  /** The check still to do for this light. null once it is checked. */
  check: CheckId | null
  /** That check was put off with "Not now", and the day it may come back has not come yet. */
  putOff: boolean
}

export interface RiskInput {
  /** What the app knows about each number and check right now. Missing from the list = never done. */
  known: readonly MemberNow[]
  /** Leaves out anything switched off in app.settings.ts (the snore check, say). */
  available?: (id: MemberId) => boolean
  /** Everything put off with "Not now", and the day each may come back. */
  hiddenUntil: Readonly<Record<string, LocalDate>>
  today: LocalDate
}

/** Where the driver stands on each of the three lights, in the order the app shows them. */
export function riskRows(goals: readonly Goal[], input: RiskInput): RiskRow[] {
  const available = input.available ?? (() => true)
  return goals.map((goal) => {
    const now = goalNow(goal, input.known, available)
    const optional: readonly string[] = goal.optional
    // Optional numbers (waist and weight) never hold a light back. They come later, with the monthly service.
    const check = (goal.members as readonly MemberId[]).find((id) => available(id) && !optional.includes(id) && !input.known.some((m) => m.id === id)) ?? null
    const until = check ? input.hiddenUntil[checkNotNowKey(check)] : undefined
    return { goal, now, checked: now.missing === 0, check, putOff: until !== undefined && until > input.today }
  })
}

const RANK: Record<Light, number> = { green: 1, amber: 2, red: 3 }

/**
 * The number or check that a light's colour comes from: the one with the worst light in its
 * group (the first listed, when two are the same). null when nothing in the group is done:
 * the Today screen uses that to say "Not checked yet" in place of a light.
 */
export function leadMember(goal: Goal, known: readonly MemberNow[], available: (id: MemberId) => boolean = () => true): MemberId | null {
  let lead: MemberNow | null = null
  for (const id of goal.members as readonly MemberId[]) {
    if (!available(id)) continue
    const member = known.find((m) => m.id === id)
    if (!member) continue
    const rank = member.light ? RANK[member.light] : 0
    if (!lead || rank > (lead.light ? RANK[lead.light] : 0)) lead = member
  }
  return lead?.id ?? null
}

/** How many of the three lights have had every check done. */
export function risksChecked(rows: readonly Pick<RiskRow, 'checked'>[]): number {
  return rows.filter((r) => r.checked).length
}

// ---- The one change ---------------------------------------------------------

export interface ChangeDay {
  date: LocalDate
  done: boolean
  isToday: boolean
  /** A day that has not come yet. */
  ahead: boolean
}

/** The driver's one change, and how its week is going. */
export interface ChangeNow {
  habitKey: string
  /** The first day of this week of the change. */
  startedOn: LocalDate
  /** The days of the week, first day first, with a tick for each day it was done. */
  days: ChangeDay[]
  /** How many of those days are ticked. */
  ticked: number
  doneToday: boolean
  /** The week is over: time to ask "keep going, or try another?". */
  reviewDue: boolean
}

/** The habits on offer, in the order the app lists them. A habit offered for two lights is counted once. */
function optionOrder(rules: ChangeRules): string[] {
  return [...new Set(rules.lights.flatMap((light) => light.options.map((o): string => o.habit)))]
}

/**
 * The driver's one change right now: the habit that is switched on. If more than one is
 * switched on (habits picked before the app went to one at a time), it is the one started
 * last. null when none is switched on.
 *   habitKeys  the habits the app knows (health-content/habits.ts). Anything else is ignored.
 */
export function changeNow(rules: ChangeRules, habitKeys: readonly string[], habits: readonly Pick<Habit, 'habitKey' | 'active' | 'startedOn'>[], logs: readonly Pick<HabitLog, 'habitKey' | 'localDate' | 'done'>[], today: LocalDate): ChangeNow | null {
  const order = optionOrder(rules)
  const place = (key: string) => {
    const at = order.indexOf(key)
    return at === -1 ? order.length : at
  }
  const [current] = habits
    .filter((h) => h.active && habitKeys.includes(h.habitKey))
    .sort((a, b) => b.startedOn.localeCompare(a.startedOn) || place(a.habitKey) - place(b.habitKey) || a.habitKey.localeCompare(b.habitKey))
  if (!current) return null

  // A phone whose clock was wound back could have a start day that has not come yet. Treat it as today.
  const startedOn = current.startedOn > today ? today : current.startedOn
  const ticks = new Set(logs.filter((l) => l.habitKey === current.habitKey && l.done).map((l) => l.localDate))
  const days = Array.from({ length: rules.weekDays }, (_, i): ChangeDay => {
    const date = addDays(startedOn, i)
    return { date, done: ticks.has(date), isToday: date === today, ahead: date > today }
  })
  return {
    habitKey: current.habitKey,
    startedOn,
    days,
    ticked: days.filter((d) => d.done).length,
    doneToday: ticks.has(today),
    reviewDue: today > addDays(startedOn, rules.weekDays - 1),
  }
}

/** Which light a habit is offered for, and the line that says why. null for a habit that is not on offer. */
export function changeOption(rules: ChangeRules, habitKey: string, prefer?: GoalId | null): { goal: GoalId; lead: string; option: ChangeOption } | null {
  const hits = rules.lights.flatMap((light) => light.options.filter((o) => o.habit === habitKey).map((option) => ({ goal: light.goal as GoalId, lead: light.lead as string, option: option as ChangeOption })))
  return hits.find((h) => h.goal === prefer) ?? hits[0] ?? null
}

export interface ChangeSuggestion {
  /** The light to start with. */
  goal: GoalId
  /** The habit the app suggests for it. */
  habit: string
  /** That light is amber or red, so its group gets the "good place to start" tag. */
  flagged: boolean
}

/**
 * The change the app suggests: for a red light first, then an amber one. Two lights of the
 * same colour go in the order they are listed. With no amber or red light it is simply the
 * first group. "not" is a habit to steer away from: the one the driver has just done a week of.
 * The driver can always pick any habit, for any light.
 */
export function suggestChange(rules: ChangeRules, rows: readonly { goal: Pick<Goal, 'id'>; now: Pick<GoalNow, 'light'> }[], not: string | null = null): ChangeSuggestion {
  const lightOf = (goal: string) => rows.find((r) => r.goal.id === goal)?.now.light ?? null
  const first = rules.lights.find((l) => lightOf(l.goal) === 'red') ?? rules.lights.find((l) => lightOf(l.goal) === 'amber') ?? rules.lights[0]
  if (!first) throw new Error('The one-change content must list at least one light')
  const option = first.options.find((o) => o.habit !== not) ?? first.options[0]
  if (!option) throw new Error('Each light in the one-change content must offer at least one habit')
  const light = lightOf(first.goal)
  return { goal: first.goal, habit: option.habit, flagged: light === 'red' || light === 'amber' }
}

/**
 * The habit that is picked when the "Your one change" screen opens.
 *
 * A change that is still running is its own pick. Nothing can be started until the driver taps
 * a different habit, so one stray tap on the big button cannot swap it and start its week again.
 * With no change running, or a week that is up, the pick is the app's suggestion: starting takes one tap.
 *
 * null when the running change is not on offer for any light (a habit picked before the app
 * went to one at a time): nothing is picked.
 */
export function firstPick(rules: ChangeRules, change: Pick<ChangeNow, 'habitKey' | 'reviewDue'> | null, suggestion: Pick<ChangeSuggestion, 'goal' | 'habit'>): { goal: GoalId; habit: string } | null {
  if (!change || change.reviewDue) return { goal: suggestion.goal, habit: suggestion.habit }
  // A habit offered for two lights: the card under the light the screen lists first.
  const now = changeOption(rules, change.habitKey, suggestion.goal)
  return now ? { goal: now.goal, habit: change.habitKey } : null
}

// ---- The one main button ----------------------------------------------------

/** What the Today screen's one main button is for. */
export type Focus =
  /** A GP reminder: "see a doctor today", "see your GP soon", a routine "see your GP", or "been yet?". */
  | { kind: 'gp' }
  /** The next check that has never been done. */
  | { kind: 'check'; goal: GoalId; check: CheckId }
  /** The one change: pick one, look back on a week of it, or tick today. */
  | { kind: 'change'; step: 'pick' | 'review' | 'tick' }
  /** A check that is due again: a yearly check, or the monthly service. */
  | { kind: 'recheck'; check: CheckId; why: CheckReason }
  /** Nothing left to ask for today. */
  | { kind: 'done' }

export interface FocusInput {
  /** The GP reminder, already worked out (see follow-up.ts). */
  gp: FollowUpCard | null
  rows: readonly Pick<RiskRow, 'goal' | 'check' | 'putOff'>[]
  /** The driver's one change. null when none is switched on. */
  change: Pick<ChangeNow, 'doneToday' | 'reviewDue'> | null
  /** The next check that is due again. null when none is. */
  recheck: { check: CheckId; why: CheckReason } | null
}

/** True for the two reminders that come before a first check: "see a doctor today" and "see your GP soon". */
export function gpComesFirst(gp: FollowUpCard | null): boolean {
  return gp?.kind === 'see-gp' && (gp.action === 'urgent' || gp.action === 'gp-soon')
}

/**
 * Picks what the ONE main button on the Today screen is for, most important first:
 *   1. "See a doctor today" or "See your GP soon"
 *   2. the next check that has never been done (and has not been put off)
 *   3. any other GP reminder
 *   4. the one change: pick one, then look back after a week, then tick today
 *   5. a check that is due again
 * Everything else stays on the screen as a quiet row. It is never hidden by this.
 */
export function todayFocus(input: FocusInput): Focus {
  if (gpComesFirst(input.gp)) return { kind: 'gp' }
  const first = input.rows.find((r) => r.check !== null && !r.putOff)
  if (first?.check) return { kind: 'check', goal: first.goal.id, check: first.check }
  if (input.gp) return { kind: 'gp' }
  if (!input.change) return { kind: 'change', step: 'pick' }
  if (input.change.reviewDue) return { kind: 'change', step: 'review' }
  if (!input.change.doneToday) return { kind: 'change', step: 'tick' }
  if (input.recheck) return { kind: 'recheck', ...input.recheck }
  return { kind: 'done' }
}
