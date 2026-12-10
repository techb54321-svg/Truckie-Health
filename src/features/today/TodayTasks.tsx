/** Today's three small tasks, each ticked with one tap. The Today screen and the pit stop both use it. */
import { useLiveQuery } from 'dexie-react-hooks'
import { Check } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { Content } from '../../../health-content/index.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useSettings, useShift, useToday } from '../../app/hooks.ts'
import type { TaskSlot } from '../../data/types.ts'
import { findProgram, findTask, pickTasks, programDayIndex } from '../../domain/shift.ts'
import { AreaIcon } from '../../ui/AreaIcon.tsx'
import { useToast } from '../../ui/PointsToast.tsx'

const SLOTS: TaskSlot[] = [1, 2, 3]

export interface TodayTask {
  slot: TaskSlot
  task: Content['tasks']['items'][number]
  done: boolean
}

/** The three tasks for today's shift, and which are ticked. Undefined while the phone's store is being read. */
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
    return SLOTS.map((slot) => {
      const row = rows.find((r) => r.slot === slot)
      const done = row?.done === true
      // A task that was ticked stays on the list, even if the shift is changed later in the day.
      const task = (done && row ? findTask(content.tasks, row.taskId) : undefined) ?? picked[slot - 1]!
      return { slot, task, done }
    })
  }, [content, settings, shift, rows, today])
}

export function TaskList({ tasks }: { tasks: readonly TodayTask[] }) {
  const { t } = useTranslation()
  const repo = useRepo()
  const content = useContent()
  const { showAwards } = useToast()
  return (
    <ul className="flex flex-col gap-3">
      {tasks.map(({ slot, task, done }) => (
        <li key={slot}>
          <button
            type="button"
            aria-pressed={done}
            onClick={() => void repo.setTaskDone(slot, task.id, !done).then(showAwards)}
            className={`flex min-h-20 w-full items-center gap-4 rounded-2xl border-2 p-4 text-left ${done ? 'border-brand bg-brand/10' : 'border-line bg-surface'}`}
          >
            <span aria-hidden className={`flex size-11 shrink-0 items-center justify-center rounded-full border-2 ${done ? 'border-brand bg-brand text-on-brand' : 'border-line'}`}>
              {done ? <Check className="size-7" strokeWidth={3} /> : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block text-lg font-bold ${done ? 'line-through decoration-2' : ''}`}>{task.text}</span>
              <span className="mt-1 flex items-center gap-2 text-sm text-muted">
                <AreaIcon area={task.area} className="size-4" />
                {content.areas.items.find((a) => a.id === task.area)?.name} · {t(`today.when.${task.when}`)}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
