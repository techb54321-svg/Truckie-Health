/**
 * One 5-minute routine: what to know before starting, the steps with a big timer, and the
 * "done" screen with the points. The steps themselves are played by RoutineSteps.
 */
import { Check, Play } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate, useParams } from 'react-router'
import { useRepo } from '../../app/AppState.tsx'
import { useContent } from '../../app/hooks.ts'
import { totalPoints, type Award } from '../../domain/points.ts'
import { clock } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { RoutineSafety, RoutineSteps } from './RoutineSteps.tsx'
import { StepPicture } from './StepPicture.tsx'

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
  const [earned, setEarned] = useState<Award[] | null>(null)
  const saved = useRef(false)

  if (!routine) return <Navigate to="/programs" replace />

  const finish = () => {
    if (saved.current) return
    saved.current = true
    setPhase('done')
    void repo.completeRoutine(routine.id).then((awards) => {
      setEarned(awards)
      showAwards(awards)
    })
  }

  if (phase === 'intro') {
    return (
      <Screen
        title={routine.name}
        subtitle={`${t(`programs.where.${routine.where}`)} · ${t('programs.minutes', { count: routine.minutes })}`}
        back
        footer={
          <Button size="xl" full icon={<Play aria-hidden className="size-7" />} onClick={() => setPhase('steps')}>
            {t('programs.startRoutine')}
          </Button>
        }
      >
        <RoutineSafety />
        <h2 className="mb-2 mt-6 text-lg font-bold">{t('programs.stepsTitle', { count: routine.steps.length })}</h2>
        <ol className="flex flex-col gap-2">
          {routine.steps.map((s, i) => (
            <li key={s.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2 pr-3">
              <StepPicture picture={s.picture} decorative className="block aspect-video w-24 shrink-0 overflow-hidden rounded-xl bg-raised [--figure-bg:var(--c-raised)]" />
              <span className="min-w-0 flex-1 font-bold">
                {i + 1}. {s.title}
              </span>
              <span className="shrink-0 text-muted tabular-nums">{clock(s.seconds)}</span>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-muted">{t('programs.placeholderNote')}</p>
      </Screen>
    )
  }

  if (phase === 'steps') return <RoutineSteps routine={routine} onFinished={finish} onStop={() => void navigate(-1)} />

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
