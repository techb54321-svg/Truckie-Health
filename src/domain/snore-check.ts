/**
 * The snore check. Questions, results and wording live in health-content/snore-check.ts.
 * It gives no score and no diagnosis. The answers are never saved: only the result is.
 */
import type { Content } from '../../health-content/index.ts'
import type { SnoreCheckResult, SnoreOutcome } from '../data/types.ts'
import { daysBetween, type LocalDate } from './dates.ts'

type SnoreCheck = Content['snoreCheck']

/** true = yes, false = no. A question with no entry has not been answered yet. */
export type SnoreAnswers = Record<string, boolean>

/** The result once every question has an answer. null until then. */
export function snoreOutcome(c: SnoreCheck, answers: SnoreAnswers): SnoreOutcome | null {
  if (c.questions.some((q) => answers[q.id] === undefined)) return null
  const yesTo = (flag: SnoreCheck['questions'][number]['flag']) => c.questions.some((q) => q.flag === flag && answers[q.id] === true)
  // Sleepiness at the wheel is the strongest warning, so it is checked first.
  if (yesTo('drowsy')) return 'drowsy'
  if (yesTo('signs')) return 'signs'
  return 'none'
}

/** The light, title, advice and action that go with a result. */
export function outcomeInfo(c: SnoreCheck, outcome: SnoreOutcome): SnoreCheck['outcomes'][number] {
  const info = c.outcomes.find((o) => o.id === outcome)
  if (!info) throw new Error(`The snore check has no result called "${outcome}"`)
  return info
}

/** The newest saved result. null when there is none. */
export function latestSnoreCheck(rows: readonly SnoreCheckResult[]): SnoreCheckResult | null {
  let best: SnoreCheckResult | null = null
  for (const r of rows) {
    if (r.deleted) continue
    if (!best || r.localDate > best.localDate || (r.localDate === best.localDate && r.updatedAt > best.updatedAt)) best = r
  }
  return best
}

const DAYS_PER_MONTH = 365.25 / 12

/** True when a yearly check has never been done, or was done long enough ago to be worth doing again. */
export function checkDue(lastDoneOn: LocalDate | null, repeatAfterMonths: number, today: LocalDate): boolean {
  if (!lastDoneOn) return true
  return daysBetween(lastDoneOn, today) >= Math.round(repeatAfterMonths * DAYS_PER_MONTH)
}
