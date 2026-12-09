/**
 * Syncing: sends what changed on the phone up to the server, and brings down what changed there.
 *
 * - The phone is always usable. Syncing happens in the background when there is signal.
 * - Sending is safe to repeat: every row has a fixed identity, so a retry cannot create doubles.
 * - If a row was changed on the phone and has not been sent yet, the phone's copy wins.
 * - Points: the phone shows points straight away, then the server's ledger has the final say.
 */
import { BackendError, PULL_TABLES, PUSH_TABLES, type Backend, type PullTable, type PushTable, type RemoteRow } from './backend.ts'
import { toStamp } from '../domain/times.ts'
import { ME, type TruckieDb } from './db.ts'

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error'

export interface SyncResult {
  ok: boolean
  pushed: number
  pulled: number
  error?: BackendError['code']
}

const SINGLE_ROW: readonly string[] = ['profile', 'settings']

function strip(row: Record<string, unknown>): RemoteRow {
  const { dirty: _dirty, confirmed: _confirmed, ...rest } = row
  if (rest.id === ME) delete rest.id
  return rest
}

function primaryKey(db: TruckieDb, table: string, row: Record<string, unknown>): unknown {
  const keyPath = db.table(table).schema.primKey.keyPath
  if (Array.isArray(keyPath)) return keyPath.map((k) => row[k])
  return row[keyPath as string]
}

export class SyncEngine {
  private running: Promise<SyncResult> | null = null
  private readonly db: TruckieDb
  private readonly backend: Backend

  constructor(db: TruckieDb, backend: Backend) {
    this.db = db
    this.backend = backend
  }

  /** Runs one full sync. If one is already running, waits for that one instead of starting another. */
  syncNow(): Promise<SyncResult> {
    if (!this.running) {
      this.running = this.run().finally(() => {
        this.running = null
      })
    }
    return this.running
  }

  private async run(): Promise<SyncResult> {
    let pushed = 0
    let pulled = 0
    try {
      for (const table of PUSH_TABLES) pushed += await this.pushTable(table)
      for (const table of PULL_TABLES) pulled += await this.pullTable(table)
      await this.settleLedger()
      await this.db.meta.put({ key: 'lastSyncedAt', value: toStamp(new Date()) })
      return { ok: true, pushed, pulled }
    } catch (err) {
      const code = err instanceof BackendError ? err.code : 'unknown'
      // A store closed half-way (the driver signed out) is not worth a mention.
      const storeClosed = (err as { name?: string } | null)?.name === 'DatabaseClosedError'
      if (code === 'unknown' && !storeClosed) console.error('Sync failed', err)
      return { ok: false, pushed, pulled, error: code }
    }
  }

  private async pushTable(table: PushTable): Promise<number> {
    const store = this.db.table(table)
    const dirty: Record<string, unknown>[] = await store.where('dirty').equals(1).toArray()
    if (dirty.length === 0) return 0
    // Oldest day first, so the server sees days in the order they happened (streak bonuses depend on it).
    dirty.sort((a, b) => String(a.localDate ?? a.createdAt ?? '').localeCompare(String(b.localDate ?? b.createdAt ?? '')))
    await this.backend.push(table, dirty.map(strip))
    // Mark as sent, unless the driver changed the row again while it was being sent.
    await this.db.transaction('rw', store, async () => {
      for (const row of dirty) {
        const key = primaryKey(this.db, table, row)
        const current = await store.get(key as never)
        if (current && current.updatedAt === row.updatedAt && (current.createdAt ?? null) === (row.createdAt ?? null)) {
          await store.put({ ...current, dirty: 0 })
        }
      }
    })
    return dirty.length
  }

  private async pullTable(table: PullTable): Promise<number> {
    const cursorKey = `cursor:${table}`
    const cursor = ((await this.db.meta.get(cursorKey))?.value as string | undefined) ?? null
    const page = await this.backend.pull(table, cursor)
    if (page.rows.length > 0) {
      const store = this.db.table(table)
      await this.db.transaction('rw', store, async () => {
        for (const remote of page.rows) {
          const row: Record<string, unknown> = { ...remote }
          if (SINGLE_ROW.includes(table)) row.id = ME
          if (table === 'ledger') {
            row.confirmed = 1
            delete row.updatedAt
          } else if (table === 'aiMessages') {
            delete row.updatedAt
          } else {
            const local = await store.get(primaryKey(this.db, table, row) as never)
            if (local?.dirty === 1) continue // the phone has a newer change waiting to be sent
            row.dirty = 0
          }
          await store.put(row)
        }
      })
    }
    if (page.cursor && page.cursor !== cursor) await this.db.meta.put({ key: cursorKey, value: page.cursor })
    return page.rows.length
  }

  /**
   * After everything has been sent and the server's ledger is here, drop any points the
   * phone guessed that the server did not agree with. (Normally there are none.)
   */
  private async settleLedger(): Promise<void> {
    for (const table of PUSH_TABLES) {
      if ((await this.db.table(table).where('dirty').equals(1).count()) > 0) return
    }
    await this.db.ledger.where('confirmed').equals(0).delete()
  }
}

/** True when the browser says it has a connection. (It can still be wrong; a failed sync just retries later.) */
export function looksOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false
}
