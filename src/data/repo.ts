/**
 * Every change the driver makes goes through this file.
 *
 * Each change is saved on the phone straight away and marked "dirty" (not yet on the server).
 * The sync engine sends dirty rows up when there is signal.
 * Points are added here too, using the shared rules in src/domain/points.ts.
 */
import { appSettings } from '../../app.settings.ts'
import { toLocalDate, type LocalDate } from '../domain/dates.ts'
import { fixStamp, microsToStamp, stampAfter, stampMicros, toStamp } from '../domain/times.ts'
import { awardsForAction, type Award, type BodyMeasure, type PointsAction } from '../domain/points.ts'
import { CONSENT_WORDING_VERSION, currentConsents, kindsToSwitchOffWith, type ConsentState } from '../domain/consent.ts'
import { askAgainOn, followUpChanges, isActive, type FollowUpRules, type GpFlag } from '../domain/follow-up.ts'
import { DEFAULT_ROSTER } from '../domain/shift.ts'
import { newId } from '../lib/ids.ts'
import { DATA_TABLES, ME, type Row, type SingleRow, type TruckieDb } from './db.ts'
import type {
  AiMessage,
  AreaId,
  AusdriskResult,
  BodyEntry,
  CheckinValue,
  CoachMessage,
  ConsentKind,
  DriverSettings,
  FollowUp,
  Profile,
  RiskBand,
  ShiftType,
  SnoreCheckResult,
  SnoreOutcome,
  TaskSlot,
} from './types.ts'

export interface RepoOptions {
  /** The clock. Tests and the demo pass their own. */
  now?: () => Date
  /** Called after any change, so the sync engine can wake up. */
  onChange?: () => void
}

export interface ExportFile {
  app: string
  exportedAt: string
  data: Record<string, unknown[]>
}

export function defaultSettings(nowIso: string): SingleRow<DriverSettings> {
  return {
    id: ME,
    roster: { pattern: [...DEFAULT_ROSTER.pattern] },
    programId: null,
    programStartedOn: null,
    heightCm: null,
    sex: null,
    medicalDueOn: null,
    medicalChecklist: [],
    onboardedAt: null,
    updatedAt: nowIso,
    dirty: 1,
  }
}

export class Repo {
  readonly db: TruckieDb
  private readonly clock: () => Date
  private readonly onChange: () => void

  constructor(db: TruckieDb, options: RepoOptions = {}) {
    this.db = db
    this.clock = options.now ?? (() => new Date())
    this.onChange = options.onChange ?? (() => {})
  }

  now(): Date {
    return this.clock()
  }

  today(): LocalDate {
    return toLocalDate(this.clock())
  }

  private stamp() {
    return { updatedAt: toStamp(this.clock()), dirty: 1 as const }
  }

  // ---- Profile and settings -------------------------------------------------

  async getProfile(): Promise<SingleRow<Profile> | undefined> {
    return this.db.profile.get(ME)
  }

  async saveProfile(patch: Partial<Pick<Profile, 'displayName' | 'locale'>>): Promise<void> {
    const current = (await this.db.profile.get(ME)) ?? { id: ME, displayName: '', locale: appSettings.defaultLocale, updatedAt: '', dirty: 1 as const }
    await this.db.profile.put({ ...current, ...patch, ...this.stamp() })
    this.onChange()
  }

  async getSettings(): Promise<SingleRow<DriverSettings>> {
    return (await this.db.settings.get(ME)) ?? defaultSettings(toStamp(this.clock()))
  }

  async saveSettings(patch: Partial<Omit<DriverSettings, 'updatedAt'>>): Promise<void> {
    const current = await this.getSettings()
    await this.db.settings.put({ ...current, ...patch, ...this.stamp() })
    this.onChange()
  }

  async setProgram(programId: string): Promise<void> {
    await this.saveSettings({ programId, programStartedOn: this.today() })
  }

  /** "Today is different": a one-day change to the normal roster. */
  async setShiftForDate(localDate: LocalDate, shift: ShiftType): Promise<void> {
    await this.db.shiftDays.put({ localDate, shift, ...this.stamp() })
    this.onChange()
  }

  async toggleMedicalItem(itemId: string): Promise<void> {
    const s = await this.getSettings()
    const ticked = s.medicalChecklist.includes(itemId) ? s.medicalChecklist.filter((i) => i !== itemId) : [...s.medicalChecklist, itemId]
    await this.saveSettings({ medicalChecklist: ticked })
  }

  // ---- Points ---------------------------------------------------------------

