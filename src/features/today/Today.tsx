/**
 * The Today screen: three small tasks from the driver's program, a one-tap check-in
 * for each health area, and food and sleep tips that fit today's shift.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronRight, Flame, Frown, Lightbulb, ListChecks, Meh, Smile, Star, Timer, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import type { AreaId } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useProfileName, useProgress, useSettings, useShift, useToday } from '../../app/hooks.ts'
import { MoreButton } from '../../app/Layout.tsx'
import { SHIFT_TYPES, type CheckinValue, type ShiftType, type TaskSlot } from '../../data/types.ts'
import { medicalCountdown } from '../../domain/medical.ts'
import { findProgram, findTask, pickTasks, programDayIndex, tipOfTheDay } from '../../domain/shift.ts'
import { formatDate } from '../../lib/format.ts'
import { AreaIcon } from '../../ui/AreaIcon.tsx'
import { Button } from '../../ui/Button.tsx'
import { Card, RowLink, SectionTitle } from '../../ui/Card.tsx'
import { Lamp } from '../../ui/Lamp.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { Disclaimer, LifelineLine, SafetyCardView } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { ShiftIcon } from '../../ui/ShiftIcon.tsx'

const FACES: Record<CheckinValue, LucideIcon> = { 1: Frown, 2: Meh, 3: Smile }
const SLOTS: TaskSlot[] = [1, 2, 3]
const VALUES: CheckinValue[] = [1, 2, 3]

export function Today() {
  const { t, i18n } = useTranslation()
  const repo = useRepo()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const settings = useSettings()
  const shift = useShift(today)
  const name = useProfileName()
  const progress = useProgress(today)
  const { showAwards } = useToast()
  const [shiftOpen, setShiftOpen] = useState(false)

  const taskRows = useLiveQuery(() => repo.db.taskDone.where('localDate').equals(today).toArray(), [repo, today])
  const checkinRows = useLiveQuery(() => repo.db.checkins.where('localDate').equals(today).toArray(), [repo, today])
  const habits = useLiveQuery(() => repo.db.habits.toArray(), [repo])
  const habitLogs = useLiveQuery(() => repo.db.habitLogs.where('localDate').equals(today).toArray(), [repo, today])
  const routinesToday = useLiveQuery(() => repo.db.routineDone.where('localDate').equals(today).toArray(), [repo, today])

  if (!settings || !shift || !taskRows || !checkinRows) {
    return (
      <Screen title={t('today.title')} subtitle={formatDate(today, i18n.language)} action={<MoreButton />}>
        <p role="status" className="text-muted">
          {t('common.loading')}
        </p>
      </Screen>
    )
  }

  const program = findProgram(content.programs, settings.programId)
  const picked = pickTasks(program, content.tasks, shift, programDayIndex(settings.programStartedOn, today))
  const tasks = SLOTS.map((slot) => {
    const row = taskRows.find((r) => r.slot === slot)
    const done = row?.done === true
    // A task that was ticked stays on the list, even if the shift is changed later in the day.
    const task = (done && row ? findTask(content.tasks, row.taskId) : undefined) ?? picked[slot - 1]!
    return { slot, task, done }
  })
  const tasksDone = tasks.filter((x) => x.done).length

  const shiftBlock = content.shiftTips.shifts.find((s) => s.shift === shift) ?? content.shiftTips.shifts[0]
  const { tip } = tipOfTheDay(content.shiftTips, shift, today)
  const activeHabits = (habits ?? []).filter((h) => h.active)
  const habitsDone = activeHabits.filter((h) => habitLogs?.some((l) => l.habitKey === h.habitKey && l.done)).length
  const routineId = program.routines[0]
  const routine = content.routines.items.find((r) => r.id === routineId)
  const routineDone = (routinesToday ?? []).some((r) => !r.deleted)
  const medical = medicalCountdown(content.medical, settings.medicalDueOn, today)
  const shiftName = (s: ShiftType) => content.shiftTips.shifts.find((x) => x.shift === s)?.name ?? s

  return (
    <Screen title={t('today.title')} subtitle={formatDate(today, i18n.language)} action={<MoreButton />}>
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-xl font-bold">{name ? t('today.greeting', { name }) : t('today.greetingNoName')}</p>
        {progress ? (
          <button
            type="button"
            aria-label={t('today.progressChip', { days: progress.streak.length, points: progress.points })}
            onClick={() => navigate('/progress')}
            className="flex min-h-12 shrink-0 items-center gap-3 rounded-full border border-line bg-surface px-4 font-bold active:bg-raised"
          >
            <span className="flex items-center gap-1">
              <Flame aria-hidden className="size-5 text-brand" />
              {progress.streak.length}
            </span>
            <span className="flex items-center gap-1">
              <Star aria-hidden className="size-5 text-brand" />
              {progress.points}
            </span>
          </button>
        ) : null}
      </div>

      <Card className="mt-4 flex items-center gap-3">
        <ShiftIcon shift={shift} className="size-8 text-brand" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">{t('today.shiftLabel')}</p>
          <p className="text-lg font-bold">{shiftName(shift)}</p>
        </div>
        <Button variant="secondary" size="md" onClick={() => setShiftOpen(true)}>
          {t('today.changeShift')}
        </Button>
      </Card>

      <SectionTitle action={<span className="text-sm text-muted">{t('today.tasksCount', { done: tasksDone, total: 3 })}</span>}>{t('today.tasksTitle')}</SectionTitle>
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
      {tasksDone === 3 ? <p className="mt-3 font-bold text-brand">{t('today.allTasksDone')}</p> : null}

      <SectionTitle>{t('today.checkinTitle')}</SectionTitle>
      <p className="-mt-1 mb-3 text-muted">{t('today.checkinHint')}</p>
      <div className="flex flex-col gap-3">
        {content.checkins.items.map((item) => {
          const area = item.area as AreaId
          const value = checkinRows.find((r) => r.area === area)?.value
          return (
            <Card key={area}>
              <p className="flex items-center gap-2 font-bold">
                <AreaIcon area={area} />
                <span>{item.question}</span>
              </p>
              <div role="group" aria-label={item.question} className="mt-3 grid grid-cols-3 gap-2">
                {VALUES.map((v) => {
                  const Face = FACES[v]
                  const selected = value === v
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => void repo.checkIn(area, v).then(showAwards)}
                      className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1 py-2 font-bold ${selected ? 'border-brand bg-brand text-on-brand' : 'border-line bg-raised'}`}
                    >
                      <Face aria-hidden className="size-7" />
                      <span>{item.options[v]}</span>
                    </button>
                  )
                })}
              </div>
              {value === 1 ? (
                <div className="mt-3 flex flex-col gap-3">
                  <p>{item.afterRough}</p>
                  {item.showCard ? <SafetyCardView id={item.showCard} /> : null}
                </div>
              ) : null}
              {area === 'mind' ? <LifelineLine /> : null}
            </Card>
          )
        })}
      </div>

      <SectionTitle>{t('today.mealsTitle', { shift: shiftName(shift) })}</SectionTitle>
      <Card>
        <ul className="flex flex-col gap-3">
          {shiftBlock.mealPlan.map((meal) => (
            <li key={meal.when}>
              <span className="block text-sm font-bold text-muted">{meal.when}</span>
              <span className="block">{meal.what}</span>
            </li>
          ))}
        </ul>
      </Card>

      <SectionTitle>{t('today.tipTitle')}</SectionTitle>
      <Card className="flex items-start gap-3">
        <Lightbulb aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
        <p className="text-lg">{tip.text}</p>
      </Card>

      <SectionTitle>{t('today.moreTitle')}</SectionTitle>
      <div className="flex flex-col gap-3">
        {routine ? (
          <RowLink
            icon={<Timer aria-hidden className="size-7 text-brand" />}
            title={routine.name}
            text={routineDone ? t('today.routineDone') : t('today.routineText', { count: routine.minutes })}
            right={<ChevronRight aria-hidden className="size-6 text-muted" />}
            onClick={() => navigate(`/routine/${routine.id}`)}
          />
        ) : null}
        <RowLink
          icon={<ListChecks aria-hidden className="size-7 text-brand" />}
          title={t('habits.title')}
          text={activeHabits.length > 0 ? t('today.habitsText', { done: habitsDone, total: activeHabits.length }) : t('today.habitsNone')}
          right={<ChevronRight aria-hidden className="size-6 text-muted" />}
          onClick={() => navigate('/habits')}
        />
        {medical.state === 'amber' || medical.state === 'red' || medical.state === 'overdue' ? (
          <RowLink
            icon={<Lamp light={medical.light} size="sm" />}
            title={medical.state === 'overdue' ? t('medical.overdueTitle') : medical.daysLeft === 0 ? t('medical.dueTodayTitle') : t('medical.dueIn', { count: medical.daysLeft ?? 0 })}
            text={medical.message}
            right={<ChevronRight aria-hidden className="size-6 text-muted" />}
            onClick={() => navigate('/medical')}
          />
        ) : null}
      </div>

      <Disclaimer />

      <Sheet title={t('today.shiftSheetTitle')} open={shiftOpen} onClose={() => setShiftOpen(false)}>
        <p className="mb-4 text-muted">{t('today.shiftSheetText')}</p>
        <div className="flex flex-col gap-3">
          {SHIFT_TYPES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={shift === s}
              onClick={() => {
                void repo.setShiftForDate(today, s)
                setShiftOpen(false)
              }}
              className={`flex min-h-16 w-full items-center gap-4 rounded-2xl border-2 px-4 text-left text-lg font-bold ${shift === s ? 'border-brand bg-brand/10' : 'border-line bg-surface'}`}
            >
              <ShiftIcon shift={s} className="size-7" />
              {shiftName(s)}
            </button>
          ))}
        </div>
        <Button variant="ghost" full className="mt-3" onClick={() => { setShiftOpen(false); navigate('/roster') }}>
          {t('today.editRoster')}
        </Button>
      </Sheet>
    </Screen>
  )
}
