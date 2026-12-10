/**
 * The GP list: what the app has told the driver to see a GP about, and whether they have been.
 *
 * Why it exists: "see your GP" on a screen is only the first step. Health checks help only
 * when people get to care afterwards. So the app keeps one short list, reminds gently, and
 * lets the driver say "booked" or "been". Nothing here earns points, and nothing leaves the
 * driver's own account.
 *
 * The numbers (how long a reminder stays quiet, and so on) live in health-content/follow-up.ts.
 * This file only applies them.
 */
import type { Action } from '../../health-content/schema.ts'
import type { FollowUp, FollowUpTopic } from '../data/types.ts'
import { addDays, daysBetween, type LocalDate } from './dates.ts'

/** The actions that put something on the GP list (see health-content/schema.ts). */
export type GpAction = Extract<Action, 'gp' | 'gp-soon' | 'urgent'>

const STRENGTH: Record<GpAction, number> = { gp: 1, 'gp-soon': 2, urgent: 3 }

export function isGpAction(action: Action | null | undefined): action is GpAction {
  return action === 'gp' || action === 'gp-soon' || action === 'urgent'
}

/** One thing the app is telling the driver to see a GP about right now. */
export interface GpFlag {
  topic: FollowUpTopic
  action: GpAction
  /** The day of the reading or check that says so. */
  since: LocalDate
}

/** The part of health-content/follow-up.ts this file needs. */
export interface FollowUpRules {
  topics: readonly { id: string; onList: boolean }[]
  timing: {
    /** "Not now" hides the reminder for this many days. There is none for "urgent" on purpose. */
    snoozeDays: { gp: number; 'gp-soon': number }
    /** After "I've booked", how long before the app asks "been yet?". */
    askAfterBookedDays: number
    /** After "I've been", how long a routine reminder for the same thing stays away. */
    quietDaysAfterSeen: number
    /** After "Stop reminding me", how long a routine reminder for the same thing stays away. */
    quietDaysAfterDropped: number
  }
}

type Row = Pick<FollowUp, 'id' | 'topic' | 'raisedOn' | 'status' | 'statusOn' | 'remindOn' | 'deleted'>

/** On the list right now: not yet seen, not stopped, not deleted. */
export function isActive(row: Pick<FollowUp, 'status' | 'deleted'>): boolean {
  return !row.deleted && (row.status === 'open' || row.status === 'booked')
}

/** The topics that may go on the list, in the order they are shown. */
export function listTopics(rules: FollowUpRules): FollowUpTopic[] {
  return rules.topics.filter((t) => t.onList).map((t) => t.id as FollowUpTopic)
}

/** The strongest of a set of actions. null when there are none. */
export function strongest(actions: readonly GpAction[]): GpAction | null {
  let best: GpAction | null = null
  for (const a of actions) if (!best || STRENGTH[a] > STRENGTH[best]) best = a
  return best
}

/** If a topic has two rows (two phones added it before they synced), this picks the one to keep. */
function better(a: Row, b: Row): Row {
  if (a.status !== b.status) return a.status === 'booked' ? a : b
  if (a.raisedOn !== b.raisedOn) return a.raisedOn < b.raisedOn ? a : b
  return a.id < b.id ? a : b
}

/**
 * True when the driver has already dealt with this: they said "I've been" or "Stop reminding me"
 * a short while ago. A newer reading that asks for MORE than a routine visit ("soon" or "today")
 * always gets through.
 */
function dealtWith(rules: FollowUpRules, rows: readonly Row[], flag: GpFlag, today: LocalDate): boolean {
  return rows.some((r) => {
    if (r.deleted || r.topic !== flag.topic) return false
    if (r.status !== 'seen' && r.status !== 'dropped') return false
    const quietDays = r.status === 'seen' ? rules.timing.quietDaysAfterSeen : rules.timing.quietDaysAfterDropped
    if (daysBetween(r.statusOn, today) >= quietDays) return false
    const newerAndStronger = flag.action !== 'gp' && flag.since > r.statusOn
    return !newerAndStronger
  })
}

