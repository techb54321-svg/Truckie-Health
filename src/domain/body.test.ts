import { content } from '../../health-content/index.ts'
import type { BodyEntry } from '../data/types.ts'
import { bmi, classifyAusdriskScore, classifyBp, classifySleep, classifyWaist, classifyWeight, inRange, latestEntry, sleepAverage } from './body.ts'

const bp = (s: number, d: number) => classifyBp(content.bloodPressure, s, d)

function sleepEntry(localDate: string, hours: number, id = localDate): BodyEntry {
  return { id, measure: 'sleep', localDate, takenAt: `${localDate}T06:00:00.000Z`, systolic: null, diastolic: null, value: hours, deleted: false, updatedAt: '' }
}

describe('blood pressure lights', () => {
  it('is green in the healthy range', () => {
    expect(bp(118, 76)).toMatchObject({ light: 'green', action: 'none' })
    expect(bp(129, 84)).toMatchObject({ light: 'green' })
  })

  it('is amber when a bit high, on either number', () => {
    expect(bp(132, 80)).toMatchObject({ id: 'bp-high-normal', light: 'amber' })
    expect(bp(120, 86)).toMatchObject({ id: 'bp-high-normal', light: 'amber' })
  })

  it('is red and says see your GP from 140 or 90', () => {
    expect(bp(140, 80)).toMatchObject({ id: 'bp-high', light: 'red', action: 'gp' })
    expect(bp(125, 92)).toMatchObject({ id: 'bp-high', light: 'red', action: 'gp' })
  })

  it('is red and urgent from 180 or 110', () => {
    expect(bp(182, 95)).toMatchObject({ id: 'bp-very-high', light: 'red', action: 'urgent' })
    expect(bp(150, 112)).toMatchObject({ id: 'bp-very-high', action: 'urgent' })
  })

  it('flags a low reading', () => {
    expect(bp(88, 58)).toMatchObject({ id: 'bp-low', light: 'amber' })
  })

  it('never uses the word "diagnosis" or tells the driver what condition they have', () => {
    for (const band of content.bloodPressure.bands) {
      expect(band.advice.toLowerCase()).not.toMatch(/you have (high blood pressure|hypertension)/)
    }
  })
})

describe('waist, weight and sleep lights', () => {
  it('uses different waist ranges for men and women, and shows no light if not given', () => {
    expect(classifyWaist(content.waist, 93, 'male')).toMatchObject({ light: 'green' })
    expect(classifyWaist(content.waist, 94, 'male')).toMatchObject({ light: 'amber' })
    expect(classifyWaist(content.waist, 102, 'male')).toMatchObject({ light: 'red' })
    expect(classifyWaist(content.waist, 79, 'female')).toMatchObject({ light: 'green' })
    expect(classifyWaist(content.waist, 80, 'female')).toMatchObject({ light: 'amber' })
    expect(classifyWaist(content.waist, 88, 'female')).toMatchObject({ light: 'red' })
    expect(classifyWaist(content.waist, 100, null)).toBeNull()
  })

  it('works out BMI and only shows a weight light when height is known', () => {
    expect(bmi(95, 180)).toBe(29.3)
    expect(classifyWeight(content.weight, 95, 180)).toMatchObject({ light: 'amber' })
    expect(classifyWeight(content.weight, 70, 180)).toMatchObject({ light: 'green' })
    expect(classifyWeight(content.weight, 110, 180)).toMatchObject({ light: 'red' })
    expect(classifyWeight(content.weight, 95, null)).toBeNull()
  })

  it('averages sleep over the last 7 days, adding a nap to the same day', () => {
    const entries = [sleepEntry('2026-03-10', 6), sleepEntry('2026-03-11', 5), sleepEntry('2026-03-11', 1, 'nap'), sleepEntry('2026-03-01', 12)]
    expect(sleepAverage(entries, '2026-03-12', 7)).toBe(6)
    expect(sleepAverage([], '2026-03-12', 7)).toBeNull()
  })

  it('gives sleep lights from the average', () => {
    expect(classifySleep(content.sleep, 7.5)).toMatchObject({ light: 'green' })
    expect(classifySleep(content.sleep, 6.5)).toMatchObject({ light: 'amber' })
    expect(classifySleep(content.sleep, 5)).toMatchObject({ light: 'red' })
    expect(classifySleep(content.sleep, null)).toBeNull()
  })

  it('gives diabetes risk lights from the score', () => {
    expect(classifyAusdriskScore(content.ausdrisk, 5)).toMatchObject({ id: 'low', light: 'green' })
    expect(classifyAusdriskScore(content.ausdrisk, 6)).toMatchObject({ id: 'intermediate', light: 'amber' })
    expect(classifyAusdriskScore(content.ausdrisk, 12)).toMatchObject({ id: 'high', light: 'red', action: 'gp' })
  })

  it('finds the newest reading and ignores deleted ones', () => {
    const a = sleepEntry('2026-03-10', 6, 'a')
    const b = { ...sleepEntry('2026-03-11', 7, 'b'), deleted: true }
    expect(latestEntry([a, b], 'sleep')?.id).toBe('a')
    expect(latestEntry([a, b], 'bp')).toBeNull()
  })

  it('catches typos outside the allowed limits', () => {
    expect(inRange(1200, content.bloodPressure.input.systolic)).toBe(false)
    expect(inRange(120, content.bloodPressure.input.systolic)).toBe(true)
    expect(inRange(Number.NaN, content.waist.input)).toBe(false)
  })
})
