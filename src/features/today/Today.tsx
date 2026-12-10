/**
 * The Today screen. It answers two questions and no more:
 *   "Where do I stand?"   one light for Sleep and one for Waist and heart, and the next
 *                         starting check until all five are done
 *   "What do I do today?" the pit stop (one big button) and today's three small tasks
 * At most ONE reminder card shows as well (a GP visit, a welcome back, a check that is due).
 * Everything else is one tap away, so this screen stays short.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronRight, Lightbulb, Play, Timer, Trophy } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useProfileName, useProgress, useSettings, useShift, useToday } from '../../app/hooks.ts'
import { MoreButton } from '../../app/Layout.tsx'
import { SHIFT_TYPES, type ShiftType } from '../../data/types.ts'
import { firstWeek, showedUpDates } from '../../domain/long-haul.ts'
import { medicalCountdown } from '../../domain/medical.ts'
import { findProgram, programDayIndex, tipOfTheDay } from '../../domain/shift.ts'
import { formatDate, formatNumber } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { Card, RowLink, SectionTitle } from '../../ui/Card.tsx'
import { ProgressBar } from '../../ui/Controls.tsx'
import { Lamp } from '../../ui/Lamp.tsx'
import { Disclaimer } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { ShiftIcon } from '../../ui/ShiftIcon.tsx'
import { NextUp } from './NextUp.tsx'
import { QuickCheckin } from './QuickCheckin.tsx'
import { StandTiles } from './StandTiles.tsx'
import { StartingChecks } from './StartingChecks.tsx'
import { TiredNow } from './TiredNow.tsx'
import { TaskList, useTodayTasks } from './TodayTasks.tsx'

/** One of the small "how is today going" tiles on the pit stop card. */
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
  const f = appSettings.features

  const checkinRows = useLiveQuery(() => repo.db.checkins.where('localDate').equals(today).toArray(), [repo, today])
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

  const program = findProgram(content.programs, settings.programId)
  const programDay = programDayIndex(settings.programStartedOn, today) + 1
  const medical = medicalCountdown(content.medical, settings.medicalDueOn, today)
  const shiftName = (s: ShiftType) => content.shiftTips.shifts.find((x) => x.shift === s)?.name ?? s
  // The first-week goal sits on the pit stop card, because the pit stop is how a day gets counted.
  const week = f.longHaul && f.startingCheck && progress ? firstWeek(content.longHaul, showedUpDates(progress.ledger), today) : null
  const weekCount = week ? t('today.nextUp.firstWeekCount', { done: week.daysDone, goal: week.goal }) : ''

  return (
    <Screen title={t('today.title')} subtitle={formatDate(today, i18n.language)} action={<MoreButton />}>
      <p className="truncate text-xl font-bold">{name ? t('today.greeting', { name }) : t('today.greetingNoName')}</p>

      <button type="button" onClick={() => setShiftOpen(true)} className="mt-3 flex min-h-12 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2 text-left active:bg-raised">
        <ShiftIcon shift={shift} className="size-6 shrink-0 text-brand" />
        <span className="min-w-0 flex-1">
          <span className="text-sm text-muted">{t('today.shiftLabel')}</span> <span className="inline-block font-bold">{shiftName(shift)}</span>
        </span>
        <span className="shrink-0 font-bold text-brand">{t('today.changeShift')}</span>
      </button>

      <div className="mt-3 empty:hidden">
        <NextUp top />
      </div>

      {f.whereYouStand ? <StandTiles /> : null}
      {f.startingCheck ? <StartingChecks /> : null}

      {f.pitStop ? (
        <section aria-label={t('today.pitStop.title')} className="mt-4 rounded-2xl border-2 border-brand bg-brand/10 p-4">
          {/* With the biggest text the "about 5 minutes" tag drops under the title, so the title stays on one line. */}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <h2 className="text-2xl font-bold">{t('today.pitStop.title')}</h2>
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-sm font-bold">
              <Timer aria-hidden className="size-4 text-brand" />
              {t('today.pitStop.minutes', { count: content.pitStop.minutes })}
            </span>
          </div>
          <p className="mt-1 text-lg">{allDone ? t('today.pitStop.allDone') : t('today.pitStop.text')}</p>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            <Marker done={checkinsDone === checkinTotal} label={t('today.pitStop.checkin')} value={t('today.pitStop.count', { done: checkinsDone, total: checkinTotal })} />
            <Marker done={routineDone} label={t('today.pitStop.stretch')} value={routineDone ? t('today.pitStop.done') : t('today.pitStop.toDo')} />
          </ul>
          <Button className="mt-4" size="xl" full variant={allDone ? 'secondary' : 'primary'} icon={<Play aria-hidden className="size-7" />} onClick={() => void navigate('/pitstop')}>
            {allDone ? t('today.pitStop.again') : t('today.pitStop.start')}
          </Button>
          {week?.running ? (
            <div className="mt-4 border-t border-brand/40 pt-3">
              <p className="mb-2 text-sm font-bold">
                {content.longHaul.firstWeek.title} · {weekCount}
              </p>
              <ProgressBar value={Math.min(1, week.daysDone / week.goal)} label={t('today.nextUp.firstWeekProgress')} />
              <p className="mt-2 text-sm text-muted">{week.reached ? content.longHaul.firstWeek.reached : content.longHaul.firstWeek.text}</p>
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="mt-4 empty:hidden">
        <NextUp />
      </div>

      <SectionTitle action={<span className="text-sm text-muted">{t('today.tasksCount', { done: tasksDone, total: tasks.length })}</span>}>{t('today.tasksTitle')}</SectionTitle>
      <TaskList tasks={tasks} />
      {tasksDone === tasks.length ? <p className="mt-3 font-bold text-brand">{t('today.allTasksDone')}</p> : null}
      <button type="button" onClick={() => void navigate('/programs')} className="mt-2 flex min-h-12 w-full items-center gap-2 text-left text-sm text-muted">
        <span className="min-w-0 flex-1">
          {t('today.programLine', { program: program.name })}
          {programDay <= program.days ? ` · ${t('programs.dayOf', { day: programDay, total: program.days })}` : ''}
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </button>

      {f.pitStop ? null : (
        <>
          {/* With the pit stop switched off, the check-in and the tip live here instead. */}
          <SectionTitle>{t('today.checkinTitle')}</SectionTitle>
          <p className="-mt-1 mb-3 text-muted">{t('today.checkinHint')}</p>
          <Card>
            <QuickCheckin />
          </Card>
          <SectionTitle>{t('today.tipTitle')}</SectionTitle>
          <Card className="flex items-start gap-3">
            <Lightbulb aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
            <p className="text-lg">{tipOfTheDay(content.shiftTips, shift, today).tip.text}</p>
          </Card>
        </>
      )}

      <div className="mt-6 flex flex-col gap-3">
        {f.tiredNow ? <TiredNow /> : null}
        {medical.state === 'amber' || medical.state === 'red' || medical.state === 'overdue' ? (
          <RowLink
            icon={<Lamp light={medical.light} size="sm" />}
            title={medical.state === 'overdue' ? t('medical.overdueTitle') : medical.daysLeft === 0 ? t('medical.dueTodayTitle') : t('medical.dueIn', { count: medical.daysLeft ?? 0 })}
            text={medical.message}
            right={<ChevronRight aria-hidden className="size-6 text-muted" />}
            onClick={() => navigate('/medical')}
          />
        ) : null}
        {progress ? (
          <button
            type="button"
            aria-label={t('today.progressChip', { days: progress.streak.length, points: progress.points })}
            onClick={() => void navigate('/progress')}
            className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left active:bg-raised"
          >
            <Trophy aria-hidden className="size-7 shrink-0 text-brand" />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{t('today.progressTitle')}</span>
              <span className="block text-sm text-muted">
                {progress.streak.length > 0 ? `${t('today.streakDays', { count: progress.streak.length })} · ` : ''}
                {t('today.pointsLine', { count: progress.points, points: formatNumber(progress.points, i18n.language, 0) })}
              </span>
            </span>
            <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
          </button>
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
