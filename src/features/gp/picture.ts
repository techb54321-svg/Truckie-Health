/**
 * The driver's own health picture, gathered in one place for the GP list:
 *   numbers  the latest reading or result for each thing the app tracks
 *   flags    which of those the app is telling the driver to see a GP about right now
 * Nothing here is new advice. It only repeats what the lights on Body check already say.
 */
import { appSettings } from '../../../app.settings.ts'
import type { Content } from '../../../health-content/index.ts'
import type { Action, Light } from '../../../health-content/schema.ts'
import type { AusdriskResult, BodyEntry, DriverSettings, FollowUpTopic, SnoreCheckResult } from '../../data/types.ts'
import { classifyAusdriskScore } from '../../domain/body.ts'
import type { LocalDate } from '../../domain/dates.ts'
import { isGpAction, type GpFlag } from '../../domain/follow-up.ts'
import { BODY_MEASURES } from '../../domain/points.ts'
import { latestSnoreCheck, outcomeInfo } from '../../domain/snore-check.ts'
import { measureNow } from '../body/summary.ts'

export interface GpNumber {
  topic: FollowUpTopic
  /** The number to show, already tidied: "148/94", "106", "21". null for the snore check, which has no number. */
  valueText: string | null
  /** What the app said about it: "High", "Worth raising with your GP". null when no light could be shown. */
  title: string | null
  light: Light | null
  action: Action | null
  /** The day of the reading or check. */
  date: LocalDate
  /** Sleep only: the number is an average over this many days. null for a single reading. */
  averageOverDays: number | null
}

export interface GpPictureInput {
  entries: readonly BodyEntry[]
  risks: readonly AusdriskResult[]
  snoreChecks: readonly SnoreCheckResult[]
  settings: Pick<DriverSettings, 'sex' | 'heightCm'>
  today: LocalDate
}

export function latestRisk(risks: readonly AusdriskResult[]): AusdriskResult | null {
  let best: AusdriskResult | null = null
  for (const r of risks) {
    if (r.deleted) continue
    if (!best || r.localDate > best.localDate || (r.localDate === best.localDate && r.updatedAt > best.updatedAt)) best = r
  }
  return best
}

export function gpPicture(content: Content, input: GpPictureInput): { numbers: GpNumber[]; flags: GpFlag[] } {
  const numbers: GpNumber[] = []
  for (const measure of BODY_MEASURES) {
    const now = measureNow(content, measure, input.entries, input.settings, input.today)
    if (!now.latest || !now.valueText) continue
    const averageOverDays = measure === 'sleep' && now.sleepAverage !== null ? content.sleep.averageOverDays : null
    numbers.push({ topic: measure, valueText: now.valueText, title: now.band?.title ?? null, light: now.band?.light ?? null, action: now.band?.action ?? null, date: now.latest.localDate, averageOverDays })
  }
  const risk = latestRisk(input.risks)
  if (risk) {
    const band = classifyAusdriskScore(content.ausdrisk, risk.score)
    numbers.push({ topic: 'diabetes', valueText: String(risk.score), title: band.title, light: band.light, action: band.action, date: risk.localDate, averageOverDays: null })
  }
  if (appSettings.features.snoreCheck) {
    const snore = latestSnoreCheck(input.snoreChecks)
    if (snore) {
      const info = outcomeInfo(content.snoreCheck, snore.outcome)
      numbers.push({ topic: 'snore', valueText: null, title: info.title, light: info.light, action: info.action, date: snore.localDate, averageOverDays: null })
    }
  }
  const flags: GpFlag[] = []
  for (const n of numbers) if (isGpAction(n.action)) flags.push({ topic: n.topic, action: n.action, since: n.date })
  return { numbers, flags }
}
