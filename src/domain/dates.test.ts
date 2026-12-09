import { addDays, daysBetween, isLocalDate, isoWeek, lastDays, weekdayIndex } from './dates'

describe('dates', () => {
  it('adds and subtracts days across months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(daysBetween('2026-01-01', '2026-01-31')).toBe(30)
    expect(daysBetween('2026-01-31', '2026-01-01')).toBe(-30)
  })

  it('is not thrown by daylight saving (Sydney changes in April and October)', () => {
    expect(daysBetween('2026-04-04', '2026-04-06')).toBe(2)
    expect(addDays('2026-10-03', 1)).toBe('2026-10-04')
    expect(addDays('2026-10-04', 1)).toBe('2026-10-05')
  })

  it('knows weekdays (Monday is 0)', () => {
    expect(weekdayIndex('2026-12-07')).toBe(0)
    expect(weekdayIndex('2026-12-13')).toBe(6)
  })

  it('labels ISO weeks, including the awkward ones around New Year', () => {
    expect(isoWeek('2026-12-09')).toBe('2026-W50')
    expect(isoWeek('2027-01-01')).toBe('2026-W53')
    expect(isoWeek('2027-01-04')).toBe('2027-W01')
    expect(isoWeek('2024-12-30')).toBe('2025-W01')
    expect(isoWeek('2021-01-03')).toBe('2020-W53')
  })

  it('checks that text is a real date', () => {
    expect(isLocalDate('2026-02-28')).toBe(true)
    expect(isLocalDate('2026-02-30')).toBe(false)
    expect(isLocalDate('26-2-3')).toBe(false)
    expect(isLocalDate(20260228)).toBe(false)
  })

  it('lists the last few days, oldest first', () => {
    expect(lastDays('2026-03-02', 3)).toEqual(['2026-02-28', '2026-03-01', '2026-03-02'])
  })
})