  /** Adds any points earned by an action. Runs inside the caller's transaction. */
  private async award(action: PointsAction): Promise<Award[]> {
    const ledger = await this.db.ledger.toArray()
    const earned = awardsForAction(
      action,
      ledger.map((l) => ({ key: l.awardKey, kind: l.kind, points: l.points, localDate: l.localDate })),
      this.today(),
    )
    const createdAt = toStamp(this.clock())
    for (const a of earned) {
      await this.db.ledger.put({ awardKey: a.key, kind: a.kind, points: a.points, localDate: a.localDate, createdAt, confirmed: 0 })
    }
    return earned
  }

  // ---- Daily loop -----------------------------------------------------------

  /** One-tap daily check-in. Tapping a different answer later just changes the answer. */
  async checkIn(area: AreaId, value: CheckinValue): Promise<Award[]> {
    const localDate = this.today()
    const earned = await this.db.transaction('rw', this.db.checkins, this.db.ledger, async () => {
      await this.db.checkins.put({ localDate, area, value, ...this.stamp() })
      return this.award({ type: 'checkin', localDate, area })
    })
    this.onChange()
    return earned
  }

  async setTaskDone(slot: TaskSlot, taskId: string, done: boolean): Promise<Award[]> {
    const localDate = this.today()
    const earned = await this.db.transaction('rw', this.db.taskDone, this.db.ledger, async () => {
      await this.db.taskDone.put({ localDate, slot, taskId, done, ...this.stamp() })
      return done ? this.award({ type: 'task', localDate, slot }) : []
    })
    this.onChange()
    return earned
  }

  async completeRoutine(routineId: string): Promise<Award[]> {
    const localDate = this.today()
    const nowIso = toStamp(this.clock())
    const earned = await this.db.transaction('rw', this.db.routineDone, this.db.ledger, async () => {
      await this.db.routineDone.put({ id: newId(), localDate, routineId, deleted: false, createdAt: nowIso, ...this.stamp() })
      return this.award({ type: 'routine', localDate })
    })
    this.onChange()
    return earned
  }

  async setHabitActive(habitKey: string, active: boolean): Promise<void> {
    const existing = await this.db.habits.get(habitKey)
    await this.db.habits.put({ habitKey, active, startedOn: existing?.startedOn ?? this.today(), ...this.stamp() })
    this.onChange()
  }

  /**
   * Makes one habit the driver's "one change": switches it on from today, and switches every
   * other habit off. Calling it again for the same habit starts a new week of it.
   * The ticks already made are kept: they are the driver's own record.
   */
  async chooseChange(habitKey: string): Promise<void> {
    const startedOn = this.today()
    await this.db.transaction('rw', this.db.habits, async () => {
      for (const other of await this.db.habits.toArray()) {
        if (other.habitKey !== habitKey && other.active) await this.db.habits.put({ ...other, active: false, ...this.stamp() })
      }
      await this.db.habits.put({ habitKey, active: true, startedOn, ...this.stamp() })
    })
    this.onChange()
  }

  async setHabitDone(habitKey: string, done: boolean): Promise<Award[]> {
    const localDate = this.today()
    const earned = await this.db.transaction('rw', this.db.habitLogs, this.db.ledger, async () => {
      await this.db.habitLogs.put({ localDate, habitKey, done, ...this.stamp() })
      return done ? this.award({ type: 'habit', localDate, habitKey }) : []
    })
    this.onChange()
    return earned
  }

  // ---- Body check -----------------------------------------------------------

  async addBodyEntry(entry: { measure: BodyMeasure; systolic?: number; diastolic?: number; value?: number }): Promise<{ entry: BodyEntry; earned: Award[] }> {
    const localDate = this.today()
    const row: Row<BodyEntry> = {
      id: newId(),
      measure: entry.measure,
      localDate,
      takenAt: toStamp(this.clock()),
      systolic: entry.measure === 'bp' ? (entry.systolic ?? null) : null,
      diastolic: entry.measure === 'bp' ? (entry.diastolic ?? null) : null,
      value: entry.measure === 'bp' ? null : (entry.value ?? null),
      deleted: false,
      ...this.stamp(),
    }
    const earned = await this.db.transaction('rw', this.db.bodyEntries, this.db.ledger, async () => {
      await this.db.bodyEntries.put(row)
      // Note: only the kind of measure is passed on for points. Never the number.
      return this.award({ type: 'body', localDate, measure: entry.measure })
    })
    this.onChange()
    return { entry: row, earned }
  }

  /** Deleting a reading wipes its numbers. Only an empty marker is kept so the server copy is wiped too. */
  async deleteBodyEntry(id: string): Promise<void> {
    const row = await this.db.bodyEntries.get(id)
    if (!row) return
    await this.db.bodyEntries.put({ ...row, systolic: null, diastolic: null, value: null, deleted: true, ...this.stamp() })
    this.onChange()
  }

