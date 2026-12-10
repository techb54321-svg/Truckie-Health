import { describe, expect, it } from 'vitest'
import { content } from '../../health-content/index.ts'
import { addDays } from './dates.ts'
import { mealFor, routinesForPitStop, tipForPitStop, type MomentId } from './pit-stop.ts'
import { tipOfTheDay } from './shift.ts'

const DAY = '2026-03-02'
const offer = (moment: MomentId | null, extra: Partial<Parameters<typeof routinesForPitStop>[2]> = {}) =>
  routinesForPitStop(content.pitStop, content.routines, { moment, date: DAY, doneToday: 0, rough: [], ...extra })
const ids = (o: ReturnType<typeof offer>) => o.routines.map((r) => r.id)

describe('which routine a pit stop offers', () => {
  it('offers the routines listed for that part of the shift, and no others', () => {
    for (const moment of content.pitStop.moments) {
      expect([...ids(offer(moment.id))].sort()).toEqual([...moment.routines].sort())
    }
    expect([...ids(offer(null))].sort()).toEqual([...content.pitStop.dayOff.routines].sort())
  })

  it('gives the same answer every time for the same day', () => {
    expect(ids(offer('break'))).toEqual(ids(offer('break')))
  })

  it('takes turns: a different routine comes first on the next day', () => {
    const today = ids(offer('break'))
    const tomorrow = ids(offer('break', { date: addDays(DAY, 1) }))
    expect(tomorrow[0]).toBe(today[1])
    // Over as many days as there are routines, each one has a turn at the front.
    const firsts = content.pitStop.moments.find((m) => m.id === 'break')!.routines.map((_, i) => ids(offer('break', { date: addDays(DAY, i) }))[0])
    expect(new Set(firsts).size).toBe(firsts.length)
  })

  it('starts a second pit stop on the same day with a different routine', () => {
    expect(ids(offer('break', { doneToday: 1 }))[0]).toBe(ids(offer('break'))[1])
  })

  it('goes gently when the driver said their body does not feel right: slow breathing only, with the safety card', () => {
    const gentle = offer('break', { rough: ['checkups'] })
    expect(ids(gentle)).toEqual(['calm-breathing'])
    expect(gentle.gently?.showCard).toBe('body-not-right')
    expect(gentle.gently?.text.length).toBeGreaterThan(20)
    // The same on a day off, and whatever else was a rough answer.
    expect(ids(offer(null, { rough: ['mind', 'checkups', 'sleep'] }))).toEqual(['calm-breathing'])
  })

  it('offers slow breathing first on a tough day, and still lets the driver pick another', () => {
    const tough = offer('break', { rough: ['mind'] })
    expect(ids(tough)[0]).toBe('calm-breathing')
    expect(ids(tough).length).toBeGreaterThan(1)
    expect(new Set(ids(tough)).size).toBe(ids(tough).length)
    expect(tough.gently?.showCard).toBeNull()
  })

  it('changes nothing for a rough answer in an area with no rule', () => {
    const plain = offer('break')
    const tired = offer('break', { rough: ['sleep', 'eat', 'move'] })
    expect(ids(tired)).toEqual(ids(plain))
    expect(tired.gently).toBeNull()
  })
})

describe('the meal line for a pit stop', () => {
  it('finds the line for each part of every shift', () => {
    for (const block of content.shiftTips.shifts) {
      for (const moment of content.pitStop.moments) {
        const meal = mealFor(content.shiftTips, block.shift, moment.id)
        expect(meal?.what, `${block.shift} ${moment.id}`).toBeTruthy()
      }
    }
  })

  it('has no line when the question was not asked', () => {
    expect(mealFor(content.shiftTips, 'off', null)).toBeNull()
  })
})

describe('the tip at the end of a pit stop', () => {
  const tips = content.shiftTips
  const SHIFTS = ['day', 'night', 'longhaul', 'off'] as const

  it('is a sleep tip for the shift after "Done for the day"', () => {
    for (const shift of SHIFTS) {
      const block = tips.shifts.find((s) => s.shift === shift)!
      for (let i = 0; i < 10; i++) {
        const shown = tipForPitStop(tips, shift, 'end', addDays(DAY, i))
        expect(shown.beforeSleep).toBe(true)
        expect(shown.tip.area).toBe('sleep')
        expect(block.tips).toContain(shown.tip)
      }
    }
  })

  it('takes turns, so every sleep tip for a shift comes up', () => {
    for (const shift of SHIFTS) {
      const sleepTips = tips.shifts.find((s) => s.shift === shift)!.tips.filter((t) => t.area === 'sleep')
      const shown = sleepTips.map((_, i) => tipForPitStop(tips, shift, 'end', addDays(DAY, i)).tip.id)
      expect(new Set(shown).size).toBe(sleepTips.length)
    }
  })

  it('is the tip of the day at any other time, and on a day off', () => {
    for (const moment of ['start', 'break', null] as const) {
      const shown = tipForPitStop(tips, 'night', moment, DAY)
      expect(shown.beforeSleep).toBe(false)
      expect(shown.tip).toBe(tipOfTheDay(tips, 'night', DAY).tip)
    }
  })

  it('has a sleep tip to give for every kind of shift', () => {
    for (const block of tips.shifts) expect(block.tips.some((t) => t.area === 'sleep'), block.shift).toBe(true)
  })
})
