/**
 * How a screen opens the guided check-in and stretch at one of its two steps,
 * and how the guided screen reads back which step was asked for.
 */
import type { GuidedStep } from '../../domain/today-plan.ts'

/** Passed along with the move to "/pitstop". */
export function openAt(step: GuidedStep) {
  return { state: { start: step } } as const
}

/** The step that was asked for, or null when the screen was opened some other way. */
export function askedFor(state: unknown): GuidedStep | null {
  const start = typeof state === 'object' && state !== null ? (state as { start?: unknown }).start : null
  return start === 'checkin' || start === 'stretch' ? start : null
}