  async saveAusdrisk(result: { score: number; band: RiskBand; contentVersion: string }): Promise<{ row: AusdriskResult; earned: Award[] }> {
    const localDate = this.today()
    const row: Row<AusdriskResult> = { id: newId(), localDate, ...result, deleted: false, ...this.stamp() }
    const earned = await this.db.transaction('rw', this.db.ausdrisk, this.db.ledger, async () => {
      await this.db.ausdrisk.put(row)
      return this.award({ type: 'ausdrisk', localDate })
    })
    this.onChange()
    return { row, earned }
  }

  async deleteAusdrisk(id: string): Promise<void> {
    const row = await this.db.ausdrisk.get(id)
    if (!row) return
    await this.db.ausdrisk.put({ ...row, score: 0, deleted: true, ...this.stamp() })
    this.onChange()
  }

  // ---- Snore check -----------------------------------------------------------

  /** Only the outcome is kept. The answers never reach this file. Points are for doing the check, never for the outcome. */
  async saveSnoreCheck(result: { outcome: SnoreOutcome; contentVersion: string }): Promise<{ row: SnoreCheckResult; earned: Award[] }> {
    const localDate = this.today()
    const row: Row<SnoreCheckResult> = { id: newId(), localDate, ...result, deleted: false, ...this.stamp() }
    const earned = await this.db.transaction('rw', this.db.snoreChecks, this.db.ledger, async () => {
      await this.db.snoreChecks.put(row)
      return this.award({ type: 'snoreCheck', localDate })
    })
    this.onChange()
    return { row, earned }
  }

  /** Deleting a result wipes what it found. Only an empty marker is kept so the server copy is wiped too. */
  async deleteSnoreCheck(id: string): Promise<void> {
    const row = await this.db.snoreChecks.get(id)
    if (!row) return
    await this.db.snoreChecks.put({ ...row, outcome: 'none', deleted: true, ...this.stamp() })
    this.onChange()
  }

  // ---- GP follow-ups ---------------------------------------------------------

  /**
   * Keeps the GP list in step with the lights. `flags` is what the app is telling the driver
   * to see a GP about right now. The rules (health-content/follow-up.ts) decide what is added
   * and what comes off. Safe to run as often as you like: it only writes when something changes.
   */
  async reconcileFollowUps(flags: readonly GpFlag[], rules: FollowUpRules): Promise<void> {
    const today = this.today()
    const changed = await this.db.transaction('rw', this.db.followUps, async () => {
      const rows = await this.db.followUps.toArray()
      const { add, remove } = followUpChanges(rules, rows, flags, today)
      for (const topic of add) {
        await this.db.followUps.put({ id: newId(), topic, raisedOn: today, status: 'open', statusOn: today, remindOn: null, deleted: false, ...this.stamp() })
      }
      for (const id of remove) {
        const row = rows.find((r) => r.id === id)
        if (row) await this.db.followUps.put({ ...row, deleted: true, remindOn: null, ...this.stamp() })
      }
      return add.length + remove.length > 0
    })
    if (changed) this.onChange()
  }

  /**
   * "I've booked", "I've been" or "Stop reminding me", for the whole GP list at once.
   * No points: seeing a GP is not a game.
   */
  async markFollowUps(status: Exclude<FollowUp['status'], 'open'>, rules: FollowUpRules): Promise<number> {
    const today = this.today()
    // After "I've booked", the app asks "been yet?" a while later. Otherwise there is nothing to remind.
    const remindOn = status === 'booked' ? askAgainOn(rules, today) : null
    const count = await this.db.transaction('rw', this.db.followUps, async () => {
      const rows = (await this.db.followUps.toArray()).filter((r) => isActive(r) && r.status !== status)
      for (const row of rows) await this.db.followUps.put({ ...row, status, statusOn: today, remindOn, ...this.stamp() })
      return rows.length
    })
    if (count > 0) this.onChange()
    return count
  }

  /** "Not now" (for what is not booked yet) or "Not yet" (for a booked visit): hides the reminder until the given day. */
  async snoozeFollowUps(which: 'open' | 'booked', until: LocalDate): Promise<void> {
    const count = await this.db.transaction('rw', this.db.followUps, async () => {
      const rows = (await this.db.followUps.toArray()).filter((r) => isActive(r) && r.status === which)
      for (const row of rows) await this.db.followUps.put({ ...row, remindOn: until, ...this.stamp() })
      return rows.length
    })
    if (count > 0) this.onChange()
  }

  // ---- Consent --------------------------------------------------------------

  async getConsents(): Promise<ConsentState> {
    return currentConsents(await this.db.consents.toArray())
  }

