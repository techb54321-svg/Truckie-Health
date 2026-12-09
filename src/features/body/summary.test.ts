import { content } from '../../../health-content/index.ts'
import type { BodyEntry, BodyMeasure } from '../../data/types.ts'
import { bmi, classifyBp, classifySleep, classifyWaist, classifyWeight } from '../../domain/body.ts'
import { addDays, type LocalDate } from '../../domain/dates.ts'
import { MEASURE_ROUTES, measureFromRoute, measureNow, sleepPerDay } from './summary.ts'

const TODAY = '2026-03-12' as LocalDate
const NOBODY = { sex: null, heightCm: null }

let n = 0
/** A made-up reading, a number of days before today. */
function reading(measure: BodyMeasure, daysAgo: number, numbers: { systolic?: number; diastolic?: number; value?: number }, deleted = false): BodyEntry {
  const localDate = addDays(TODAY, -daysAgo)
  return {
    id: `r${++n}`,
    measure,
    localDate,
    takenAt: `${localDate}T07:00:00.000Z`,
    systolic: numbers.systolic ?? null,
    diastolic: numbers.diastolic ?? null,
    value: numbers.value ?? null,
    deleted,
    updatedAt: `${localDate}T07:00:00.000Z`,
  }
}

describe('the dials on the Body check dashboard', () => {
  it('shows no number and no light when nothing has been logged', () => {
    for (const measure of ['bp', 'waist', 'weight', 'sleep'] as const) {
      expect(measureNow(content, measure, [], NOBODY, TODAY)).toMatchObject({ latest: null, band: null, valueText: null, needs: null, trend: [] })
    }
  })

  it('shows the newest blood pressure reading, with the light the health content gives it', () => {
    const all = [reading('bp', 20, { systolic: 150, diastolic: 95 }), reading('bp', 1, { systolic: 128, diastolic: 82 }), reading('bp', 9, { systolic: 135, diastolic: 88 })]
    const now = measureNow(content, 'bp', all, NOBODY, TODAY)
    expect(now.valueText).toBe('128/82')
    expect(now.band).toEqual(classifyBp(content.bloodPressure, 128, 82))
    // The little trend line runs oldest to newest.
    expect(now.trend).toEqual([150, 135, 128])
  })

  it('ignores readings the driver has deleted, and other measures', () => {
    const all = [reading('bp', 5, { systolic: 120, diastolic: 80 }), reading('bp', 1, { systolic: 190, diastolic: 120 }, true), reading('waist', 0, { value: 101 })]
    const now = measureNow(content, 'bp', all, NOBODY, TODAY)
    expect(now.valueText).toBe('120/80')
    expect(now.trend).toEqual([120])
  })

  it('keeps the trend line to the last 12 readings', () => {
    const all = Array.from({ length: 20 }, (_, i) => reading('weight', 40 - i, { value: 100 + i }))
    const now = measureNow(content, 'weight', all, NOBODY, TODAY)
    expect(now.trend).toHaveLength(12)
    expect(now.trend.at(-1)).toBe(119)
    expect(now.valueText).toBe('119')
  })

  it('asks for sex before giving waist a light', () => {
    const all = [reading('waist', 2, { value: 101.26 })]
    const unknown = measureNow(content, 'waist', all, NOBODY, TODAY)
    expect(unknown).toMatchObject({ valueText: '101.3', needs: 'sex' })
    expect(unknown.band).toEqual(classifyWaist(content.waist, 101.26, null))

    const known = measureNow(content, 'waist', all, { sex: 'male', heightCm: null }, TODAY)
    expect(known.needs).toBeNull()
    expect(known.band).toEqual(classifyWaist(content.waist, 101.26, 'male'))
  })

  it('asks for height before working out BMI for weight', () => {
    const all = [reading('weight', 3, { value: 98 })]
    const unknown = measureNow(content, 'weight', all, NOBODY, TODAY)
    expect(unknown).toMatchObject({ valueText: '98', needs: 'height', bmi: null })

    const known = measureNow(content, 'weight', all, { sex: null, heightCm: 180 }, TODAY)
    expect(known.needs).toBeNull()
    expect(known.bmi).toBe(bmi(98, 180))
    expect(known.band).toEqual(classifyWeight(content.weight, 98, 180))
  })

  it('judges sleep on the average over the last week, not on one night', () => {
    const days = content.sleep.averageOverDays
    const all = Array.from({ length: days }, (_, i) => reading('sleep', i, { value: i === 0 ? 4 : 8 }))
    const now = measureNow(content, 'sleep', all, NOBODY, TODAY)
    // One short night among good ones. The average is kept to one decimal place.
    const average = Math.round(((4 + 8 * (days - 1)) / days) * 10) / 10
    expect(now.sleepAverage).toBe(average)
    expect(now.valueText).toBe(String(average))
    expect(now.band).toEqual(classifySleep(content.sleep, now.sleepAverage))
    // The latest single night is still kept, for the "last logged" line.
    expect(now.latest?.value).toBe(4)
  })
})

describe('the sleep chart', () => {
  it('adds up a nap and a main sleep on the same day, oldest day first', () => {
    const all = [reading('sleep', 0, { value: 5 }), reading('sleep', 0, { value: 1.5 }), reading('sleep', 2, { value: 7 }), reading('sleep', 1, { value: 6 }, true), reading('waist', 0, { value: 100 })]
    expect(sleepPerDay(all)).toEqual([
      { date: addDays(TODAY, -2), value: 7 },
      { date: TODAY, value: 6.5 },
    ])
  })
})

describe('the address of each body check page', () => {
  it('turns an address back into its measure', () => {
    for (const [measure, route] of Object.entries(MEASURE_ROUTES)) expect(measureFromRoute(route)).toBe(measure)
  })

  it('gives nothing for an address it does not know', () => {
    expect(measureFromRoute('cholesterol')).toBeNull()
    expect(measureFromRoute(undefined)).toBeNull()
  })
})
