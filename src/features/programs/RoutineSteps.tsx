/**
 * Plays the steps of a 5-minute routine one at a time, with a big timer.
 * Steps move on by themselves, so the driver does not need to touch the phone mid-routine.
 * The routine screen and the pit stop both use it.
 */
import { Check, ChevronLeft, ChevronRight, Pause, PersonStanding, Play, ShieldAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Content } from '../../../health-content/index.ts'
import { useContent } from '../../app/hooks.ts'
import { clock } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { Card } from '../../ui/Card.tsx'
import { ProgressBar } from '../../ui/Controls.tsx'

export type Routine = Content['routines']['items'][number]

/** The "Before you start" box shown before every routine. */
export function RoutineSafety() {
  const { routines } = useContent()
  return (
    <section className="rounded-2xl border-2 border-caution bg-caution/10 p-4">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <ShieldAlert aria-hidden className="size-6 shrink-0 text-caution" />
        {routines.safety.title}
      </h2>
      <ul className="mt-2 list-disc space-y-1 pl-6">
        {routines.safety.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </section>
  )
}

export interface RoutineStepsProps {
  routine: Routine
  /** Called once, when the last step ends or the driver taps the tick on it. */
  onFinished: () => void
  /** The driver tapped the back arrow part-way through. */
  onStop: () => void
}

/** Starts playing as soon as it is shown. Give it a "key" so a different routine starts afresh. */
export function RoutineSteps({ routine, onFinished, onStop }: RoutineStepsProps) {
  const { t } = useTranslation()
  const [index, setIndex] = useState(0)
  const [left, setLeft] = useState<number>(() => routine.steps[0]?.seconds ?? 0)
  const [running, setRunning] = useState(true)
  const endsAt = useRef(0)
  const finished = useRef(false)
  const nextRef = useRef<() => void>(() => {})

  const startStep = (i: number) => {
    const seconds = routine.steps[i]?.seconds ?? 0
    setIndex(i)
    setLeft(seconds)
    endsAt.current = Date.now() + seconds * 1000
    setRunning(true)
  }

  // The first step's finish time, set as the player opens.
  useEffect(() => {
    endsAt.current = Date.now() + (routine.steps[0]?.seconds ?? 0) * 1000
  }, [routine])

  useEffect(() => {
    nextRef.current = () => {
      if (index >= routine.steps.length - 1) {
        if (finished.current) return
        finished.current = true
        setRunning(false)
        onFinished()
      } else {
        // A short buzz, so the driver knows to change move without looking.
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(200)
        startStep(index + 1)
      }
    }
  })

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
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return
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
  }, [])

  const step = routine.steps[index]
  if (!step) return null
  const last = index >= routine.steps.length - 1

  return (
    <main className="mx-auto flex h-full max-w-xl flex-col gap-4 overflow-y-auto p-4">
      <div className="flex items-center gap-3">
        <button type="button" aria-label={t('programs.stopRoutine')} onClick={onStop} className="flex size-12 shrink-0 items-center justify-center rounded-full bg-raised">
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
        <Button variant="secondary" size="xl" className="px-2!" aria-label={last ? t('programs.finishRoutine') : t('programs.nextStep')} onClick={() => nextRef.current()}>
          {last ? <Check aria-hidden className="size-7" /> : <ChevronRight aria-hidden className="size-7" />}
        </Button>
      </div>
    </main>
  )
}
