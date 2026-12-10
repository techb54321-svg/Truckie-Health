/**
 * The front door: the two goal lights, the starting checks and the first program.
 *
 * The groups, the order and the rules are health content (health-content/front-door.ts).
 * This file only applies them. Pure functions: nothing here is saved or sent.
 * Like the rest of the app it never scores a driver. A goal's light is simply the worst
 * light of the numbers in its group.
 */
import type { Content } from '../../health-content/index.ts'
import type { Light } from '../../health-content/schema.ts'
import type { AusdriskResult, BodyEntry, SnoreCheckResult } from '../data/types.ts'
import type { LocalDate } from './dates.ts'

type Rules = Content['frontDoor']
export type Goal = Rules['goals'][number]
export type GoalId = Goal['id']
/** A number or check that belongs to a goal: sleep hours, the snore check, waist and so on. */
export type MemberId = Goal['members'][number]
export type StartingId = Rules['starting']['order'][number]

/** What the app knows right now about one number or check. Missing from the list = never logged. */
export interface MemberNow {
  id: MemberId
  /** Its light, when it has one. */
  light: Light | null
}

export interface GoalNow {
  id: GoalId
  /** The worst light in the group. null when nothing in it has a light yet. */
  light: Light | null
  /** How many numbers in the group show a red light, and how many an amber one. */
  red: number
  amber: number
  /** How many have not been logged or done yet. Optional ones (such as weight) are not counted. */
  missing: number
}

const RANK: Record<Light, number> = { green: 1, amber: 2, red: 3 }

/**
 * Where one goal stands: its worst light, and how many things in it are red, amber or not checked yet.
 * "available" leaves out anything that is switched off in app.settings.ts (the snore check, say).
 */
export function goalNow(goal: Goal, known: readonly MemberNow[], available: (id: MemberId) => boolean = () => true): GoalNow {
  const optional: readonly string[] = goal.optional
  let light: Light | null = null
  let red = 0
  let amber = 0
  let missing = 0
  for (const id of goal.members as readonly MemberId[]) {
    if (!available(id)) continue
    const member = known.find((m) => m.id === id)
    if (!member) {
      if (!optional.includes(id)) missing += 1
      continue
    }
    if (member.light === 'red') red += 1
    if (member.light === 'amber') amber += 1
    if (member.light && (!light || RANK[member.light] > RANK[light])) light = member.light
  }
  return { id: goal.id, light, red, amber, missing }
}

export interface StartingNow {
  /** The starting checks on offer, in the order the app suggests them. */
  order: StartingId[]
  done: StartingId[]
  /** The next one to suggest. null when all are done, or the rest have been put off. */
  next: StartingId | null
  /** Not done yet, and put off with "Not now" for the time being. */
  putOff: StartingId[]
  /** True once every check on offer has been done at least once. */
  complete: boolean
}

export interface StartingInput {
  /** The checks the driver has done at least once. */
  done: readonly StartingId[]
  /** Checks that are switched off in app.settings.ts are left out. */
  available?: (id: StartingId) => boolean
  /** Checks put off with "Not now", and the day each may come back. */
  hiddenUntil?: Partial<Record<StartingId, LocalDate>>
  today: LocalDate
}

/** Which starting checks the driver has done at least once, worked out from what they have saved. */
export function startingDone(saved: { entries: readonly Pick<BodyEntry, 'measure' | 'deleted'>[]; risks: readonly Pick<AusdriskResult, 'deleted'>[]; snoreChecks: readonly Pick<SnoreCheckResult, 'deleted'>[] }): StartingId[] {
  const logged = (measure: BodyEntry['measure']) => saved.entries.some((e) => e.measure === measure && !e.deleted)
  const done: StartingId[] = []
  if (logged('sleep')) done.push('sleep')
  if (saved.snoreChecks.some((r) => !r.deleted)) done.push('snore')
  if (saved.risks.some((r) => !r.deleted)) done.push('diabetes')
  if (logged('waist')) done.push('waist')
  if (logged('bp')) done.push('bp')
  return done
}

/** The name a put-off starting check is remembered under on the phone ("Not now" on the Today screen). */
export function startingNotNowKey(id: StartingId): string {
  return `starting:${id}`
}

/** Picks the starting checks out of everything the phone remembers under "Not now". */
export function startingHidden(rules: Rules['starting'], notNow: Readonly<Record<string, string>>): Partial<Record<StartingId, LocalDate>> {
  const hidden: Partial<Record<StartingId, LocalDate>> = {}
  for (const id of rules.order as readonly StartingId[]) {
    const until = notNow[startingNotNowKey(id)]
    if (until) hidden[id] = until
  }
  return hidden
}

/** Where the driver is up to with the starting checks. */
export function startingNow(rules: Rules['starting'], input: StartingInput): StartingNow {
  const order = (rules.order as readonly StartingId[]).filter((id) => input.available?.(id) ?? true)
  const done = order.filter((id) => input.done.includes(id))
  const isPutOff = (id: StartingId) => {
    const until = input.hiddenUntil?.[id]
    return until !== undefined && until > input.today
  }
  const left = order.filter((id) => !done.includes(id))
  return { order, done, next: left.find((id) => !isPutOff(id)) ?? null, putOff: left.filter(isPutOff), complete: left.length === 0 }
}

export interface PlanInput {
  /** The driver said their usual week is night shifts. */
  nightRoster: boolean
  /** The sleep light from the first check. null when no sleep was given. */
  sleepLight: Light | null
}

/** The first program the app suggests, and the reason it gives. The driver can always pick another. */
export function suggestPlan(rules: Rules['plan'], input: PlanInput): Rules['plan']['suggest'][number] {
  const fits = (when: Rules['plan']['suggest'][number]['when']) => (when === 'night-roster' ? input.nightRoster : when === 'sleep-red' ? input.sleepLight === 'red' : true)
  const hit = rules.suggest.find((rule) => fits(rule.when))
  if (!hit) throw new Error('The rules for the first program must end with one that always fits')
  return hit
}

/** One tap on the sleep question gives a whole number of hours. Checks a number really is one of the buttons. */
export function isSleepTap(rules: Rules['sleepTap'], hours: number): boolean {
  return (rules.hours as readonly number[]).includes(hours)
}
