/**
 * Turns body check numbers into a dashboard light.
 * All the numbers that decide the light live in health-content/thresholds.
 * This file only applies them. It never diagnoses.
 */
import type { Content } from '../../health-content/index.ts'
import { matchesRule, type Action, type BpBand, type Light, type ValueBand } from '../../health-content/schema.ts'
import type { BodyEntry } from '../data/types.ts'
import { daysBetween, type LocalDate } from './dates.ts'

export interface BandResult {
  id: string
  light: Light
  title: string
  advice: string
  action: Action
}

export function classifyBp(c: Content['bloodPressure'], systolic: number, diastolic: number): BandResult {
  const bands: readonly BpBand[] = c.bands
  for (const band of bands) {
    const isCatchAll = !band.systolic && !band.diastolic
    if (isCatchAll || matchesRule(systolic, band.systolic) || matchesRule(diastolic, band.diastolic)) return band
  }
  throw new Error('Blood pressure bands must end with a catch-all band')
}

export function classifyValue(bands: readonly ValueBand[], value: number): BandResult | null {
  return bands.find((b) => matchesRule(value, b.range)) ?? null
}

export function classifyWaist(c: Content['waist'], cm: number, sex: 'male' | 'female' | null): BandResult | null {
  if (!sex) return null
  return classifyValue(c.bands[sex], cm)
}

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100
  return Math.round((weightKg / (m * m)) * 10) / 10
}

export function classifyWeight(c: Content['weight'], weightKg: number, heightCm: number | null): BandResult | null {
  if (!heightCm) return null
  return classifyValue(c.bmiBands, bmi(weightKg, heightCm))
}

/** Average sleep over the last N days that have an entry. null when nothing was logged. */
export function sleepAverage(entries: readonly BodyEntry[], today: LocalDate, days: number): number | null {
  const recent = entries.filter(
    (e) => e.measure === 'sleep' && !e.deleted && e.value !== null && daysBetween(e.localDate, today) >= 0 && daysBetween(e.localDate, today) < days,
  )
  if (recent.length === 0) return null
  // One number per day: if a driver logs two sleeps in a day (a nap and a main sleep) they add up.
  const perDay = new Map<LocalDate, number>()
  for (const e of recent) perDay.set(e.localDate, (perDay.get(e.localDate) ?? 0) + (e.value ?? 0))
  const total = [...perDay.values()].reduce((a, b) => a + b, 0)
  return Math.round((total / perDay.size) * 10) / 10
}

export function classifySleep(c: Content['sleep'], averageHours: number | null): BandResult | null {
  if (averageHours === null) return null
  return classifyValue(c.averageBands, averageHours)
}

export function classifyAusdriskScore(c: Content['ausdrisk'], score: number): BandResult {
  const band = classifyValue(c.bands, score)
  if (!band) throw new Error('AUSDRISK bands must cover every score')
  return band
}

/** Newest first. */
export function latestEntry(entries: readonly BodyEntry[], measure: BodyEntry['measure']): BodyEntry | null {
  let best: BodyEntry | null = null
  for (const e of entries) {
    if (e.measure !== measure || e.deleted) continue
    if (!best || e.takenAt > best.takenAt) best = e
  }
  return best
}

/** Checks a typed-in number is inside the allowed limits (catches typos like 1200 for 120). */
export function inRange(value: number, limits: { min: number; max: number }): boolean {
  return Number.isFinite(value) && value >= limits.min && value <= limits.max
}
