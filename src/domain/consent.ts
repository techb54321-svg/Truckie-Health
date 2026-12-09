/**
 * Consent: what the driver has agreed to.
 * Every yes or no is kept as a new line (nothing is overwritten), so there is a full history.
 * The current answer for each kind is simply the newest line.
 */
import { CONSENT_KINDS, type Consent, type ConsentKind } from '../data/types.ts'
import { fixStamp } from './times.ts'

/** Change this whenever the consent wording shown to drivers changes. It is saved with each answer. */
export const CONSENT_WORDING_VERSION = '2026-12-2'

export type ConsentState = Record<ConsentKind, boolean>

export function currentConsents(rows: readonly Consent[]): ConsentState {
  const state = Object.fromEntries(CONSENT_KINDS.map((k) => [k, false])) as ConsentState
  const newest = new Map<ConsentKind, { at: string; row: Consent }>()
  for (const row of rows) {
    // Tidied first, so a time from the phone and a time from the server compare fairly.
    const at = fixStamp(row.createdAt)
    const seen = newest.get(row.kind)
    if (!seen || at > seen.at || (at === seen.at && row.id > seen.row.id)) newest.set(row.kind, { at, row })
  }
  for (const [kind, { row }] of newest) state[kind] = row.granted
  return state
}

/** Some choices only make sense with another one switched on. */
export const CONSENT_NEEDS: Partial<Record<ConsentKind, ConsentKind>> = {
  coach_activity: 'core',
  coach_body: 'core',
  ai_basic: 'core',
  ai_activity: 'ai_basic',
  ai_body: 'ai_basic',
  fleet_link: 'core',
  social_feed: 'core',
  leaderboard: 'core',
}

/** Switching one thing off also switches off whatever depends on it. */
export function kindsToSwitchOffWith(kind: ConsentKind): ConsentKind[] {
  const out: ConsentKind[] = []
  const visit = (k: ConsentKind) => {
    for (const [child, parent] of Object.entries(CONSENT_NEEDS) as [ConsentKind, ConsentKind][]) {
      if (parent === k && !out.includes(child)) {
        out.push(child)
        visit(child)
      }
    }
  }
  visit(kind)
  return out
}
