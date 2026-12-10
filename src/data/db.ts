/**
 * The store on the phone (IndexedDB, via Dexie).
 *
 * Everything the driver enters is saved here first, so the app keeps working with no signal.
 * Each signed-in driver gets their own private store. The demo has its own, separate store.
 */
import Dexie, { type Table } from 'dexie'
import type {
  AiMessage,
  AusdriskResult,
  BodyEntry,
  Checkin,
  CoachMessage,
  Consent,
  DriverSettings,
  FollowUp,
  Habit,
  HabitLog,
  LedgerEntry,
  Profile,
  RoutineDone,
  ShiftDay,
  SnoreCheckResult,
  TaskDone,
  Unsynced,
} from './types.ts'

/** Tables with a single row use this fixed id. */
export const ME = 'me'

export type Row<T> = T & Unsynced
export type SingleRow<T> = T & Unsynced & { id: typeof ME }

export interface MetaRow {
  key: string
  value: unknown
}

export class TruckieDb extends Dexie {
  meta!: Table<MetaRow, string>
  profile!: Table<SingleRow<Profile>, string>
  settings!: Table<SingleRow<DriverSettings>, string>
  shiftDays!: Table<Row<ShiftDay>, string>
  checkins!: Table<Row<Checkin>, [string, string]>
  taskDone!: Table<Row<TaskDone>, [string, number]>
  routineDone!: Table<Row<RoutineDone>, string>
  habits!: Table<Row<Habit>, string>
  habitLogs!: Table<Row<HabitLog>, [string, string]>
  bodyEntries!: Table<Row<BodyEntry>, string>
  ausdrisk!: Table<Row<AusdriskResult>, string>
  snoreChecks!: Table<Row<SnoreCheckResult>, string>
  followUps!: Table<Row<FollowUp>, string>
  ledger!: Table<LedgerEntry, string>
  consents!: Table<Row<Consent>, string>
  coachMessages!: Table<Row<CoachMessage>, string>
  aiMessages!: Table<AiMessage, string>

  constructor(name: string) {
    super(name)
    this.version(1).stores({
      meta: 'key',
      profile: 'id, dirty',
      settings: 'id, dirty',
      shiftDays: 'localDate, dirty',
      checkins: '[localDate+area], localDate, dirty',
      taskDone: '[localDate+slot], localDate, dirty',
      routineDone: 'id, localDate, dirty',
      habits: 'habitKey, dirty',
      habitLogs: '[localDate+habitKey], localDate, dirty',
      bodyEntries: 'id, measure, localDate, dirty',
      ausdrisk: 'id, localDate, dirty',
      ledger: 'awardKey, localDate, confirmed',
      consents: 'id, kind, dirty',
      coachMessages: 'id, createdAt, dirty',
      aiMessages: 'id, createdAt',
    })
    // Added in December 2026: the snore check and GP follow-ups. Everything above is kept as it is.
    this.version(2).stores({
      snoreChecks: 'id, localDate, dirty',
      followUps: 'id, topic, dirty',
    })
  }
}

/** Storage names start with "truckie-" so they never clash with other apps on the same web address. */
export const DEMO_DB = 'truckie-demo'

const USER_DB_PREFIX = 'truckie-u-'

export function dbNameForUser(userId: string): string {
  return `${USER_DB_PREFIX}${userId}`
}

/**
 * Removes every signed-in driver's store from this phone, except the one named.
 * On a shared phone, nobody's information is left behind for the next person.
 */
export async function deleteOtherUserStores(keepUserId: string | null): Promise<void> {
  const keep = keepUserId ? dbNameForUser(keepUserId) : null
  let names: string[]
  try {
    names = await Dexie.getDatabaseNames()
  } catch {
    return // The browser will not list its stores. Nothing more can be done here.
  }
  for (const name of names) {
    if (name.startsWith(USER_DB_PREFIX) && name !== keep) await Dexie.delete(name).catch(() => {})
  }
}

export async function deleteLocalStore(name: string): Promise<void> {
  await Dexie.delete(name)
}

/** Every table that holds the driver's own data (everything except bookkeeping). */
export const DATA_TABLES = [
  'profile',
  'settings',
  'shiftDays',
  'checkins',
  'taskDone',
  'routineDone',
  'habits',
  'habitLogs',
  'bodyEntries',
  'ausdrisk',
  'snoreChecks',
  'followUps',
  'ledger',
  'consents',
  'coachMessages',
  'aiMessages',
] as const
export type DataTableName = (typeof DATA_TABLES)[number]
