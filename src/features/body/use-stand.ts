/**
 * Where the driver stands on the three lights (Sleep, Diabetes risk and Blood pressure), for the Today screen
 * and Body check. It adds nothing new: it reads the lights the app already shows and groups
 * them the way health-content/front-door.ts says.
 */
import { useMemo } from 'react'
import { appSettings } from '../../../app.settings.ts'
import { useContent } from '../../app/hooks.ts'
import { goalNow, startingDone, type Goal, type GoalNow, type MemberId, type StartingId } from '../../domain/front-door.ts'
import { useGp, type GpNow } from '../gp/use-gp.ts'

/** Anything switched off in app.settings.ts is left out of the goals and the starting checks. */
export function partAvailable(id: MemberId | StartingId): boolean {
  return id !== 'snore' || appSettings.features.snoreCheck
}

export interface Stand {
  goals: { goal: Goal; now: GoalNow }[]
  /** The driver's average sleep as Body check shows it ("6.1"). null when no sleep is logged. */
  sleepHours: string | null
  /** The starting checks the driver has done at least once. */
  startingDone: StartingId[]
  /** The numbers and results it was all worked out from. */
  gp: GpNow
}

/** undefined while the phone's store is still being read. */
export function useStand(): Stand | undefined {
  const content = useContent()
  const gp = useGp()
  return useMemo(() => {
    if (!gp) return undefined
    const known = gp.numbers.map((n) => ({ id: n.topic, light: n.light }))
    return {
      goals: content.frontDoor.goals.map((goal) => ({ goal, now: goalNow(goal, known, partAvailable) })),
      sleepHours: gp.numbers.find((n) => n.topic === 'sleep')?.valueText ?? null,
      startingDone: startingDone(gp),
      gp,
    }
  }, [content, gp])
}
