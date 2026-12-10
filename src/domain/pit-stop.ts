/**
 * The pit stop: which routine to offer, and which line of the meal plan fits.
 * The rules themselves are health content (health-content/pit-stop.ts). Pure functions:
 * nothing here is saved or sent.
 */
import type { AreaId } from '../../app.settings.ts'
import type { Content } from '../../health-content/index.ts'
import type { ShiftType } from '../data/types.ts'
import { daysBetween, type LocalDate } from './dates.ts'
import { tipOfTheDay } from './shift.ts'

type Recipe = Content['pitStop']
type Routine = Content['routines']['items'][number]
type GentleRule = Recipe['goGently'][number]

/** Where the driver is at in their shift: starting, on a break, or finished. */
export type MomentId = Recipe['moments'][number]['id']

export interface RoutineOffer {
  /** The routines to offer, in order. The first is shown; "A different one" moves to the next. */
  routines: Routine[]
  /** Set when today's check-in says to go gently: the words to show, and a safety card to show again. */
  gently: Pick<GentleRule, 'area' | 'text' | 'showCard'> | null
}

export interface OfferInput {
  /** Null on a day off, when the question is not asked. */
  moment: MomentId | null
  date: LocalDate
  /** How many routines the driver has already finished today. A second pit stop starts with a different one. */
  doneToday: number
  /** The areas where today's check-in was the lowest answer. */
  rough: readonly AreaId[]
}

/** Which routines a pit stop offers. The same inputs always give the same answer. */
export function routinesForPitStop(recipe: Recipe, routines: Content['routines'], input: OfferInput): RoutineOffer {
  const find = (id: string) => routines.items.find((r) => r.id === id)
  const ids: readonly string[] = (input.moment ? recipe.moments.find((m) => m.id === input.moment)?.routines : undefined) ?? recipe.dayOff.routines
  // Take turns: a different routine comes first each day, and again after each one finished today.
  const turn = ids.length === 0 ? 0 : (Math.abs(daysBetween('2000-01-01', input.date)) + Math.max(0, input.doneToday)) % ids.length
  const inTurn = [...ids.slice(turn), ...ids.slice(0, turn)].map(find).filter((r): r is Routine => r !== undefined)

  const rule = recipe.goGently.find((g) => input.rough.includes(g.area))
  const gentle = rule ? find(rule.routine) : undefined
  if (!rule || !gentle) return { routines: inTurn, gently: null }
  return {
    routines: rule.onlyThis ? [gentle] : [gentle, ...inTurn.filter((r) => r.id !== gentle.id)],
    gently: { area: rule.area, text: rule.text, showCard: rule.showCard },
  }
}

/**
 * The one tip shown when a pit stop is finished. After "Done for the day" it is a sleep tip for
 * the driver's shift, a different one each day. At any other time it is the shift's tip of the day.
 */
export function tipForPitStop(tips: Content['shiftTips'], shift: ShiftType, moment: MomentId | null, date: LocalDate) {
  const { block, tip } = tipOfTheDay(tips, shift, date)
  const sleepTips = block.tips.filter((t) => t.area === 'sleep')
  if (moment !== 'end' || sleepTips.length === 0) return { tip, beforeSleep: false }
  const day = Math.abs(daysBetween('2026-01-01', date))
  return { tip: sleepTips[day % sleepTips.length]!, beforeSleep: true }
}

/** The line of the shift's meal plan for this part of the shift. */
export function mealFor(tips: Content['shiftTips'], shift: ShiftType, moment: MomentId | null) {
  if (!moment) return null
  const block = tips.shifts.find((s) => s.shift === shift)
  return block?.mealPlan.find((meal) => meal.moment === moment) ?? null
}
