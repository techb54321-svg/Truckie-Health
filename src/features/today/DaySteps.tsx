/**
 * "Today's steps": the one numbered list on the Today screen.
 *
 *   1. Check in    one tap for each health area
 *   2. Stretch     one short routine (left out when the guided stretch is switched off)
 *   3 to 5.        today's three small things, each ticked with one tap
 *
 * The first two are walked through one after the other: the next one is opened up and holds
 * the list's only main button. The three small things sit under them as ticks, because they
 * belong to different parts of the shift and can be done in any order.
 */
import { ChevronRight, CircleCheckBig, Play, Timer } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useRepo } from '../../app/AppState.tsx'
import { useContent } from '../../app/hooks.ts'
import type { DayStep, GuidedStep } from '../../domain/today-plan.ts'
import { AreaIcon } from '../../ui/AreaIcon.tsx'
import { Button } from '../../ui/Button.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { StepBadge } from '../../ui/StepBadge.tsx'
import { openAt } from '../pitstop/open-at.ts'
import { QuickCheckin } from './QuickCheckin.tsx'
import type { Day } from './use-day.ts'

/** About how long the check-in takes, in minutes. Shown on its step. (The stretch's time is in health-content/pit-stop.ts.) */
const CHECKIN_MINUTES = 1

export function DaySteps({ day }: { day: Day }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const repo = useRepo()
  const content = useContent()
  const { showAwards } = useToast()
  const { plan, tasks } = day

  const words: Record<GuidedStep, { title: string; text: string; time: string }> = {
    checkin: { title: t('today.steps.checkin.title'), text: t('today.steps.checkin.text', { count: content.checkins.items.length }), time: t('today.steps.minutes', { count: CHECKIN_MINUTES }) },
    stretch: { title: t('today.steps.stretch.title'), text: t('today.steps.stretch.text'), time: t('today.steps.minutes', { count: content.pitStop.minutes }) },
  }
  const guided = plan.steps.filter((s): s is DayStep & { id: GuidedStep } => s.id === 'checkin' || s.id === 'stretch')
  // With the guided stretch switched off there is nothing to walk through: the check-in is answered right here.
  const walked = guided.some((s) => s.id === 'stretch')
  const firstTask = plan.steps.find((s) => s.id.startsWith('task-'))

  const row = (step: DayStep & { id: GuidedStep }): ReactNode => {
    const w = words[step.id]
    const label = t('today.steps.stepName', { number: step.number, name: w.title })
    if (!walked) {
      return (
        <section aria-label={label} className="rounded-2xl border border-line bg-surface p-4">
          <div className="mb-3 flex items-center gap-3">
            <StepBadge number={step.number} done={step.done} next={!step.done} />
            <h3 className="text-xl font-bold">{w.title}</h3>
          </div>
          <p className="mb-3 text-muted">{t('today.checkinHint')}</p>
          <QuickCheckin />
        </section>
      )
    }
    const open = () => void navigate('/pitstop', openAt(step.id))
    if (plan.nextGuided === step.id) {
      return (
        <section aria-label={label} className="rounded-2xl border-2 border-brand bg-brand/10 p-4">
          <div className="flex items-start gap-3">
            <StepBadge number={step.number} done={false} next />
            <div className="min-w-0 flex-1">
              <h3 className="text-2xl font-bold leading-tight">{w.title}</h3>
              <p className="mt-1 text-lg">{w.text}</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-muted">
                <Timer aria-hidden className="size-4 shrink-0 text-brand" />
                {w.time}
              </p>
            </div>
          </div>
          <Button className="mt-4" size="xl" full icon={<Play aria-hidden className="size-7" />} onClick={open}>
            {step.id === 'checkin' && plan.checkinStarted ? t('today.steps.carryOn') : t('common.start')}
          </Button>
        </section>
      )
    }
    return (
      <button type="button" aria-label={step.done ? t('today.steps.stepDone', { number: step.number, name: w.title }) : label} onClick={open} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2 text-left active:bg-raised">
        <StepBadge number={step.number} done={step.done} />
        <span className="min-w-0 flex-1">
          <span className="font-bold">{w.title}</span>
          {step.done ? null : <span className="text-muted"> · {w.time}</span>}
        </span>
        {step.done ? <span className="shrink-0 text-sm font-bold text-muted">{t('common.done')}</span> : <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />}
      </button>
    )
  }

  return (
    <div>
      {plan.allDone ? (
        <p role="status" className="mb-3 flex items-center gap-3 rounded-2xl border-2 border-brand bg-brand/10 p-4 text-lg font-bold">
          <CircleCheckBig aria-hidden className="size-8 shrink-0 text-brand" />
          {t('today.steps.allDone')}
        </p>
      ) : null}
      <ol className="flex flex-col gap-2">
        {guided.map((step) => (
          <li key={step.id}>{row(step)}</li>
        ))}
      </ol>
      <p className="mb-2 mt-4 text-sm font-bold text-muted">{t('today.steps.tickHint')}</p>
      <ol start={firstTask?.number ?? 1} className="flex flex-col gap-2">
        {tasks.map(({ slot, task, done }, i) => {
          // The plan numbers the tasks in the order they are listed here.
          const number = (firstTask?.number ?? 1) + i
          return (
            <li key={slot}>
              <button
                type="button"
                aria-pressed={done}
                onClick={() => void repo.setTaskDone(slot, task.id, !done).then(showAwards)}
                className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left ${done ? 'border-brand bg-brand/10' : 'border-line bg-surface'}`}
              >
                <StepBadge number={number} done={done} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-lg font-bold leading-snug ${done ? 'line-through decoration-2' : ''}`}>{task.text}</span>
                  <span className="mt-1 flex items-center gap-2 text-sm text-muted">
                    <AreaIcon area={task.area} className="size-4" />
                    {content.areas.items.find((a) => a.id === task.area)?.name} · {t(`today.when.${task.when}`)}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
