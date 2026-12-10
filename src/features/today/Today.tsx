/**
 * The Today screen. Kept short on purpose: the pit stop on top, then today's three small tasks,
 * the one-tap check-in (one question at a time), and a tip that fits today's shift.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronDown, ChevronRight, ChevronUp, Flame, Lightbulb, ListChecks, Play, Star, Timer, Utensils } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useProfileName, useProgress, useSettings, useShift, useToday } from '../../app/hooks.ts'
import { MoreButton } from '../../app/Layout.tsx'
import { SHIFT_TYPES, type ShiftType } from '../../data/types.ts'
import { medicalCountdown } from '../../domain/medical.ts'
import { tipOfTheDay } from '../../domain/shift.ts'
import { formatDate, formatNumber } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { Card, RowLink, SectionTitle } from '../../ui/Card.tsx'
import { Lamp } from '../../ui/Lamp.tsx'
import { Disclaimer } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { ShiftIcon } from '../../ui/ShiftIcon.tsx'
import { LapCard } from '../lap/LapCard.tsx'
import { NextUp } from './NextUp.tsx'
import { QuickCheckin } from './QuickCheckin.tsx'
import { TaskList, useTodayTasks } from './TodayTasks.tsx'

/** One of the three small "how is today going" tiles on the pit stop card. */
function Marker({ done, label, value }: { done: boolean; label: string; value: string }) {
  return (
    <li className={`flex min-w-0 flex-col items-center rounded-xl border px-1 py-2 text-center ${done ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface'}`}>
      <span className="text-sm">{label}</span>
      <span className="flex items-center gap-1 font-bold">
        {done ? <Check aria-hidden className="size-4 shrink-0" strokeWidth={3.5} /> : null}
        {value}
      </span>
    </li>
  )
}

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
  const tasks = useTodayTasks()
  const [shiftOpen, setShiftOpen] = useState(false)
  const [mealsOpen, setMealsOpen] = useState(false)

  const checkinRows = useLiveQuery(() => repo.db.checkins.where('localDate').equals(today).toArray(), [repo, today])
  const habits = useLiveQuery(() => repo.db.habits.toArray(), [repo])
  const habitLogs = useLiveQuery(() => repo.db.habitLogs.where('localDate').equals(today).toArray(), [repo, today])
  const routinesToday = useLiveQuery(() => repo.db.routineDone.where('localDate').equals(today).toArray(), [repo, today])

  if (!settings || !shift || !tasks || !checkinRows) {
    return (
      <Screen title={t('today.title')} subtitle={formatDate(today, i18n.language)} action={<MoreButton />}>
        <p role="status" className="text-muted">
          {t('common.loading')}
        </p>
      </Screen>
    )
  }

  const tasksDone = tasks.filter((x) => x.done).length
  const checkinTotal = content.checkins.items.length
  const checkinsDone = content.checkins.items.filter((i) => checkinRows.some((r) => r.area === i.area)).length
  const routineDone = (routinesToday ?? []).some((r) => !r.deleted)
  const allDone = tasksDone === tasks.length && checkinsDone === checkinTotal && routineDone

  const shiftBlock = content.shiftTips.shifts.find((s) => s.shift === shift) ?? content.shiftTips.shifts[0]
  const { tip } = tipOfTheDay(content.shiftTips, shift, today)
  const activeHabits = (habits ?? []).filter((h) => h.active)
  const habitsDone = activeHabits.filter((h) => habitLogs?.some((l) => l.habitKey === h.habitKey && l.done)).length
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
              {formatNumber(progress.points, i18n.language, 0)}
            </span>
          </button>
        ) : null}
      </div>

      <button type="button" onClick={() => setShiftOpen(true)} className="mt-3 flex min-h-12 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2 text-left active:bg-raised">
        <ShiftIcon shift={shift} className="size-6 shrink-0 text-brand" />
        <span className="min-w-0 flex-1">
          <span className="text-sm text-muted">{t('today.shiftLabel')}</span> <span className="font-bold">{shiftName(shift)}</span>
        </span>
        <span className="shrink-0 font-bold text-brand">{t('today.changeShift')}</span>
      </button>

      <div className="mt-3 empty:hidden">
        <NextUp top />
      </div>

      {appSettings.features.pitStop ? (
        <section aria-label={t('today.pitStop.title')} className="mt-4 rounded-2xl border-2 border-brand bg-brand/10 p-4">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-2xl font-bold">{t('today.pitStop.title')}</h2>
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-sm font-bold">
              <Timer aria-hidden className="size-4 text-brand" />
              {t('today.pitStop.minutes', { count: content.pitStop.minutes })}
            </span>
          </div>
          <p className="mt-1 text-lg">{allDone ? t('today.pitStop.allDone') : t('today.pitStop.text')}</p>
          <ul className="mt-3 grid grid-cols-3 gap-2">
            <Marker done={checkinsDone === checkinTotal} label={t('today.pitStop.checkin')} value={t('today.pitStop.count', { done: checkinsDone, total: checkinTotal })} />
            <Marker done={routineDone} label={t('today.pitStop.stretch')} value={routineDone ? t('today.pitStop.done') : t('today.pitStop.toDo')} />
            <Marker done={tasksDone === tasks.length} label={t('today.pitStop.tasks')} value={t('today.pitStop.count', { done: tasksDone, total: tasks.length })} />
          </ul>
          <Button className="mt-4" size="xl" full variant={allDone ? 'secondary' : 'primary'} icon={<Play aria-hidden className="size-7" />} onClick={() => void navigate('/pitstop')}>
            {allDone ? t('today.pitStop.again') : t('today.pitStop.start')}
          </Button>
        </section>
      ) : null}

      <div className="mt-4 empty:hidden">
        <NextUp />
      </div>

      <SectionTitle action={<span className="text-sm text-muted">{t('today.tasksCount', { done: tasksDone, total: tasks.length })}</span>}>{t('today.tasksTitle')}</SectionTitle>
      <TaskList tasks={tasks} />
      {tasksDone === tasks.length ? <p className="mt-3 font-bold text-brand">{t('today.allTasksDone')}</p> : null}

      <SectionTitle>{t('today.checkinTitle')}</SectionTitle>
      <p className="-mt-1 mb-3 text-muted">{t('today.checkinHint')}</p>
      <Card>
        <QuickCheckin />
      </Card>

      {appSettings.features.lapOfAustralia ? (
        <div className="mt-6">
          <LapCard />
        </div>
      ) : null}

      <SectionTitle>{t('today.tipTitle')}</SectionTitle>
      <Card>
        <div className="flex items-start gap-3">
          <Lightbulb aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
          <p className="text-lg">{tip.text}</p>
        </div>
        <button type="button" aria-expanded={mealsOpen} onClick={() => setMealsOpen((open) => !open)} className="mt-3 flex min-h-12 w-full items-center gap-3 border-t border-line pt-3 text-left font-bold">
          <Utensils aria-hidden className="size-5 shrink-0 text-muted" />
          <span className="min-w-0 flex-1">{t('today.mealsTitle', { shift: shiftName(shift) })}</span>
          {mealsOpen ? <ChevronUp aria-hidden className="size-6 shrink-0 text-muted" /> : <ChevronDown aria-hidden className="size-6 shrink-0 text-muted" />}
        </button>
        {mealsOpen ? (
          <ul className="mt-2 flex flex-col gap-3">
            {shiftBlock.mealPlan.map((meal) => (
              <li key={meal.when}>
                <span className="block text-sm font-bold text-muted">{meal.when}</span>
                <span className="block">{meal.what}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>

      <div className="mt-6 flex flex-col gap-3">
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
        <Button
          variant="ghost"
          full
          className="mt-3"
          onClick={() => {
            setShiftOpen(false)
            navigate('/roster')
          }}
        >
          {t('today.editRoster')}
        </Button>
      </Sheet>
    </Screen>
  )
}