/**
 * Works out what to add to the list and what to take off, so the list matches the lights.
 *   add:    flagged now, not on the list, and not dealt with a short while ago
 *   remove: on the list and untouched ("open"), but the light no longer says see a GP;
 *           or a second copy of something already on the list
 * A "booked" row is never taken off: the visit is still on.
 */
export function followUpChanges(rules: FollowUpRules, rows: readonly Row[], flags: readonly GpFlag[], today: LocalDate): { add: FollowUpTopic[]; remove: string[] } {
  const allowed = new Set<string>(listTopics(rules))
  const flagged = new Map<FollowUpTopic, GpFlag>()
  for (const f of flags) {
    if (!allowed.has(f.topic)) continue
    const have = flagged.get(f.topic)
    if (!have || STRENGTH[f.action] > STRENGTH[have.action]) flagged.set(f.topic, f)
  }

  const keep = new Map<FollowUpTopic, Row>()
  const remove: string[] = []
  for (const row of rows) {
    if (!isActive(row)) continue
    const other = keep.get(row.topic)
    if (!other) {
      keep.set(row.topic, row)
      continue
    }
    const winner = better(row, other)
    keep.set(row.topic, winner)
    remove.push(winner === row ? other.id : row.id)
  }
  for (const row of keep.values()) {
    if (row.status === 'open' && !flagged.has(row.topic)) remove.push(row.id)
  }

  const add: FollowUpTopic[] = []
  for (const topic of listTopics(rules)) {
    const flag = flagged.get(topic)
    if (!flag || keep.has(topic)) continue
    if (!dealtWith(rules, rows, flag, today)) add.push(topic)
  }
  return { add, remove: remove.sort() }
}

/** What the reminder on the Today screen should say. null when there is nothing to say. */
export type FollowUpCard =
  | { kind: 'see-gp'; action: GpAction; topics: FollowUpTopic[]; /** Days "Not now" hides it for. null when it cannot be put off. */ snoozeDays: number | null }
  | { kind: 'been-yet'; topics: FollowUpTopic[] }

export function followUpCard(rules: FollowUpRules, rows: readonly Row[], flags: readonly GpFlag[], today: LocalDate): FollowUpCard | null {
  const order = listTopics(rules)
  const inOrder = (topics: FollowUpTopic[]) => order.filter((t) => topics.includes(t))
  const due = (r: Row) => r.remindOn === null || r.remindOn <= today
  const active = rows.filter(isActive)

  const open = active.filter((r) => r.status === 'open')
  if (open.length > 0) {
    const openTopics = new Set(open.map((r) => r.topic))
    const action = strongest(flags.filter((f) => openTopics.has(f.topic)).map((f) => f.action)) ?? 'gp'
    // "See a doctor today" cannot be put off. Everything else can, once at a time.
    if (action === 'urgent' || open.some(due)) {
      return { kind: 'see-gp', action, topics: inOrder([...openTopics]), snoozeDays: action === 'urgent' ? null : rules.timing.snoozeDays[action] }
    }
  }

  const booked = active.filter((r) => r.status === 'booked')
  if (booked.some((r) => r.remindOn !== null && r.remindOn <= today)) {
    return { kind: 'been-yet', topics: inOrder(booked.map((r) => r.topic)) }
  }
  return null
}

/** The day the app asks "been yet?" after "I've booked". */
export function askAgainOn(rules: FollowUpRules, today: LocalDate): LocalDate {
  return addDays(today, rules.timing.askAfterBookedDays)
}

/** The most recent day the driver said "I've been". null if never. */
export function lastSeenOn(rows: readonly Row[]): LocalDate | null {
  let best: LocalDate | null = null
  for (const r of rows) if (!r.deleted && r.status === 'seen' && (!best || r.statusOn > best)) best = r.statusOn
  return best
}
