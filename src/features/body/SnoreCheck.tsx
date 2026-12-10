/**
 * Snore check: a few yes-or-no questions about snoring and tiredness.
 *
 * The questions and the three results live in health-content/snore-check.ts. There is no
 * score and no diagnosis. Only the result is saved: the answers stay on this screen and are
 * forgotten as soon as the result is worked out.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Lock, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent } from '../../app/hooks.ts'
import type { SnoreCheckResult, SnoreOutcome } from '../../data/types.ts'
import { pointsRules } from '../../domain/points.ts'
import { outcomeInfo } from '../../domain/snore-check.ts'
import { formatDate } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { Card, RowLink, SectionTitle } from '../../ui/Card.tsx'
import { Dot, Lamp } from '../../ui/Lamp.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { cardForAction, Disclaimer, SafetyCardView } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { SnoreNextSteps, SnoreQuestions } from './SnoreQuestions.tsx'
import { useWayBack } from './way-back.ts'

type Phase = 'home' | 'questions' | 'result'

export function SnoreCheck() {
  const { t, i18n } = useTranslation()
  const repo = useRepo()
  const navigate = useNavigate()
  const wayBack = useWayBack()
  const content = useContent()
  const { showAwards } = useToast()
  const c = content.snoreCheck
  const results = useLiveQuery(() => repo.db.snoreChecks.toArray(), [repo])

  const [phase, setPhase] = useState<Phase>('home')
  /** The result on the screen. It is all that is left once the last question is answered. */
  const [outcome, setOutcome] = useState<SnoreOutcome | null>(null)
  const [saved, setSaved] = useState(false)
  const [nextOpen, setNextOpen] = useState(false)
  const [deleting, setDeleting] = useState<SnoreCheckResult | null>(null)

  const past = (results ?? []).filter((r) => !r.deleted).sort((a, b) => b.localDate.localeCompare(a.localDate) || b.updatedAt.localeCompare(a.updatedAt))

  const start = () => {
    setOutcome(null)
    setSaved(false)
    setPhase('questions')
  }

  const stop = () => setPhase('home')

  const save = async () => {
    if (!outcome) return
    const { earned } = await repo.saveSnoreCheck({ outcome, contentVersion: c.version })
    showAwards(earned)
    setSaved(true)
  }

  if (phase === 'questions') {
    return (
      <main className="mx-auto flex h-full max-w-xl flex-col gap-5 overflow-y-auto p-4">
        <SnoreQuestions
          onDone={(result) => {
            setOutcome(result)
            setPhase('result')
          }}
          onBack={stop}
          onStop={stop}
          stopLabel={t('snore.stop')}
        />
      </main>
    )
  }

  if (phase === 'result' && outcome) {
    const info = outcomeInfo(c, outcome)
    const card = cardForAction(content.safety, info.action)
    return (
      <Screen title={t('snore.resultTitle')} back={() => setPhase('home')}>
        <Card className="flex items-start gap-4">
          <Lamp light={info.light} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="text-xl font-bold">{info.title}</p>
            <p className="mt-1">{info.advice}</p>
          </div>
        </Card>
        {card ? (
          <div className="mt-3">
            <SafetyCardView id={card} />
          </div>
        ) : null}
        {info.alsoCard ? (
          <div className="mt-3">
            <SafetyCardView id={info.alsoCard} />
          </div>
        ) : null}
        {outcome === 'none' ? null : (
          <>
            <SectionTitle>{c.next.title}</SectionTitle>
            <Card>
              <SnoreNextSteps />
            </Card>
          </>
        )}
        <p className="mt-4 text-muted">{c.notDiagnosis}</p>
        <div className="mt-5 flex flex-col gap-3">
          {saved ? (
            <>
              {appSettings.features.gpList && outcome !== 'none' ? (
                <Button size="xl" full onClick={() => navigate('/gp-list')}>
                  {t('gp.open')}
                </Button>
              ) : null}
              <Button size={appSettings.features.gpList && outcome !== 'none' ? 'lg' : 'xl'} variant={appSettings.features.gpList && outcome !== 'none' ? 'secondary' : 'primary'} full onClick={() => navigate(wayBack.to)}>
                {wayBack.toToday ? t('common.backToToday') : t('snore.backToBody')}
              </Button>
            </>
          ) : (
            <>
              <Button size="xl" full onClick={() => void save()}>
                {t('snore.save')}
              </Button>
              <Button variant="ghost" size="lg" full onClick={() => navigate(wayBack.to)}>
                {t('snore.dontSave')}
              </Button>
            </>
          )}
        </div>
        <p role={saved ? 'status' : undefined} className="mt-3 text-sm text-muted">
          {saved ? t('snore.savedNote') : t('snore.saveNote')}
        </p>
        <Disclaimer />
      </Screen>
    )
  }

  return (
    <Screen
      title={c.name}
      back={wayBack.to}
      footer={
        <Button size="xl" full onClick={start}>
          {past.length > 0 ? t('snore.startAgain') : t('snore.start')}
        </Button>
      }
    >
      <Card>
        <p className="text-lg">{c.intro}</p>
        <p className="mt-3">{c.howCommon}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-muted">
          {c.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </Card>
      <div className="mt-3">
        <RowLink title={c.next.title} right={<ChevronRight aria-hidden className="size-6 text-muted" />} onClick={() => setNextOpen(true)} />
      </div>
      <p className="mt-3 flex items-start gap-2 text-sm text-muted">
        <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
        {t('snore.privacy')}
      </p>

      <SectionTitle>{t('snore.pastTitle')}</SectionTitle>
      {past.length === 0 ? (
        <p className="text-muted">{t('snore.noPast')}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
          {past.map((r) => {
            const info = outcomeInfo(c, r.outcome)
            return (
              <li key={r.id} className="flex items-center gap-3 py-2 pl-4 pr-2">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-bold">
                    {info.light ? <Dot light={info.light} /> : null}
                    {info.title}
                  </span>
                  <span className="block text-sm text-muted">{formatDate(r.localDate, i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </span>
                <button type="button" aria-label={t('snore.deleteResult')} onClick={() => setDeleting(r)} className="flex size-12 shrink-0 items-center justify-center rounded-full text-muted active:bg-raised">
                  <Trash2 aria-hidden className="size-6" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {past[0] ? <p className="mt-3 text-sm text-muted">{t('snore.repeat', { count: c.repeatAfterMonths, date: formatDate(past[0].localDate, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p> : null}
      <p className="mt-6 text-sm text-muted">{t('snore.pointsNote', { points: pointsRules.awards.snoreCheck })}</p>
      <Disclaimer />

      <Sheet title={c.next.title} open={nextOpen} onClose={() => setNextOpen(false)}>
        <SnoreNextSteps />
        <p className="mt-4 text-sm text-muted">{c.notDiagnosis}</p>
      </Sheet>

      <Sheet title={t('snore.deleteTitle')} open={deleting !== null} onClose={() => setDeleting(null)}>
        <p className="mb-4">{t('body.deleteText')}</p>
        <div className="flex flex-col gap-3">
          <Button
            variant="danger"
            size="lg"
            full
            onClick={() => {
              if (deleting) void repo.deleteSnoreCheck(deleting.id)
              setDeleting(null)
            }}
          >
            {t('common.delete')}
          </Button>
          <Button variant="secondary" size="lg" full onClick={() => setDeleting(null)}>
            {t('common.cancel')}
          </Button>
        </div>
      </Sheet>
    </Screen>
  )
}
