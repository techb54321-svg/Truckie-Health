/**
 * Today's steps, read from what the phone has saved: the check-in, the stretch and the three
 * small things. The Today screen and the guided check-in and stretch both use it, so a step
 * has the same number, and the day has the same count, wherever the driver looks.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { appSettings } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useToday } from '../../app/hooks.ts'
import { dayPlan, type DayPlan } from '../../domain/today-plan.ts'
import { useTodayTasks, type TodayTask } from './today-tasks.ts'

export interface Day {
  plan: DayPlan
  tasks: TodayTask[]
}

/** undefined while the phone's store is still being read. */
export function useDay(): Day | undefined {
  const repo = useRepo()
  const content = useContent()
  const today = useToday()
  const tasks = useTodayTasks()
  const checkins = useLiveQuery(() => repo.db.checkins.where('localDate').equals(today).toArray(), [repo, today])
  const routines = useLiveQuery(() => repo.db.routineDone.where('localDate').equals(today).toArray(), [repo, today])
  return useMemo(() => {
    if (!tasks || !checkins || !routines) return undefined
    const questions = content.checkins.items
    const plan = dayPlan({
      checkinsDone: questions.filter((q) => checkins.some((row) => row.area === q.area)).length,
      checkinTotal: questions.length,
      routineDone: routines.some((row) => !row.deleted),
      tasksDone: tasks.map((task) => task.done),
      stretch: appSettings.features.pitStop,
    })
    return { plan, tasks }
  }, [content, tasks, checkins, routines])
}
