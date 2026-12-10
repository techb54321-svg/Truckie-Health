/**
 * The pit stop: a guided five minutes for when the truck is parked.
 *
 * One tap says where the driver is at in their shift. Then: the daily check-in, one short
 * routine that fits, and today's three tasks. Everything is saved as it is done, so leaving
 * part-way loses nothing. It uses the points rules the app already has and adds none.
 *
 * Which routine is offered when is health content: see health-content/pit-stop.ts.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { Bed, Check, ChevronRight, Coffee, Lightbulb, MapPinned, Moon, Play, RefreshCw, Sunrise, Timer, Utensils, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings, type AreaId } from '../../../app.settings.ts'
import { Loading } from '../../app/App.tsx'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useProgress, useShift, useToday } from '../../app/hooks.ts'
import { lapNow } from '../../domain/lap.ts'
import { mealFor, routinesForPitStop, tipForPitStop, type MomentId } from '../../domain/pit-stop.ts'
import { loadLap, useMapFile } from '../../lib/map-data.ts'
import { Button } from '../../ui/Button.tsx'
import { Card } from '../../ui/Card.tsx'
import { ProgressBar } from '../../ui/Controls.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { Disclaimer, SafetyCardView } from '../../ui/SafetyCard.tsx'
import { LapStrip } from '../lap/LapStrip.tsx'
import { useLapWords } from '../lap/use-lap.ts'
import { RoutineSafety, RoutineSteps } from '../programs/RoutineSteps.tsx'
import { StepPicture } from '../programs/StepPicture.tsx'
import { QuickCheckin } from '../today/QuickCheckin.tsx'
import { TaskList, useTodayTasks } from '../today/TodayTasks.tsx'

type Step = 'moment' | 'checkin' | 'move' | 'playing' | 'tasks' | 'done'
const NUMBERED: Partial<Record<Step, number>> = { checkin: 1, move: 2, tasks: 3 }
const MOMENT_ICONS: Record<MomentId, LucideIcon> = { start: Sunrise, break: Coffee, end: Bed }

export function PitStop() {
  const { t } = useTranslation()
  const repo = useRepo()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const shift = useShift(today)
  const progress = useProgress(today)
  const tasks = useTodayTasks()
  const lapFile = useMapFile(loadLap)
  const say = useLapWords()
  const { showAwards } = useToast()
  const checkins = useLiveQuery(() => repo.db.checkins.where('localDate').equals(today).toArray(), [repo, today])
  const routinesToday = useLiveQuery(() => repo.db.routineDone.where('localDate').equals(today).toArray(), [repo, today])

  // Where the pit stop is up to. Until the driver has moved on, it opens at the first step.
  const [chosen, setChosen] = useState<Step | null>(null)
  const [moment, setMoment] = useState<MomentId | null>(null)
  const [swaps, setSwaps] = useState(0)
  // What was already done when this pit stop began: the points, to show what it earned, and the
  // routines, so the turn-taking does not shift half-way through.
  const [startedWith, setStartedWith] = useState<{ points: number; routines: number } | null>(null)
  const title = useRef<HTMLHeadingElement>(null)

  const ready = shift !== undefined && progress !== undefined && tasks !== undefined && checkins !== undefined && routinesToday !== undefined
  const pointsNow = progress?.points
  const routinesNow = routinesToday?.filter((r) => !r.deleted).length
  useEffect(() => {
    if (pointsNow !== undefined && routinesNow !== undefined) setStartedWith((had) => had ?? { points: pointsNow, routines: routinesNow })
  }, [pointsNow, routinesNow])

  const step: Step = chosen ?? (shift === 'off' ? 'checkin' : 'moment')
  // Each new step is announced by moving to its title.
  useEffect(() => {
    title.current?.focus()
  }, [step, ready])

  if (!ready || !startedWith) return <Loading />

  const recipe = content.pitStop
  const rough = checkins.filter((c) => c.value === 1).map((c): AreaId => c.area)
  const offer = routinesForPitStop(recipe, content.routines, { moment, date: today, doneToday: startedWith.routines, rough })
  const routine = offer.routines[swaps % Math.max(1, offer.routines.length)]
  const allCheckedIn = content.checkins.items.every((i) => checkins.some((c) => c.area === i.area))
  const allTasksDone = tasks.every((task) => task.done)

  const leave = () => void navigate('/')
  const afterMove = () => setChosen(allTasksDone ? 'done' : 'tasks')

  const frame = (heading: string, body: ReactNode, footer?: ReactNode) => {
    const number = NUMBERED[step]
    return (
      <div className="mx-auto flex h-full w-full max-w-xl flex-col">
        <header className="flex items-center gap-3 px-4 pb-2 pt-3">
          <button type="button" aria-label={t('pitstop.leave')} onClick={leave} className="-ml-1 flex size-12 shrink-0 items-center justify-center rounded-full bg-raised">
            <X aria-hidden className="size-6" />
          </button>
          {number ? (
            <div className="min-w-0 flex-1">
              <p className="mb-1 text-sm font-bold text-muted">{t('pitstop.step', { step: number, total: 3 })}</p>
              <ProgressBar value={number / 3} label={t('pitstop.step', { step: number, total: 3 })} />
            </div>
          ) : null}
        </header>
        <main className="flex-1 overflow-y-auto px-4 pb-6 pt-2">
          <h1 ref={title} tabIndex={-1} className="text-3xl font-bold leading-tight outline-none">
            {heading}
          </h1>
          {body}
        </main>
        {footer ? <div className="flex flex-col gap-3 border-t border-line bg-bg px-4 py-3">{footer}</div> : null}
      </div>
    )
  }

  if (step === 'moment') {
    return frame(
      t('pitstop.title'),
      <>
        <p className="mt-2 flex items-start gap-2 text-lg text-muted">
          <Timer aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
          <span>
            {t('pitstop.about', { count: recipe.minutes })} {t('pitstop.intro')}
          </span>
        </p>
        <h2 className="mb-3 mt-8 text-xl font-bold">{recipe.question}</h2>
        <div className="flex flex-col gap-3">
          {recipe.moments.map((m) => {
            const Icon = MOMENT_ICONS[m.id]
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMoment(m.id)
                  setChosen(allCheckedIn ? 'move' : 'checkin')
                }}
                className="flex min-h-[4.5rem] w-full items-center gap-4 rounded-2xl border-2 border-line bg-surface px-4 text-left text-xl font-bold active:bg-raised"
              >
                <Icon aria-hidden className="size-8 shrink-0 text-brand" />
                <span className="min-w-0 flex-1">{m.name}</span>
                <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
              </button>
            )
          })}
        </div>
      </>,
    )
  }

  if (step === 'checkin') {
    return frame(
      t('pitstop.checkin.title'),
      <>
        <p className="mb-4 mt-1 text-muted">{t('today.checkinHint')}</p>
        <Card>
          <QuickCheckin />
        </Card>
      </>,
      <Button size="xl" full variant={allCheckedIn ? 'primary' : 'secondary'} onClick={() => setChosen('move')}>
        {allCheckedIn ? t('common.continue') : t('pitstop.checkin.skip')}
      </Button>,
    )
  }

  if (step === 'playing' && routine) {
    return (
      <RoutineSteps
        key={routine.id}
        routine={routine}
        onStop={() => setChosen('move')}
        onFinished={() => {
          void repo.completeRoutine(routine.id).then(showAwards)
          afterMove()
        }}
      />
    )
  }

  if (step === 'move' || step === 'playing') {
    return frame(
      offer.gently ? t('pitstop.move.titleGently') : t('pitstop.move.title'),
      <>
        {offer.gently ? (
          <div className="mt-3 flex flex-col gap-3">
            <p className="text-lg">{offer.gently.text}</p>
            {offer.gently.showCard ? <SafetyCardView id={offer.gently.showCard} /> : null}
          </div>
        ) : null}
        {routine ? (
          <>
            <Card className="mt-4">
              {routine.steps[0] ? (
                <StepPicture picture={routine.steps[0].picture} decorative className="mb-3 block aspect-video w-full overflow-hidden rounded-xl bg-raised [--figure-bg:var(--c-raised)]" />
              ) : null}
              <p className="text-2xl font-bold">{routine.name}</p>
              <p className="mt-1 text-muted">
                {t(`programs.where.${routine.where}`)} · {t('programs.minutes', { count: routine.minutes })} · {t('pitstop.move.steps', { count: routine.steps.length })}
              </p>
              {offer.routines.length > 1 ? (
                <Button className="mt-4" variant="secondary" size="md" icon={<RefreshCw aria-hidden className="size-5" />} onClick={() => setSwaps((n) => n + 1)}>
                  {t('pitstop.move.swap')}
                </Button>
              ) : null}
            </Card>
            <div className="mt-4">
              <RoutineSafety />
            </div>
            <p className="mt-4 text-sm text-muted">{t('programs.placeholderNote')}</p>
          </>
        ) : null}
      </>,
      <>
        {routine ? (
          <Button size="xl" full icon={<Play aria-hidden className="size-7" />} onClick={() => setChosen('playing')}>
            {t('pitstop.move.start')}
          </Button>
        ) : null}
        <Button size="lg" full variant="ghost" onClick={afterMove}>
          {t('pitstop.move.skip')}
        </Button>
      </>,
    )
  }

  if (step === 'tasks') {
    return frame(
      t('pitstop.tasks.title'),
      <>
        <p className="mb-4 mt-1 text-muted">{t('pitstop.tasks.text')}</p>
        <TaskList tasks={tasks} />
      </>,
      <Button size="xl" full onClick={() => setChosen('done')}>
        {t('pitstop.tasks.finish')}
      </Button>,
    )
  }

  // Done: what this pit stop earned, and how far it moved the truck.
  const earned = Math.max(0, progress.points - startedWith.points)
  const lap = appSettings.features.lapOfAustralia && lapFile.data ? lapFile.data : null
  const now = lap ? lapNow(lap, progress.points, appSettings.lap.kmPerPoint) : null
  const was = lap ? lapNow(lap, startedWith.points, appSettings.lap.kmPerPoint) : null
  const sameStretch = now !== null && was !== null && now.laps === was.laps && now.last.km === was.last.km
  const meal = mealFor(content.shiftTips, shift, moment)
  const { tip, beforeSleep } = tipForPitStop(content.shiftTips, shift, moment, today)
  const TipIcon = beforeSleep ? Moon : Lightbulb

  return (
    <main className="mx-auto flex h-full w-full max-w-xl flex-col items-center gap-5 overflow-y-auto p-6 text-center">
      <span className="pop mt-4 flex size-24 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand">
        <Check aria-hidden className="size-14" strokeWidth={3} />
      </span>
      <div>
        <h1 ref={title} tabIndex={-1} className="text-4xl font-bold outline-none">
          {t('pitstop.done.title')}
        </h1>
        <p className="mt-2 text-xl font-bold">{earned > 0 ? t('points.toast', { points: earned }) : t('pitstop.done.noPoints')}</p>
      </div>

      {now ? (
        <Card className="w-full text-left">
          <p className="text-sm font-bold text-muted">{t('lap.title')}</p>
          {earned > 0 ? <p className="font-bold">{t('pitstop.done.moved', { km: say.n(earned * appSettings.lap.kmPerPoint) })}</p> : null}
          {earned > 0 && !sameStretch ? <p className="font-bold text-brand">{t('pitstop.done.reached', { town: now.last.name })}</p> : null}
          <div className="mt-3">
            <LapStrip now={now} fromKm={sameStretch && was ? was.km : now.last.km} />
          </div>
          <p className="mt-3">{say.where(now)}</p>
          <p className="text-sm text-muted">{say.next(now)}</p>
          <p className="mt-2 text-sm text-muted">{t('lap.howPoints', { km: say.n(appSettings.lap.kmPerPoint) })}</p>
        </Card>
      ) : null}

      <Card className="flex w-full items-start gap-3 text-left">
        <TipIcon aria-hidden className="mt-0.5 size-7 shrink-0 text-brand" />
        <div className="min-w-0 flex-1">
          <p className="font-bold">{beforeSleep ? t('pitstop.done.sleepTipTitle') : t('today.tipTitle')}</p>
          <p>{tip.text}</p>
        </div>
      </Card>

      {meal ? (
        <Card className="flex w-full items-start gap-3 text-left">
          <Utensils aria-hidden className="mt-0.5 size-7 shrink-0 text-brand" />
          <div className="min-w-0 flex-1">
            <p className="font-bold">{t('pitstop.done.mealTitle')}</p>
            <p>{meal.what}</p>
            <Button className="mt-3" variant="secondary" size="md" onClick={() => void navigate('/food')}>
              {t('pitstop.done.food')}
            </Button>
          </div>
        </Card>
      ) : null}

      <div className="mt-auto flex w-full flex-col gap-3">
        <Button size="xl" full onClick={leave}>
          {t('pitstop.done.backToToday')}
        </Button>
        {appSettings.features.stopsMap ? (
          <Button size="lg" full variant="secondary" icon={<MapPinned aria-hidden className="size-6" />} onClick={() => void navigate('/stops')}>
            {t('pitstop.done.nextStop')}
          </Button>
        ) : null}
      </div>
      <Disclaimer />
    </main>
  )
}
