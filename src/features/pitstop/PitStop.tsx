/**
 * The guided part of the day: the check-in, then one short stretch. (The code and the
 * settings file call it the "pit stop".) It is for when the truck is parked.
 *
 * It follows the numbers on the Today screen: the check-in is step 1 and the stretch is
 * step 2, and the bar at the top counts the same steps as the list on Today. It opens at the
 * step the driver tapped. Everything is saved as it is done, so leaving part-way loses
 * nothing. It uses the points rules the app already has and adds none.
 *
 * Before the stretch, one tap says where the driver is at in their shift, so the routine
 * fits. Which routine is offered when is health content: see health-content/pit-stop.ts.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { Bed, Check, ChevronRight, Coffee, Flag, Lightbulb, MapPinned, Moon, Play, RefreshCw, Sunrise, Timer, Utensils, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { appSettings, type AreaId } from '../../../app.settings.ts'
import { Loading } from '../../app/App.tsx'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useProgress, useShift, useToday } from '../../app/hooks.ts'
import { lapNow } from '../../domain/lap.ts'
import { firstWeek, showedUpDates } from '../../domain/long-haul.ts'
import { mealFor, routinesForPitStop, tipForPitStop, type MomentId } from '../../domain/pit-stop.ts'
import { stepNumber, type GuidedStep } from '../../domain/today-plan.ts'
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
import { useDay } from '../today/use-day.ts'
import { askedFor } from './open-at.ts'

type Step = 'checkin' | 'moment' | 'move' | 'playing' | 'done'
/** Which of the day's steps each screen belongs to. */
const DAY_STEP: Partial<Record<Step, GuidedStep>> = { checkin: 'checkin', moment: 'stretch', move: 'stretch' }
const MOMENT_ICONS: Record<MomentId, LucideIcon> = { start: Sunrise, break: Coffee, end: Bed }