  /**
   * Records a yes or a no. Saying no to something also switches off whatever depends on it.
   *
   * The newest line for each kind is the one that counts, so every new line is stamped
   * later than every line already there. That holds even if this phone's clock is slow,
   * or the earlier lines were stamped by the server: a fresh "no" always beats an older "yes".
   */
  async recordConsent(kind: ConsentKind, granted: boolean): Promise<void> {
    const kinds = granted ? [kind] : [kind, ...kindsToSwitchOffWith(kind)]
    await this.db.transaction('rw', this.db.consents, async () => {
      const rows = await this.db.consents.toArray()
      const state = currentConsents(rows)
      let newest: string | null = null
      for (const row of rows) {
        const at = fixStamp(row.createdAt)
        if (!newest || at > newest) newest = at
      }
      for (const k of kinds) {
        if (!granted && !state[k] && k !== kind) continue
        newest = stampAfter(this.clock(), newest)
        await this.db.consents.put({ id: newId(), kind: k, granted, wordingVersion: CONSENT_WORDING_VERSION, createdAt: newest, dirty: 1 })
      }
    })
    this.onChange()
  }

  // ---- Chats ----------------------------------------------------------------

  /** A new chat message always goes at the bottom, even if this phone's clock is slow. */
  async sendCoachMessage(body: string): Promise<CoachMessage> {
    const row = await this.db.transaction('rw', this.db.coachMessages, async () => {
      const newest = (await this.db.coachMessages.orderBy('createdAt').last())?.createdAt
      const made: Row<CoachMessage> = { id: newId(), sender: 'driver', body: body.trim().slice(0, 1000), createdAt: stampAfter(this.clock(), newest), readAt: null, dirty: 1 }
      await this.db.coachMessages.put(made)
      return made
    })
    this.onChange()
    return row
  }

  /** Adds a message that stays on this phone (a typed message, a safety card or a demo reply). It goes at the bottom. */
  async addAiMessage(message: Pick<AiMessage, 'role' | 'body' | 'flag'>): Promise<AiMessage> {
    return this.db.transaction('rw', this.db.aiMessages, async () => {
      const newest = (await this.db.aiMessages.orderBy('createdAt').last())?.createdAt
      const row: AiMessage = { id: newId(), createdAt: stampAfter(this.clock(), newest), role: message.role, body: message.body, flag: message.flag }
      await this.db.aiMessages.put(row)
      return row
    })
  }

  /**
   * Saves what the AI coach on the server sent back. Those messages carry the server's time.
   * Everything already in the chat was written before them, so it is kept above them,
   * even when this phone's clock runs fast.
   */
  async addAiReply(messages: readonly AiMessage[]): Promise<void> {
    if (messages.length === 0) return
    const incoming = messages.map((m) => ({ id: m.id, role: m.role, body: m.body, flag: m.flag, createdAt: fixStamp(m.createdAt) }))
    const ids = new Set(incoming.map((m) => m.id))
    const first = incoming.reduce((min, m) => (m.createdAt < min ? m.createdAt : min), incoming[0]!.createdAt)
    await this.db.transaction('rw', this.db.aiMessages, async () => {
      const ahead = (await this.db.aiMessages.where('createdAt').aboveOrEqual(first).sortBy('createdAt')).filter((m) => !ids.has(m.id))
      if (ahead.length > 0) {
        // Slot them in just before the new messages, a thousandth of a second apart,
        // or closer still if the message before them leaves less room than that.
        const before = (await this.db.aiMessages.where('createdAt').below(first).last())?.createdAt
        const end = stampMicros(first)
        const room = before ? end - stampMicros(before) : Number.POSITIVE_INFINITY
        const step = Math.max(1, Math.min(1000, Math.floor(room / (ahead.length + 1))))
        for (const [i, row] of ahead.entries()) {
          await this.db.aiMessages.put({ ...row, createdAt: microsToStamp(end - (ahead.length - i) * step) })
        }
      }
      await this.db.aiMessages.bulkPut(incoming)
    })
  }

  async clearAiChat(): Promise<void> {
    await this.db.aiMessages.clear()
  }

  // ---- The driver's own data: download and delete -----------------------------

  /** Everything this phone holds about the driver, as one file they can keep. */
  async exportAll(): Promise<ExportFile> {
    const data: Record<string, unknown[]> = {}
    for (const table of DATA_TABLES) {
      const rows = await this.db.table(table).toArray()
      data[table] = rows.map((row: Record<string, unknown>) => {
        const { dirty: _dirty, confirmed: _confirmed, ...rest } = row
        return rest
      })
    }
    return {
      app: appSettings.name,
      exportedAt: this.clock().toISOString(),
      data,
    }
  }

  /** Removes everything from this phone. */
  async wipeLocal(): Promise<void> {
    await this.db.transaction('rw', this.db.tables, async () => {
      for (const table of this.db.tables) await table.clear()
    })
  }

  async countUnsynced(): Promise<number> {
    let n = 0
    for (const table of DATA_TABLES) {
      if (table === 'ledger' || table === 'aiMessages') continue
      n += await this.db.table(table).where('dirty').equals(1).count()
    }
    return n
  }
}
