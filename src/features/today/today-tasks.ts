/**
 * Today's three small tasks, picked from the driver's program to fit today's shift.
 * The Today screen lists them as the last steps of the day, in the order of a shift:
 * the start first, then a stop, then any time, then after the shift.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import type { Content } from '../../../health-content/index.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useSettings, useShift, useToday } from '../../app/hooks.ts'
import type { TaskSlot } from '../../data/types.ts'
import { findProgram, findTask, pickTasks, programDayIndex } from '../../domain/shift.ts'

const SLOTS: TaskSlot[] = [1, 2, 3]
/** The order the tasks are listed in, so the numbers on the Today screen follow the shift. */
const WHEN_ORDER: Record<Content['tasks']['items'][number]['when'], number> = { start: 0, break: 1, any: 2, end: 3 }

export interface TodayTask {
  slot: TaskSlot
  task: Content['tasks']['items'][number]
  done: boolean
}

/** The three tasks for today's shift in the order shown, and which are ticked. Undefined while the phone's store is being read. */
export function useTodayTasks(): TodayTask[] | undefined {
  const repo = useRepo()
  const content = useContent()
  const today = useToday()
  const settings = useSettings()
  const shift = useShift(today)
  const rows = useLiveQuery(() => repo.db.taskDone.where('localDate').equals(today).toArray(), [repo, today])
  return useMemo(() => {
    if (!settings || !shift || !rows) return undefined
    const program = findProgram(content.programs, settings.programId)
    const picked = pickTasks(program, content.tasks, shift, programDayIndex(settings.programStartedOn, today))
    const list = SLOTS.map((slot) => {
      const row = rows.find((r) => r.slot === slot)
      const done = row?.done === true
      // A task that was ticked stays on the list, even if the shift is changed later in the day.
      const task = (done && row ? findTask(content.tasks, row.taskId) : undefined) ?? picked[slot - 1]!
      return { slot, task, done }
    })
    // Tasks for the same part of the shift keep the order the program gave them.
    return list.sort((a, b) => WHEN_ORDER[a.task.when] - WHEN_ORDER[b.task.when])
  }, [content, settings, shift, rows, today])
}
