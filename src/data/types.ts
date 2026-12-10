/**
 * The shape of everything the driver app stores.
 *
 * The same shapes are used on the phone (IndexedDB) and in the database (Supabase, Sydney).
 * Names here are camelCase; the database uses the same names in snake_case
 * (localDate -> local_date). On the phone there is one private store per signed-in
 * driver, so rows here do not carry a user id; the database adds user_id to every row.
 */
import type { AreaId } from '../../app.settings.ts'
import type { LocalDate } from '../domain/dates.ts'
import type { AwardKind, BodyMeasure } from '../domain/points.ts'

export type { AreaId, BodyMeasure, LocalDate }

export const SHIFT_TYPES = ['off', 'day', 'night', 'longhaul'] as const
export type ShiftType = (typeof SHIFT_TYPES)[number]

/** What the driver has agreed to. Each one is a separate, clear choice. */
export const CONSENT_KINDS = [
  'core', // store my health information so the app can work (needed to use the app)
  'coach_activity', // my human coach can see my check-ins, tasks, habits and streaks
  'coach_body', // my human coach can see my body check numbers
  'ai_basic', // use the AI coach: my typed message, shift type and time of day are sent
  'ai_activity', // the AI coach is also told my program, streak and recent check-ins
  'ai_body', // the AI coach is also told my latest body check numbers
  'fleet_link', // count me in my company's group totals (never by name)
  'social_feed', // take part in the social feed
  'leaderboard', // show me on challenge leaderboards
] as const
export type ConsentKind = (typeof CONSENT_KINDS)[number]

export type CheckinValue = 1 | 2 | 3 // 1 = rough, 2 = OK, 3 = good
export type TaskSlot = 1 | 2 | 3
export type RiskBand = 'low' | 'intermediate' | 'high'

/** Kept on the phone only: 1 means "not yet saved to the server". */
export interface Unsynced {
  dirty: 0 | 1
}

export interface Profile {
  displayName: string
  locale: string
  updatedAt: string
}

/** Monday first. What a normal week looks like for this driver. */
export interface Roster {
  pattern: ShiftType[]
}

export interface DriverSettings {
  roster: Roster
  programId: string | null
  programStartedOn: LocalDate | null
  heightCm: number | null
  /** Used only to pick the right waist range. null = not given. */
  sex: 'male' | 'female' | null
  medicalDueOn: LocalDate | null
  /** Ids of the get-ready checklist items that are ticked. */
  medicalChecklist: string[]
  onboardedAt: string | null
  updatedAt: string
}

/** "Today is different": a one-day change to the normal roster. */
export interface ShiftDay {
  localDate: LocalDate
  shift: ShiftType
  updatedAt: string
}

export interface Checkin {
  localDate: LocalDate
  area: AreaId
  value: CheckinValue
  updatedAt: string
}

export interface TaskDone {
  localDate: LocalDate
  slot: TaskSlot
  taskId: string
  done: boolean
  updatedAt: string
}

export interface RoutineDone {
  id: string
  localDate: LocalDate
  routineId: string
  deleted: boolean
  createdAt: string
  updatedAt: string
}

export interface Habit {
  habitKey: string
  active: boolean
  startedOn: LocalDate
  updatedAt: string
}

export interface HabitLog {
  localDate: LocalDate
  habitKey: string
  done: boolean
  updatedAt: string
}

export interface BodyEntry {
  id: string
  measure: BodyMeasure
  localDate: LocalDate
  takenAt: string
  /** Blood pressure only. */
  systolic: number | null
  diastolic: number | null
  /** Waist in cm, weight in kg, or sleep in hours. */
  value: number | null
  deleted: boolean
  updatedAt: string
}

/** A saved diabetes risk check. Only the score and band are kept: the answers are never stored. */
export interface AusdriskResult {
  id: string
  localDate: LocalDate
  score: number
  band: RiskBand
  /** Which version of the questions and scoring was used. */
  contentVersion: string
  deleted: boolean
  updatedAt: string
}

/** What a snore check found: nothing the driver knows of, signs worth raising with a GP, or sleepiness at the wheel. */
export const SNORE_OUTCOMES = ['none', 'signs', 'drowsy'] as const
export type SnoreOutcome = (typeof SNORE_OUTCOMES)[number]

/** A saved snore check. Only the outcome is kept: the answers are never stored. */
export interface SnoreCheckResult {
  id: string
  localDate: LocalDate
  outcome: SnoreOutcome
  /** Which version of the questions was used. */
  contentVersion: string
  deleted: boolean
  updatedAt: string
}

/** What a GP follow-up can be about. health-content/follow-up.ts says which of these the app raises. */
export const FOLLOW_UP_TOPICS = ['bp', 'waist', 'weight', 'sleep', 'diabetes', 'snore'] as const
export type FollowUpTopic = (typeof FOLLOW_UP_TOPICS)[number]

/** open = the app suggested a GP visit; booked and seen = what the driver told us; dropped = "stop reminding me". */
export const FOLLOW_UP_STATUSES = ['open', 'booked', 'seen', 'dropped'] as const
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number]

/**
 * "The app suggested a GP visit about this": one line per topic, so the driver can keep
 * track of whether they have booked and been. It holds no reading and no result.
 */
export interface FollowUp {
  id: string
  topic: FollowUpTopic
  /** The day the app first suggested a GP visit about this. */
  raisedOn: LocalDate
  status: FollowUpStatus
  /** The day the status last changed. */
  statusOn: LocalDate
  /** The reminder stays hidden until this day: set by "Not now", or by "I've booked" (when the app will ask "been yet?"). */
  remindOn: LocalDate | null
  deleted: boolean
  updatedAt: string
}

export interface LedgerEntry {
  awardKey: string
  kind: AwardKind
  points: number
  localDate: LocalDate
  createdAt: string
  /** Phone only: 1 once the server has agreed to this award. */
  confirmed: 0 | 1
}

export interface Consent {
  id: string
  kind: ConsentKind
  granted: boolean
  wordingVersion: string
  createdAt: string
}

export interface CoachMessage {
  id: string
  sender: 'driver' | 'coach'
  body: string
  createdAt: string
  readAt: string | null
}

export interface AiMessage {
  id: string
  role: 'user' | 'assistant' | 'safety'
  body: string
  /** Why a safety card was shown instead of an AI reply, if it was. */
  flag: 'emergency' | 'mental_health' | 'medicine' | 'refused' | null
  createdAt: string
}
