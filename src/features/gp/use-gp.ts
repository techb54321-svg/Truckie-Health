/** Live data for the GP list: the driver's numbers, what is flagged, and what is on the list. */
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo } from 'react'
import { appSettings } from '../../../app.settings.ts'
import { useAppState, useRepo } from '../../app/AppState.tsx'
import { useContent, useSettings, useToday } from '../../app/hooks.ts'
import type { AusdriskResult, BodyEntry, FollowUp, SnoreCheckResult } from '../../data/types.ts'
import { followUpCard, type FollowUpCard, type GpFlag } from '../../domain/follow-up.ts'
import { gpPicture, type GpNumber } from './picture.ts'

export interface GpNow {
  numbers: GpNumber[]
  flags: GpFlag[]
  /** Every line of the GP list, including finished ones. */
  rows: FollowUp[]
  /** The reminder for the Today screen. null when there is nothing to say. */
  card: FollowUpCard | null
  /** What the picture was worked out from, for the screens that need a little more. */
  entries: BodyEntry[]
  risks: AusdriskResult[]
  snoreChecks: SnoreCheckResult[]
}

/** undefined while the phone's store is still being read. */
export function useGp(): GpNow | undefined {
  const repo = useRepo()
  const content = useContent()
  const today = useToday()
  const settings = useSettings()
  const entries = useLiveQuery(() => repo.db.bodyEntries.toArray(), [repo])
  const risks = useLiveQuery(() => repo.db.ausdrisk.toArray(), [repo])
  const snoreChecks = useLiveQuery(() => repo.db.snoreChecks.toArray(), [repo])
  const rows = useLiveQuery(() => repo.db.followUps.toArray(), [repo])
  return useMemo(() => {
    if (!settings || !entries || !risks || !snoreChecks || !rows) return undefined
    const { numbers, flags } = gpPicture(content, { entries, risks, snoreChecks, settings, today })
    return { numbers, flags, rows, card: followUpCard(content.followUp, rows, flags, today), entries, risks, snoreChecks }
  }, [content, settings, entries, risks, snoreChecks, rows, today])
}

/**
 * Keeps the GP list in step with the lights, in the background, on every screen.
 * It draws nothing. It waits while the phone is talking to the server, so two phones
 * do not both add the same thing.
 */
export function GpListKeeper() {
  const repo = useRepo()
  const content = useContent()
  const { sync } = useAppState()
  const gp = useGp()
  const busy = sync.status === 'syncing'
  // A short description of everything that matters, so the work below only runs when it changes.
  const picture = gp ? JSON.stringify([gp.flags, gp.rows.map((r) => [r.id, r.topic, r.status, r.statusOn, r.deleted])]) : null
  const flags = gp?.flags
  useEffect(() => {
    if (!appSettings.features.gpList || busy || !flags || picture === null) return
    void repo.reconcileFollowUps(flags, content.followUp)
    // "picture" stands in for the flags and the rows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, content, busy, picture])
  return null
}
