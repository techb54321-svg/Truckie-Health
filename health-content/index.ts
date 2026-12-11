/**
 * Everything in the health-content folder, gathered in one place.
 * The app only ever reads health content through this file.
 */
import { aiCoach } from './ai-coach.ts'
import { areas } from './areas.ts'
import { ausdrisk } from './ausdrisk.ts'
import { checkins } from './checkins.ts'
import { evidence } from './evidence.ts'
import { followUp } from './follow-up.ts'
import { foodGuide } from './food-guide.ts'
import { frontDoor } from './front-door.ts'
import { habits } from './habits.ts'
import { localise } from './localise.ts'
import { longHaul } from './long-haul.ts'
import { medical } from './medical.ts'
import { oneChange } from './one-change.ts'
import { phoneCoaching } from './phone-coaching.ts'
import { pitStop } from './pit-stop.ts'
import { programs } from './programs.ts'
import { redFlags } from './red-flags.ts'
import { routinePictures } from './routine-pictures.ts'
import { routines } from './routines.ts'
import { safety } from './safety.ts'
import { shiftTips } from './shift-tips.ts'
import { snoreCheck } from './snore-check.ts'
import { tasks } from './tasks.ts'
import { bloodPressure } from './thresholds/blood-pressure.ts'
import { sleep } from './thresholds/sleep.ts'
import { waist } from './thresholds/waist.ts'
import { weight } from './thresholds/weight.ts'
import { overlays } from './translations/index.ts'

export const content = {
  areas,
  checkins,
  safety,
  redFlags,
  bloodPressure,
  waist,
  weight,
  sleep,
  ausdrisk,
  aiCoach,
  tasks,
  programs,
  routines,
  routinePictures,
  pitStop,
  habits,
  shiftTips,
  foodGuide,
  medical,
  // Added after the evidence review (December 2026). New files go at the end, so the
  // section numbers in the review sheet stay the same for everything above.
  snoreCheck,
  followUp,
  longHaul,
  phoneCoaching,
  evidence,
  // Added with the new front door (December 2026): one goal, the lights, one first-time path.
  frontDoor,
  // Added with the three lights (December 2026): one small habit at a time, for one light.
  oneChange,
}

export type Content = typeof content
export type ContentFileName = keyof Content

const cache = new Map<string, Content>()

/** The health content in the chosen language (English where there is no translation yet). */
export function getContent(locale: string): Content {
  const hit = cache.get(locale)
  if (hit) return hit
  const overlay = overlays[locale]
  let result: Content = content
  if (overlay) {
    const out: Record<string, unknown> = {}
    for (const [name, file] of Object.entries(content)) out[name] = localise(file.meta.id, file, overlay)
    result = out as Content
  }
  cache.set(locale, result)
  return result
}
