/**
 * The phone's names for things, and the database's names for the same things.
 *
 * The phone says "localDate"; the database says "local_date". This file is the one list
 * of how each table and field is renamed on the way up and on the way down.
 * A test checks every name here against the real database (tests/db/phone-sync.test.ts).
 */
import { fixStamp } from '../domain/times.ts'
import type { PullTable, PushTable, RemoteRow } from './backend.ts'

export interface TableMap {
  /** The table's name in the database. */
  remote: string
  /** The column that says whose row it is. */
  owner: 'user_id' | 'driver_id'
  /** Phone name -> database column, for everything the phone sends and reads. */
  columns: Record<string, string>
  /** Columns that together identify one row, so saving twice can never make a double. */
  key: string[]
  /** True for permanent records: rows are only ever added, never changed. */
  addOnly?: boolean
  /** The column used to ask "what changed since I last looked?". */
  changedAt: 'updated_at' | 'created_at'
  /** Extra columns the database needs when the phone adds a row. */
  extra?: (userId: string) => Record<string, unknown>
}

const SAME = (...names: string[]) => Object.fromEntries(names.map((n) => [n, n]))

export const TABLES: Record<PullTable, TableMap> = {
  consents: {
    remote: 'consents',
    owner: 'user_id',
    columns: { ...SAME('id', 'kind', 'granted'), wordingVersion: 'wording_version', createdAt: 'created_at' },
    key: ['id'],
    addOnly: true,
    changedAt: 'created_at',
  },
  profile: {
    remote: 'profiles',
    owner: 'user_id',
    columns: { displayName: 'display_name', locale: 'locale', updatedAt: 'updated_at' },
    key: ['user_id'],
    changedAt: 'updated_at',
  },
  settings: {
    remote: 'driver_settings',
    owner: 'user_id',
    columns: {
      ...SAME('roster', 'sex'),
      programId: 'program_id',
      programStartedOn: 'program_started_on',
      heightCm: 'height_cm',
      medicalDueOn: 'medical_due_on',
      medicalChecklist: 'medical_checklist',
      onboardedAt: 'onboarded_at',
      updatedAt: 'updated_at',
    },
    key: ['user_id'],
    changedAt: 'updated_at',
  },
  shiftDays: {
    remote: 'shift_days',
    owner: 'user_id',
    columns: { localDate: 'local_date', shift: 'shift', updatedAt: 'updated_at' },
    key: ['user_id', 'local_date'],
    changedAt: 'updated_at',
  },
  checkins: {
    remote: 'checkins',
    owner: 'user_id',
    columns: { localDate: 'local_date', ...SAME('area', 'value'), updatedAt: 'updated_at' },
    key: ['user_id', 'local_date', 'area'],
    changedAt: 'updated_at',
  },
  taskDone: {
    remote: 'task_done',
    owner: 'user_id',
    columns: { localDate: 'local_date', slot: 'slot', taskId: 'task_id', done: 'done', updatedAt: 'updated_at' },
    key: ['user_id', 'local_date', 'slot'],
    changedAt: 'updated_at',
  },
  routineDone: {
    remote: 'routine_done',
    owner: 'user_id',
    columns: { id: 'id', localDate: 'local_date', routineId: 'routine_id', deleted: 'deleted', createdAt: 'created_at', updatedAt: 'updated_at' },
    key: ['id'],
    changedAt: 'updated_at',
  },
  habits: {
    remote: 'habits',
    owner: 'user_id',
    columns: { habitKey: 'habit_key', active: 'active', startedOn: 'started_on', updatedAt: 'updated_at' },
    key: ['user_id', 'habit_key'],
    changedAt: 'updated_at',
  },
  habitLogs: {
    remote: 'habit_logs',
    owner: 'user_id',
    columns: { localDate: 'local_date', habitKey: 'habit_key', done: 'done', updatedAt: 'updated_at' },
    key: ['user_id', 'local_date', 'habit_key'],
    changedAt: 'updated_at',
  },
  bodyEntries: {
    remote: 'body_entries',
    owner: 'user_id',
    columns: { ...SAME('id', 'measure', 'systolic', 'diastolic', 'value', 'deleted'), localDate: 'local_date', takenAt: 'taken_at', updatedAt: 'updated_at' },
    key: ['id'],
    changedAt: 'updated_at',
  },
  ausdrisk: {
    remote: 'ausdrisk_results',
    owner: 'user_id',
    columns: { ...SAME('id', 'score', 'band', 'deleted'), localDate: 'local_date', contentVersion: 'content_version', updatedAt: 'updated_at' },
    key: ['id'],
    changedAt: 'updated_at',
  },
  snoreChecks: {
    remote: 'snore_checks',
    owner: 'user_id',
    columns: { ...SAME('id', 'outcome', 'deleted'), localDate: 'local_date', contentVersion: 'content_version', updatedAt: 'updated_at' },
    key: ['id'],
    changedAt: 'updated_at',
  },
  followUps: {
    remote: 'follow_ups',
    owner: 'user_id',
    columns: { ...SAME('id', 'topic', 'status', 'deleted'), raisedOn: 'raised_on', statusOn: 'status_on', remindOn: 'remind_on', updatedAt: 'updated_at' },
    key: ['id'],
    changedAt: 'updated_at',
  },
  coachMessages: {
    remote: 'coach_messages',
    owner: 'driver_id',
    columns: { ...SAME('id', 'sender', 'body'), createdAt: 'created_at', readAt: 'read_at' },
    key: ['id'],
    addOnly: true,
    changedAt: 'updated_at',
    // The database only accepts a message the driver sends as themselves.
    extra: (userId) => ({ sender_id: userId }),
  },
  ledger: {
    remote: 'points_ledger',
    owner: 'user_id',
    columns: { awardKey: 'award_key', kind: 'kind', points: 'points', localDate: 'local_date', createdAt: 'created_at' },
    key: ['user_id', 'award_key'],
    changedAt: 'created_at',
  },
  aiMessages: {
    remote: 'ai_messages',
    owner: 'user_id',
    columns: { ...SAME('id', 'role', 'body', 'flag'), createdAt: 'created_at' },
    key: ['id'],
    changedAt: 'created_at',
  },
}

/** Columns the database fills in itself. The phone never sends them. */
const SET_BY_SERVER = new Set(['updated_at', 'read_at'])
/**
 * Columns holding a moment in time. They come back written the database's way
 * ("2026-12-09T10:00:00.12+00:00") and are tidied into the app's one fixed shape (src/domain/times.ts).
 */
const TIMES = new Set(['created_at', 'updated_at', 'taken_at', 'read_at', 'onboarded_at'])

/** A row from the phone, renamed for the database. */
export function toRemote(table: PushTable, row: RemoteRow, userId: string): Record<string, unknown> {
  const map = TABLES[table]
  const out: Record<string, unknown> = { [map.owner]: userId, ...map.extra?.(userId) }
  for (const [local, column] of Object.entries(map.columns)) {
    if (SET_BY_SERVER.has(column) || !(local in row)) continue
    out[column] = row[local]
  }
  return out
}

/** A row from the database, renamed for the phone. Nothing but the listed columns is kept. */
export function toLocal(table: PullTable, remote: Record<string, unknown>): RemoteRow {
  const out: RemoteRow = {}
  for (const [local, column] of Object.entries(TABLES[table].columns)) {
    const value = remote[column]
    out[local] = typeof value === 'string' && TIMES.has(column) ? fixStamp(value) : (value ?? null)
  }
  return out
}
