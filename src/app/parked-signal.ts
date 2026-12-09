/**
 * Road safety: a way for a screen to tell the "Are you parked?" check that the phone seems
 * to be moving. Only the Stops map uses it, when the driver asks for "near me" and the phone
 * reports a speed along with the location.
 */
import { appSettings } from '../../app.settings.ts'

type Listener = () => void

const listeners = new Set<Listener>()

/** True when a speed from the phone (metres per second; empty when it does not know) is faster than the limit in the settings file. */
export function isMoving(speed: number | null | undefined): boolean {
  return typeof speed === 'number' && Number.isFinite(speed) && speed * 3.6 > appSettings.parkedCheck.movingKmh
}

/** Called by a screen that has just seen the phone moving. */
export function reportMoving(): void {
  for (const listener of [...listeners]) listener()
}

/** The parked check listens here. Returns a function that stops listening. */
export function onMoving(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
