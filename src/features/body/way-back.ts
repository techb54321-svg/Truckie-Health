/**
 * Where a check goes back to when it is done.
 *
 * A check opened from a card on the Today screen goes back to the Today screen, so a driver
 * working through the starting checks lands where the next one is offered. Opened from
 * anywhere else, it goes back to Body check as before.
 */
import { useLocation } from 'react-router'

/** Passed along when a card on the Today screen opens a check. */
export const FROM_TODAY = { state: { from: 'today' } } as const

export interface WayBack {
  /** The screen to go back to. */
  to: '/' | '/body'
  toToday: boolean
}

export function useWayBack(): WayBack {
  const state: unknown = useLocation().state
  const toToday = typeof state === 'object' && state !== null && (state as { from?: unknown }).from === 'today'
  return { to: toToday ? '/' : '/body', toToday }
}
