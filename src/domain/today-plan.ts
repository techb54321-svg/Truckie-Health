/**
 * The day's steps, one at a time.
 *
 * The day's steps are ONE numbered list: check in, stretch, then three small things to tick
 * through the shift. It has one count ("2 of 5 done") and never more than one main button.
 * With the three lights switched on (app.settings.ts) the list has its own screen, "More for
 * today", and the Today screen is built around the three lights instead (see three-risks.ts).
 * With them switched off the list IS the Today screen, and under it sits at most ONE other
 * thing to do (see oneMore): a GP visit or the next check.
 * The driver medical countdown is not one of them: it is a row of its own on Today,
 * always on show once the medical is close.
 *
 * Pure functions: nothing here is saved or sent. Like points, the steps are about taking
 * part. Nothing here looks at a health result.
 */
import type { LocalDate } from './dates.ts'
import type { FollowUpCard } from './follow-up.ts'
import type { StartingId, StartingNow } from './front-door.ts'
import type { BodyMeasure } from './points.ts'

/** The two steps the app walks the driver through. The rest of the day's steps are ticks. */
export type GuidedStep = 'checkin' | 'stretch'
export type StepId = GuidedStep | `task-${number}`

export interface DayStep {
  id: StepId
  /** 1, 2, 3 and so on, as shown on the Today screen. */
  number: number
  done: boolean
}

export interface DayPlan {
  steps: DayStep[]
  done: number
  total: number
  /** The guided step to open next: check in, then stretch. null once they are done. */
  nextGuided: GuidedStep | null
  /** The check-in has some answers, but not all of them yet. */
  checkinStarted: boolean
  allDone: boolean
}

export interface DayInput {
  /** How many of today's check-in questions are answered, and how many there are. */
  checkinsDone: number
  checkinTotal: number
  /** A routine was finished today. */
  routineDone: boolean
  /** Today's small tasks, in the order shown: ticked or not. */
  tasksDone: readonly boolean[]
  /** false when the guided stretch is switched off in app.settings.ts. The day then has no stretch step. */
  stretch: boolean
}

/** Today's steps in order, which are done, and which guided step comes next. */
export function dayPlan(input: DayInput): DayPlan {
  const checkinDone = input.checkinTotal > 0 && input.checkinsDone >= input.checkinTotal
  const flags: { id: StepId; done: boolean }[] = [{ id: 'checkin', done: checkinDone }]
  if (input.stretch) flags.push({ id: 'stretch', done: input.routineDone })
  input.tasksDone.forEach((done, i) => flags.push({ id: `task-${i + 1}`, done }))
  const steps = flags.map((step, i): DayStep => ({ ...step, number: i + 1 }))
  const done = steps.filter((s) => s.done).length
  const nextGuided: GuidedStep | null = !checkinDone ? 'checkin' : input.stretch && !input.routineDone ? 'stretch' : null
  return { steps, done, total: steps.length, nextGuided, checkinStarted: !checkinDone && input.checkinsDone > 0, allDone: done === steps.length }
}

/** The number a step shows on the Today screen and inside the guided check-in and stretch. null if the day has no such step. */
export function stepNumber(plan: Pick<DayPlan, 'steps'>, id: StepId): number | null {
  return plan.steps.find((s) => s.id === id)?.number ?? null
}

/** A check the app can ask for: the first checks, and waist and weight (part of the monthly service). */
export type CheckId = StartingId | 'waist' | 'weight'
/** Why a check is being asked for: it has never been done, it is a year old, or the monthly service is due. */
export type CheckReason = 'starting' | 'yearly' | 'service'
/** The one other thing the Today screen offers, under the day's steps. */
export type OneMore = { kind: 'gp'; card: FollowUpCard } | { kind: 'check'; check: CheckId; why: CheckReason }

/** The name a put-off check is remembered under on the phone ("Not now" on the Today screen). */
export function checkNotNowKey(id: CheckId): string {
  return `check:${id}`
}

export interface OneMoreInput {
  /** The GP reminder, already worked out (see follow-up.ts). */
  gp: FollowUpCard | null
  /** Where the driver is up to with the starting checks. null when they are switched off. */
  starting: Pick<StartingNow, 'next'> | null
  /** Still inside the first week. The yearly diabetes check and the monthly service wait until it is over. */
  firstWeekRunning: boolean
  /** The snore check has never been done, or was done a year or more ago. */
  snoreCheckDue: boolean
  diabetesCheckDue: boolean
  /** The body check numbers due for their monthly service, in the order to ask for them. */
  serviceDue: readonly BodyMeasure[]
  /** Everything put off with "Not now", and the day each may come back. */
  hiddenUntil: Readonly<Record<string, LocalDate>>
  today: LocalDate
}

const SERVICE_CHECKS: Partial<Record<BodyMeasure, CheckId>> = { bp: 'bp', waist: 'waist', weight: 'weight' }

/**
 * Picks the ONE other thing to offer today, most important first:
 * a GP visit, then the next check. The checks come one at a time:
 * the starting checks in their order, then the yearly snore check, and once the first week is
 * over the yearly diabetes risk check and the monthly service. null when there is nothing to offer.
 */
export function oneMore(input: OneMoreInput): OneMore | null {
  const hidden = (key: string) => {
    const until = input.hiddenUntil[key]
    return until !== undefined && until > input.today
  }
  // The GP reminder has its own "Not now", kept with the GP list, so it is never hidden here.
  if (input.gp) return { kind: 'gp', card: input.gp }
  // The starting checks already leave out anything put off (see startingNow).
  if (input.starting?.next) return { kind: 'check', check: input.starting.next, why: 'starting' }
  if (input.snoreCheckDue && !hidden(checkNotNowKey('snore'))) return { kind: 'check', check: 'snore', why: 'yearly' }
  if (input.firstWeekRunning) return null
  if (input.diabetesCheckDue && !hidden(checkNotNowKey('diabetes'))) return { kind: 'check', check: 'diabetes', why: 'yearly' }
  for (const measure of input.serviceDue) {
    const check = SERVICE_CHECKS[measure]
    if (check && !hidden(checkNotNowKey(check))) return { kind: 'check', check, why: 'service' }
  }
  return null
}

/** True for the one reminder that sits above the day's steps: "see a doctor today". Everything else sits under them. */
export function comesFirst(thing: OneMore | null): boolean {
  return thing?.kind === 'gp' && thing.card.kind === 'see-gp' && thing.card.action === 'urgent'
}
