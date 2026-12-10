/**
 * Works out what each dial on the Body check dashboard should show:
 * the latest number, its light, and what is missing if no light can be shown.
 * The numbers that decide each light live in health-content/thresholds.
 */
import type { Content } from '../../../health-content/index.ts'
import type { BodyEntry, BodyMeasure, DriverSettings } from '../../data/types.ts'
import { bmi, classifyBp, classifySleep, classifyWaist, classifyWeight, latestEntry, sleepAverage, type BandResult } from '../../domain/body.ts'
import type { LocalDate } from '../../domain/dates.ts'

export interface MeasureNow {
  measure: BodyMeasure
  /** The newest reading, or null if nothing has been logged. */
  latest: BodyEntry | null
  /** The light and message. null when there is no reading, or something is missing. */
  band: BandResult | null
  /** The number to show big, already tidied: "128/82", "102", "7.5". */
  valueText: string | null
  /** What the driver still needs to tell us before a light can be shown. */
  needs: 'sex' | 'height' | null
  /** Numbers for the little trend line, oldest first. */
  trend: number[]
  /** Weight only: body mass index, when a height is known. */
  bmi: number | null
  /** Sleep only: how many days the average covers. */
  sleepAverage: number | null
  /**
   * The driver's first reading, tidied like valueText, so the screen can say "Started at 108".
   * null until there are readings on two different days. Not used for sleep, which is an average.
   */
  startedAt: string | null
}

const tidy = (n: number) => String(Math.round(n * 10) / 10)

export function measureNow(content: Content, measure: BodyMeasure, all: readonly BodyEntry[], settings: Pick<DriverSettings, 'sex' | 'heightCm'>, today: LocalDate): MeasureNow {
  const entries = all.filter((e) => e.measure === measure && !e.deleted).sort((a, b) => a.takenAt.localeCompare(b.takenAt))
  const latest = latestEntry(entries, measure)
  const base: MeasureNow = { measure, latest, band: null, valueText: null, needs: null, trend: [], bmi: null, sleepAverage: null, startedAt: null }
  if (!latest) return base
  const recent = entries.slice(-12)
  const first = entries[0]
  const earlier = first && first.localDate !== latest.localDate ? first : null

  if (measure === 'bp') {
    if (latest.systolic === null || latest.diastolic === null) return base
    return {
      ...base,
      startedAt: earlier && earlier.systolic !== null && earlier.diastolic !== null ? `${earlier.systolic}/${earlier.diastolic}` : null,
      band: classifyBp(content.bloodPressure, latest.systolic, latest.diastolic),
      valueText: `${latest.systolic}/${latest.diastolic}`,
      trend: recent.map((e) => e.systolic).filter((v) => v !== null),
    }
  }
  if (latest.value === null) return base
  const trend = recent.map((e) => e.value).filter((v) => v !== null)
  const startedAt = earlier && earlier.value !== null ? tidy(earlier.value) : null

  if (measure === 'waist') {
    return { ...base, startedAt, band: classifyWaist(content.waist, latest.value, settings.sex), valueText: tidy(latest.value), needs: settings.sex ? null : 'sex', trend }
  }
  if (measure === 'weight') {
    return {
      ...base,
      startedAt,
      band: classifyWeight(content.weight, latest.value, settings.heightCm),
      valueText: tidy(latest.value),
      needs: settings.heightCm ? null : 'height',
      trend,
      bmi: settings.heightCm ? bmi(latest.value, settings.heightCm) : null,
    }
  }
  // Sleep: the light goes by the average over the last week, not one night.
  const average = sleepAverage(entries, today, content.sleep.averageOverDays)
  return { ...base, band: classifySleep(content.sleep, average), valueText: average === null ? tidy(latest.value) : tidy(average), trend, sleepAverage: average }
}

/** One number per day for the sleep chart (a nap and a main sleep on the same day add up). */
export function sleepPerDay(entries: readonly BodyEntry[]): { date: LocalDate; value: number }[] {
  const perDay = new Map<LocalDate, number>()
  for (const e of entries) {
    if (e.measure !== 'sleep' || e.deleted || e.value === null) continue
    perDay.set(e.localDate, (perDay.get(e.localDate) ?? 0) + e.value)
  }
  return [...perDay.entries()].map(([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date))
}

/** The route name for each measure, as used in the address bar. */
export const MEASURE_ROUTES: Record<BodyMeasure, string> = { bp: 'blood-pressure', waist: 'waist', weight: 'weight', sleep: 'sleep' }

export function measureFromRoute(route: string | undefined): BodyMeasure | null {
  const hit = (Object.entries(MEASURE_ROUTES) as [BodyMeasure, string][]).find(([, r]) => r === route)
  return hit ? hit[0] : null
}
