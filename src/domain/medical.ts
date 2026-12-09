/** Countdown to the next commercial driver medical. The driver types in their own due date. */
import type { Content } from '../../health-content/index.ts'
import type { Light } from '../../health-content/schema.ts'
import { daysBetween, type LocalDate } from './dates.ts'

export type MedicalState = 'notSet' | 'green' | 'amber' | 'red' | 'overdue'

export interface MedicalCountdown {
  state: MedicalState
  /** Days until due. Negative when overdue. null when no date is set. */
  daysLeft: number | null
  light: Light | null
  message: string
}

export function medicalCountdown(c: Content['medical'], dueOn: LocalDate | null, today: LocalDate): MedicalCountdown {
  if (!dueOn) return { state: 'notSet', daysLeft: null, light: null, message: c.messages.notSet }
  const daysLeft = daysBetween(today, dueOn)
  let state: MedicalState = 'green'
  if (daysLeft < 0) state = 'overdue'
  else if (daysLeft <= c.countdown.redWithinDays) state = 'red'
  else if (daysLeft <= c.countdown.amberWithinDays) state = 'amber'
  const light: Light = state === 'green' ? 'green' : state === 'amber' ? 'amber' : 'red'
  return { state, daysLeft, light, message: c.messages[state] }
}

export function checklistProgress(c: Content['medical'], ticked: readonly string[]): { done: number; total: number; complete: boolean } {
  const ids = c.checklist.map((i) => i.id as string)
  const done = ids.filter((id) => ticked.includes(id)).length
  return { done, total: ids.length, complete: done === ids.length }
}
