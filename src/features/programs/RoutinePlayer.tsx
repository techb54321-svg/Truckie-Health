/**
 * Plays a 5-minute routine one step at a time, with a big timer.
 * Steps move on by themselves, so the driver does not need to touch the phone mid-routine.
 */
import { Check, ChevronLeft, ChevronRight, Pause, PersonStanding, Play, ShieldAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate, useParams } from 'react-router'
import { useRepo } from '../../app/AppState.tsx'
import { useContent } from '../../app/hooks.ts'
import { totalPoints, type Award } from '../../domain/points.ts'
import { clock } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { Card } from '../../ui/Card.tsx'
import { ProgressBar } from '../../ui/Controls.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { Screen } from '../../ui/Screen.tsx'

type Phase = 'intro' | 'steps' | 'done'

export function RoutinePlayer() {
  const { t } = useTranslation()
  const { id } = useParams()
  const repo = useRepo()
  const navigate = useNavigate()
  const content = useContent()
  const { showAwards } = useToast()
  const routine = content.routines.items.find((r) => r.id === id)

  const [phase, setPhase] = useState<Phase>('intro')
  const [index, setIndex] = useState(0)
  const [left, setLeft] = useState(0)
  const [running, setRunning] = useState(false)
  const [earned, setEarned] = useState<Award[] | null>(null)
  const endsAt = useRef(0)
  const finished = useRef(false)
  const nextRef = useRef<() => void>(() => {})

  const startStep = (i: number) => {
    if (!routine) return
    const seconds = routine.steps[i]?.seconds ?? 0
    setIndex(i)
    setLeft(seconds)
    endsAt.current = Date.now() + seconds * 1000
    setRunning(true)
  }

  const finish = () => {
    if (!routine || finished.current) return
    finished.current = true
    setRunning(false)
    setPhase('done')
    void repo.completeRoutine(routine.id).then((awards) => {
      setEarned(awards)
      showAwards(awards)
    })
  }

  nextRef.current = () => {
    if (!routine) return
    if (index >= routine.steps.length - 1) finish()
    else {
      // A short buzz, so the driver knows to change move without looking.
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(200)
      startStep(index + 1)
    }
  }

  // The countdown. It works from the clock, so it stays right even if the phone naps for a moment.
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((endsAt.current - Date.now()) / 1000))
      setLeft(remaining)
      if (remaining === 0) nextRef.current()
    }, 250)
    return () => clearInterval(timer)
  }, [running, index])

  // Keep the screen on while a routine is playing.
  useEffect(() => {
    if (phase !== 'steps' || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    navigator.wakeLock
      .request('screen')
      .then((l) => {
        if (cancelled) void l.release()
        else lock = l
      })
      .catch(() => {})
    return () => {
      cancelled = true
      void lock?.release().catch(() => {})
    }
  }, [phase])

  if (!routine) return <Navigate to="/programs" replace />

  const step = routine.steps[index]
  const where = t(`programs.where.${routine.where}`)

  if (phase === 'intro') {
    return (
      <Screen
        title={routine.name}
        subtitle={`${where} · ${t('programs.minutes', { count: routine.minutes })}`}
        back
        footer={
          <Button
            size="xl"
            full
            icon={<Play aria-hidden className="size-7" />}
            onClick={() => {
              setPhase('steps')
              startStep(0)
            }}
          >
            {t('programs.startRoutine')}
          </Button>
        }
      >
        <section className="rounded-2xl border-2 border-caution bg-caution/10 p-4">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <ShieldAlert aria-hidden className="size-6 shrink-0 text-caution" />
            {content.routines.safety.title}
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-6">
            {content.routines.safety.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>
        <h2 className="mb-2 mt-6 text-lg font-bold">{t('programs.stepsTitle', { count: routine.steps.length })}</h2>
        <ol className="flex flex-col gap-2">
          {routine.steps.map((s, i) => (
            <li key={s.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
              <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-raised font-bold">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 font-bold">{s.title}</span>
              <span className="shrink-0 text-muted tabular-nums">{clock(s.seconds)}</span>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-muted">{t('programs.placeholderNote')}</p>
      </Screen>
    )
  }

  if (phase === 'done' || !step) {
    const points = earned ? totalPoints(earned) : 0
    return (
      <main className="mx-auto flex h-full max-w-xl flex-col items-center justify-center gap-6 overflow-y-auto p-6 text-center">
        <span className="pop flex size-28 items-center justify-center rounded-full bg-brand text-on-brand">
          <Check aria-hidden className="size-16" strokeWidth={3} />
        </span>
        <div>
          <h1 className="text-4xl font-bold">{t('programs.doneTitle')}</h1>
          <p className="mt-2 text-xl text-muted">{routine.name}</p>
          {earned ? <p className="mt-4 text-lg font-bold">{points > 0 ? t('points.toast', { points }) : t('programs.noMorePoints')}</p> : null}
        </div>
        <div className="flex w-full flex-col gap-3">
          <Button size="xl" full onClick={() => navigate('/')}>
            {t('programs.backToToday')}
          </Button>
          <Button size="lg" full variant="secondary" onClick={() => navigate('/programs')}>
            {t('programs.backToPrograms')}
          </Button>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto flex h-full max-w-xl flex-col gap-4 overflow-y-auto p-4">
      <div className="flex items-center gap-3">
        <button type="button" aria-label={t('programs.stopRoutine')} onClick={() => navigate(-1)} className="flex size-12 shrink-0 items-center justify-center rounded-full bg-raised">
          <ChevronLeft aria-hidden className="size-7" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-sm font-bold text-muted">{t('programs.stepOf', { step: index + 1, total: routine.steps.length })}</p>
          <ProgressBar value={(index + 1) / routine.steps.length} label={t('programs.stepOf', { step: index + 1, total: routine.steps.length })} />
        </div>
      </div>

      {step.video ? (
        <video key={step.video} src={step.video} controls playsInline muted loop autoPlay className="aspect-video w-full rounded-2xl bg-raised" />
      ) : (
        <Card className="flex aspect-video w-full flex-col items-center justify-center gap-2 text-muted">
          <PersonStanding aria-hidden className="size-16" />
          <span className="text-sm">{t('programs.picturePlaceholder')}</span>
        </Card>
      )}

      <div className="text-center">
        <h1 className="text-3xl font-bold">{step.title}</h1>
        <p className="mt-2 text-xl">{step.text}</p>
      </div>

      <p role="timer" aria-live="off" className="text-center text-7xl font-bold tabular-nums">
        {clock(left)}
      </p>

      <div className="mt-auto grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] gap-3 pb-2">
        <Button variant="secondary" size="xl" className="px-2!" aria-label={t('programs.previousStep')} disabled={index === 0} onClick={() => startStep(index - 1)}>
          <ChevronLeft aria-hidden className="size-7" />
        </Button>
        {running ? (
          <Button size="xl" className="px-2!" icon={<Pause aria-hidden className="size-7 shrink-0" />} onClick={() => setRunning(false)}>
            {t('programs.pause')}
          </Button>
        ) : (
          <Button
            size="xl"
            className="px-2!"
            icon={<Play aria-hidden className="size-7 shrink-0" />}
            onClick={() => {
              endsAt.current = Date.now() + left * 1000
              setRunning(true)
            }}
          >
            {t('programs.resume')}
          </Button>
        )}
        <Button variant="secondary" size="xl" className="px-2!" aria-label={index >= routine.steps.length - 1 ? t('programs.finishRoutine') : t('programs.nextStep')} onClick={() => nextRef.current()}>
          {index >= routine.steps.length - 1 ? <Check aria-hidden className="size-7" /> : <ChevronRight aria-hidden className="size-7" />}
        </Button>
      </div>
    </main>
  )
}
