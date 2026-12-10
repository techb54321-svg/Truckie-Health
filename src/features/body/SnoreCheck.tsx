/**
 * Snore check: a few yes-or-no questions about snoring and tiredness.
 *
 * The questions and the three results live in health-content/snore-check.ts. There is no
 * score and no diagnosis. Only the result is saved: the answers stay on this screen and are
 * forgotten as soon as the result is worked out.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronRight, Lock, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent } from '../../app/hooks.ts'
import type { SnoreCheckResult, SnoreOutcome } from '../../data/types.ts'
import { pointsRules } from '../../domain/points.ts'
import { outcomeInfo, snoreOutcome, type SnoreAnswers } from '../../domain/snore-check.ts'
import { formatDate } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { Card, RowLink, SectionTitle } from '../../ui/Card.tsx'
import { ProgressBar } from '../../ui/Controls.tsx'
import { Dot, Lamp } from '../../ui/Lamp.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { cardForAction, Disclaimer, SafetyCardView } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'

type Phase = 'home' | 'questions' | 'result'

/** "What happens if I get checked?": the same short list on the first screen and under a result. */
function NextSteps({ points }: { points: readonly { id: string; text: string }[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {points.map((point) => (
        <li key={point.id} className="flex items-start gap-3">
          <Check aria-hidden className="mt-1 size-5 shrink-0 text-brand" strokeWidth={3} />
          <span>{point.text}</span>
        </li>
      ))}
    </ul>
  )
}

export function SnoreCheck() {
  const { t, i18n } = useTranslation()
  const repo = useRepo()
  const navigate = useNavigate()
  const content = useContent()
  const { showAwards } = useToast()
  const c = content.snoreCheck
  const results = useLiveQuery(() => repo.db.snoreChecks.toArray(), [repo])

  const [phase, setPhase] = useState<Phase>('home')
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<SnoreAnswers>({})
  /** The result on the screen. It is all that is left once the last question is answered. */
  const [outcome, setOutcome] = useState<SnoreOutcome | null>(null)
  const [saved, setSaved] = useState(false)
  const [nextOpen, setNextOpen] = useState(false)
  const [deleting, setDeleting] = useState<SnoreCheckResult | null>(null)

  const past = (results ?? []).filter((r) => !r.deleted).sort((a, b) => b.localDate.localeCompare(a.localDate) || b.updatedAt.localeCompare(a.updatedAt))
  const total = c.questions.length

  const start = () => {
    setAnswers({})
    setOutcome(null)
    setIndex(0)
    setSaved(false)
    setPhase('questions')
  }

  const stop = () => {
    setAnswers({})
    setPhase('home')
  }

  const choose = (questionId: string, yes: boolean) => {
    const next = { ...answers, [questionId]: yes }
    if (index < total - 1) {
      setAnswers(next)
      setIndex(index + 1)
      return
    }
    const result = snoreOutcome(c, next)
    if (!result) {
      setAnswers(next)
      return
    }
    // Only the result is kept from here on. The answers are forgotten.
    setOutcome(result)
    setAnswers({})
    setPhase('result')
  }

  const save = async () => {
    if (!outcome) return
    const { earned } = await repo.saveSnoreCheck({ outcome, contentVersion: c.version })
    showAwards(earned)
    setSaved(true)
  }

  if (phase === 'questions') {
    const question = c.questions[index] ?? c.questions[0]
    const label = t('snore.questionOf', { number: index + 1, total })
    return (
      <main className="mx-auto flex h-full max-w-xl flex-col gap-5 overflow-y-auto p-4">
        <div>
          <p className="mb-2 text-sm font-bold text-muted">{label}</p>
          <ProgressBar value={(index + 1) / total} label={label} />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{question.text}</h1>
          {question.help ? <p className="mt-2 text-lg text-muted">{question.help}</p> : null}
        </div>
        <div role="radiogroup" aria-label={question.text} className="flex flex-col gap-3">
          {([true, false] as const).map((yes) => {
            const selected = answers[question.id] === yes
            return (
              <button
                key={String(yes)}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => choose(question.id, yes)}
                className={`flex min-h-20 w-full items-center gap-4 rounded-2xl border-2 p-4 text-left text-2xl font-bold ${selected ? 'border-brand bg-brand/10' : 'border-line bg-surface'}`}
              >
                <span className="min-w-0 flex-1">{yes ? c.answers.yes : c.answers.no}</span>
                {selected ? <Check aria-hidden className="size-7 shrink-0 text-brand" strokeWidth={3} /> : null}
              </button>
            )
          })}
        </div>
        <div className="mt-auto grid grid-cols-2 gap-3 pb-2">
          <Button variant="secondary" size="lg" onClick={() => (index === 0 ? stop() : setIndex(index - 1))}>
            {t('common.back')}
          </Button>
          <Button variant="ghost" size="lg" onClick={stop}>
            {t('snore.stop')}
          </Button>
        </div>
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
              <NextSteps points={c.next.points} />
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
              <Button size={appSettings.features.gpList && outcome !== 'none' ? 'lg' : 'xl'} variant={appSettings.features.gpList && outcome !== 'none' ? 'secondary' : 'primary'} full onClick={() => navigate('/body')}>
                {t('snore.backToBody')}
              </Button>
            </>
          ) : (
            <>
              <Button size="xl" full onClick={() => void save()}>
                {t('snore.save')}
              </Button>
              <Button variant="ghost" size="lg" full onClick={() => navigate('/body')}>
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
      back="/body"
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
        <NextSteps points={c.next.points} />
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