export function PitStop() {
  const { t } = useTranslation()
  const repo = useRepo()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const shift = useShift(today)
  const progress = useProgress(today)
  const day = useDay()
  // The step the driver tapped on the Today screen, if they came from there.
  const asked = askedFor(useLocation().state)
  const lapFile = useMapFile(loadLap)
  const say = useLapWords()
  const { showAwards } = useToast()
  const checkins = useLiveQuery(() => repo.db.checkins.where('localDate').equals(today).toArray(), [repo, today])
  const routinesToday = useLiveQuery(() => repo.db.routineDone.where('localDate').equals(today).toArray(), [repo, today])

  // Where the driver is up to. Until they have moved on, it opens at the step they asked for.
  const [chosen, setChosen] = useState<Step | null>(null)
  const [moment, setMoment] = useState<MomentId | null>(null)
  const [swaps, setSwaps] = useState(0)
  // What was already done when this began: the points, to show what it earned; the routines, so
  // the turn-taking does not shift half-way through; and the check-in, so finishing the last
  // question does not whisk the driver off the screen.
  const [startedWith, setStartedWith] = useState<{ points: number; routines: number; checkedIn: boolean } | null>(null)
  const title = useRef<HTMLHeadingElement>(null)

  const ready = shift !== undefined && progress !== undefined && day !== undefined && checkins !== undefined && routinesToday !== undefined
  const pointsNow = progress?.points
  const routinesNow = routinesToday?.filter((r) => !r.deleted).length
  const checkedInNow = checkins ? content.checkins.items.every((i) => checkins.some((c) => c.area === i.area)) : undefined
  useEffect(() => {
    if (pointsNow !== undefined && routinesNow !== undefined && checkedInNow !== undefined) setStartedWith((had) => had ?? { points: pointsNow, routines: routinesNow, checkedIn: checkedInNow })
  }, [pointsNow, routinesNow, checkedInNow])

  // On a day off there is no shift to be part-way through, so the question is not asked.
  const stretchFirst: Step = shift === 'off' ? 'move' : 'moment'
  const opensAt: Step = asked === 'stretch' || (asked === null && startedWith?.checkedIn) ? stretchFirst : 'checkin'
  const step: Step = chosen ?? opensAt
  // Each new step is announced by moving to its title.
  useEffect(() => {
    title.current?.focus()
  }, [step, ready])

  if (!ready || !startedWith) return <Loading />

  const recipe = content.pitStop
  const { plan } = day
  const rough = checkins.filter((c) => c.value === 1).map((c): AreaId => c.area)
  const offer = routinesForPitStop(recipe, content.routines, { moment, date: today, doneToday: startedWith.routines, rough })
  const routine = offer.routines[swaps % Math.max(1, offer.routines.length)]

  // Back to the day's steps: their own screen with the three lights switched on, otherwise the Today screen.
  const leave = () => void navigate(appSettings.features.threeRisks ? '/day' : '/')

  const frame = (heading: string, body: ReactNode, footer?: ReactNode) => {
    const dayStep = DAY_STEP[step]
    const number = dayStep ? stepNumber(plan, dayStep) : null
    const label = number ? t('pitstop.step', { step: number, total: plan.total }) : ''
    return (
      <div className="mx-auto flex h-full w-full max-w-xl flex-col">
        <header className="flex items-center gap-3 px-4 pb-2 pt-3">
          <button type="button" aria-label={t('pitstop.leave')} onClick={leave} className="-ml-1 flex size-12 shrink-0 items-center justify-center rounded-full bg-raised">
            <X aria-hidden className="size-6" />
          </button>
          {number ? (
            <div className="min-w-0 flex-1">
              <p className="mb-1 text-sm font-bold text-muted">{label}</p>
              <ProgressBar value={number / plan.total} label={label} />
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

  if (step === 'checkin') {
    // The one button comes up when every question is answered. It leads on to the stretch,
    // or back to Today if the stretch is already done.
    const stretchDone = plan.steps.some((s) => s.id === 'stretch' && s.done)
    return frame(
      t('pitstop.checkin.title'),
      <>
        <p className="mb-4 mt-1 text-lg text-muted">{t('today.checkinHint')}</p>
        <QuickCheckin />
      </>,
      checkedInNow ? (
        <Button size="xl" full onClick={stretchDone ? leave : () => setChosen(stretchFirst)}>
          {stretchDone ? t('pitstop.checkin.back') : t('pitstop.checkin.next')}
        </Button>
      ) : undefined,
    )
  }

  if (step === 'moment') {
    return frame(
      recipe.question,
      <>
        <p className="mt-2 flex items-start gap-2 text-lg text-muted">
          <Timer aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
          <span>
            {t('pitstop.moment.text')} {t('pitstop.about', { count: recipe.minutes })}
          </span>
        </p>
        <div className="mt-6 flex flex-col gap-3">
          {recipe.moments.map((m) => {
            const Icon = MOMENT_ICONS[m.id]
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMoment(m.id)
                  setChosen('move')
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

  if (step === 'playing' && routine) {
    return (
      <RoutineSteps
        key={routine.id}
        routine={routine}
        onStop={() => setChosen('move')}
        onFinished={() => {
          void repo.completeRoutine(routine.id).then(showAwards)
          setChosen('done')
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
        <Button size="lg" full variant="ghost" onClick={leave}>
          {t('pitstop.move.skip')}
        </Button>
      </>,
    )
  }

  // Done (a routine was finished): where the day is up to, what this earned, and how far it moved the truck.
  const f = appSettings.features
  const earned = Math.max(0, progress.points - startedWith.points)
  const lap = f.lapOfAustralia && lapFile.data ? lapFile.data : null
  const now = lap ? lapNow(lap, progress.points, appSettings.lap.kmPerPoint) : null
  const was = lap ? lapNow(lap, startedWith.points, appSettings.lap.kmPerPoint) : null
  const sameStretch = now !== null && was !== null && now.laps === was.laps && now.last.km === was.last.km
  const meal = mealFor(content.shiftTips, shift, moment)
  const { tip, beforeSleep } = tipForPitStop(content.shiftTips, shift, moment, today)
  const TipIcon = beforeSleep ? Moon : Lightbulb
  const week = f.longHaul ? firstWeek(content.longHaul, showedUpDates(progress.ledger), today) : null
  const whatNext = plan.allDone ? t('pitstop.done.dayDone') : plan.nextGuided === null ? t('pitstop.done.ticksLeft') : t('pitstop.done.stepsLeft')

  return (
    <div className="mx-auto flex h-full w-full max-w-xl flex-col">
      <main className="flex flex-1 flex-col items-center gap-5 overflow-y-auto p-6 text-center">
        <span className="pop mt-4 flex size-24 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand">
          <Check aria-hidden className="size-14" strokeWidth={3} />
        </span>
        <div>
          <h1 ref={title} tabIndex={-1} className="text-4xl font-bold outline-none">
            {t('pitstop.done.title')}
          </h1>
          <p className="mt-2 text-xl font-bold">{t('pitstop.done.count', { done: plan.done, total: plan.total })}</p>
          <p className="mt-1 text-lg">{whatNext}</p>
          <p className="mt-2 text-muted">{earned > 0 ? t('points.toast', { points: earned }) : t('pitstop.done.noPoints')}</p>
        </div>

        {week?.running ? (
          <Card className="flex w-full items-start gap-3 text-left">
            <Flag aria-hidden className="mt-0.5 size-7 shrink-0 text-brand" />
            <div className="min-w-0 flex-1">
              <p className="font-bold">
                {content.longHaul.firstWeek.title} · {t('pitstop.done.firstWeekCount', { done: week.daysDone, goal: week.goal })}
              </p>
              <div className="my-2">
                <ProgressBar value={Math.min(1, week.daysDone / week.goal)} label={t('pitstop.done.firstWeekProgress')} />
              </div>
              <p className="text-sm text-muted">{week.reached ? content.longHaul.firstWeek.reached : content.longHaul.firstWeek.text}</p>
            </div>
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

        <Disclaimer />
      </main>
      {/* The way back stays on the screen, so nobody has to scroll past the cards to find it. */}
      <div className="flex flex-col gap-3 border-t border-line bg-bg px-4 py-3">
        <Button size="xl" full onClick={leave}>
          {t('pitstop.done.backToToday')}
        </Button>
        {f.stopsMap ? (
          <Button size="lg" full variant="secondary" icon={<MapPinned aria-hidden className="size-6" />} onClick={() => void navigate('/stops')}>
            {t('pitstop.done.nextStop')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
