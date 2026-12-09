import { content } from '../../health-content/index.ts'
import { SHIFT_TYPES } from '../data/types.ts'
import { addDays } from './dates.ts'
import { DEFAULT_ROSTER, findProgram, pickTasks, programDayIndex, shiftFor, tipOfTheDay } from './shift.ts'

describe('what shift is it today', () => {
  const roster = { pattern: ['night', 'night', 'night', 'night', 'off', 'off', 'longhaul'] as const }

  it('reads the weekly roster (Monday first)', () => {
    expect(shiftFor('2026-12-07', { pattern: [...roster.pattern] })).toBe('night') // Monday
    expect(shiftFor('2026-12-11', { pattern: [...roster.pattern] })).toBe('off') // Friday
    expect(shiftFor('2026-12-13', { pattern: [...roster.pattern] })).toBe('longhaul') // Sunday
  })

  it('lets a one-day change win over the roster', () => {
    const changes = [{ localDate: '2026-12-07', shift: 'off' as const, updatedAt: '' }]
    expect(shiftFor('2026-12-07', { pattern: [...roster.pattern] }, changes)).toBe('off')
    expect(shiftFor('2026-12-08', { pattern: [...roster.pattern] }, changes)).toBe('night')
  })

  it('falls back to a normal working week if the roster is missing or broken', () => {
    expect(shiftFor('2026-12-07', null)).toBe(DEFAULT_ROSTER.pattern[0])
    expect(shiftFor('2026-12-12', { pattern: ['day'] })).toBe('off')
  })
})

describe('three daily tasks that fit the shift', () => {
  it('always gives three different tasks that suit the shift, for every program and shift', () => {
    for (const program of content.programs.items) {
      for (const shift of SHIFT_TYPES) {
        for (let day = 0; day < 40; day++) {
          const picked = pickTasks(program, content.tasks, shift, day)
          expect(picked).toHaveLength(3)
          expect(new Set(picked.map((t) => t.id)).size).toBe(3)
          for (const t of picked) expect(t.shifts as readonly string[], `${program.id} ${shift} day ${day}: ${t.id}`).toContain(shift)
        }
      }
    }
  })

  it('follows the program plan for the areas', () => {
    const program = findProgram(content.programs, 'kickstart')
    const picked = pickTasks(program, content.tasks, 'day', 0)
    expect(picked.map((t) => t.area)).toEqual(['eat', 'move', 'sleep'])
  })

  it('gives the same tasks all day, and different tasks the next day', () => {
    const program = findProgram(content.programs, 'move-more')
    const today = pickTasks(program, content.tasks, 'day', 3).map((t) => t.id)
    expect(pickTasks(program, content.tasks, 'day', 3).map((t) => t.id)).toEqual(today)
    expect(pickTasks(program, content.tasks, 'day', 4).map((t) => t.id)).not.toEqual(today)
  })

  it('gives night-shift drivers night-shift tasks', () => {
    const program = findProgram(content.programs, 'night-shift-reset')
    const seen = new Set<string>()
    for (let day = 0; day < 28; day++) for (const t of pickTasks(program, content.tasks, 'night', day)) seen.add(t.id)
    expect(seen).toContain('eat-main-before-shift')
    expect(seen).toContain('sleep-after-shift')
    expect(seen).not.toContain('eat-breakfast')
  })

  it('counts program days from the start date and never goes negative', () => {
    expect(programDayIndex('2026-03-01', '2026-03-01')).toBe(0)
    expect(programDayIndex('2026-03-01', '2026-03-08')).toBe(7)
    expect(programDayIndex('2026-03-10', '2026-03-08')).toBe(0)
    expect(programDayIndex(null, '2026-03-08')).toBe(0)
  })

  it('falls back to the default program for an unknown id', () => {
    expect(findProgram(content.programs, 'nope').id).toBe(content.programs.defaultProgramId)
  })

  it('shows a tip for the shift that changes from day to day', () => {
    const a = tipOfTheDay(content.shiftTips, 'night', '2026-03-01')
    const b = tipOfTheDay(content.shiftTips, 'night', addDays('2026-03-01', 1))
    expect(a.block.shift).toBe('night')
    expect(a.block.mealPlan).toHaveLength(3)
    expect(a.tip.id).not.toBe(b.tip.id)
  })
})
