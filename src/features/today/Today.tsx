/**
 * The Today screen. There are two versions, chosen by the "threeRisks" switch in app.settings.ts:
 *
 *   on   built around the three lights: Sleep, Diabetes risk and Blood pressure (TodayThree.tsx)
 *   off  one numbered list of the day's steps (TodayClassic.tsx)
 *
 * Either way there is never more than one main button on the screen.
 */
import { appSettings } from '../../../app.settings.ts'
import { TodayClassic } from './TodayClassic.tsx'
import { TodayThree } from './TodayThree.tsx'

export function Today() {
  return appSettings.features.threeRisks ? <TodayThree /> : <TodayClassic />
}
