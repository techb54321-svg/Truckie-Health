/**
 * Diabetes risk check (AUSDRISK).
 *
 * The questions and points live in health-content/ausdrisk.ts. The score is added up on
 * the phone. Only the score and the risk band are saved: the answers themselves are not kept.
 * If the in-app questions are switched off in app.settings.ts, this screen links to the
 * official tool instead and the driver types in their score.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ExternalLink, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent } from '../../app/hooks.ts'
import type { AusdriskResult, RiskBand } from '../../data/types.ts'
import { cleanAnswers, scoreAusdrisk, waistOptions, type AusdriskAnswers } from '../../domain/ausdrisk.ts'
import { classifyAusdriskScore, inRange } from '../../domain/body.ts'
import { pointsRules } from '../../domain/points.ts'
import { formatDate } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { Card, SectionTitle } from '../../ui/Card.tsx'
import { ProgressBar, Stepper } from '../../ui/Controls.tsx'
import { Dot, Lamp } from '../../ui/Lamp.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { cardForAction, Disclaimer, SafetyCardView } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useWayBack } from './way-back.ts'

type Phase = 'home' | 'questions' | 'result'

export function Diabetes() {
  const { t, i18n } = useTranslation()
  const repo = useRepo()
  const navigate = useNavigate()
  const wayBack = useWayBack()
  const content = useContent()
  const { showAwards } = useToast()
  const c = content.ausdrisk
  const inApp = appSettings.features.ausdriskInApp
  const results = useLiveQuery(() => repo.db.ausdrisk.toArray(), [repo])

  const [phase, setPhase] = useState<Phase>('home')
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<AusdriskAnswers>({})
  /** The score typed in from the official tool. NaN until the driver has entered one. */
  const [typedScore, setTypedScore] = useState(Number.NaN)
  const [deleting, setDeleting] = useState<AusdriskResult | null>(null)
  /** The score that was saved. It keeps the result on the screen after the answers are forgotten. */
  const [savedScore, setSavedScore] = useState<number | null>(null)
  const saved = savedScore !== null

  const past = (results ?? []).filter((r) => !r.deleted).sort((a, b) => b.localDate.localeCompare(a.localDate))
  const total = c.questions.length + 1
  // With the in-app questions off there is no score, and so no light, until a sensible number is typed in.
  const typedOk = inRange(typedScore, c.scoreInput)
  const score = savedScore ?? (inApp ? scoreAusdrisk(c, answers).score : typedOk ? Math.round(typedScore) : null)
  const band = score === null ? null : classifyAusdriskScore(c, score)

  const start = () => {
    setAnswers({})
    setTypedScore(Number.NaN)
    setIndex(0)
    setSavedScore(null)
    setPhase(inApp ? 'questions' : 'result')
  }

  const choose = (questionId: string, optionId: string) => {
    const next = cleanAnswers(c, { ...answers, [questionId]: optionId })
    setAnswers(next)
    if (index < total - 1) setIndex(index + 1)
    else if (scoreAusdrisk(c, next).complete) setPhase('result')
  }

  /** Picks which list of waist sizes to show. It stays on the same step and adds no points. */
  const chooseWaistGroup = (optionId: string) => {
    setAnswers(cleanAnswers(c, { ...answers, [c.waist.groupQuestion.id]: optionId }))
  }

  const save = async () => {
    if (score === null || !band) return
    // Only the score and band are kept. The answers stay on this screen and are then forgotten.
    const { earned } = await repo.saveAusdrisk({ score, band: band.id as RiskBand, contentVersion: c.version })
    showAwards(earned)
    setSavedScore(score)
    setAnswers({})
  }

  if (phase === 'questions') {
    const isWaist = index === c.questions.length
    const question = c.questions[index]
    const group = c.waist.groupQuestion
    // The waist sizes only show once the driver has said which list fits them.
    const groupChosen = group.options.some((o) => o.id === answers[group.id])
    const options = isWaist ? (groupChosen ? (waistOptions(c, answers) ?? []) : []) : (question?.options ?? [])
    const questionId = isWaist ? c.waist.id : (question?.id ?? '')
    const text = isWaist ? c.waist.text : (question?.text ?? '')
    return (
      <main className="mx-auto flex h-full max-w-xl flex-col gap-5 overflow-y-auto p-4">
        <div>
          <p className="mb-2 text-sm font-bold text-muted">{t('diabetes.questionOf', { number: index + 1, total })}</p>
          <ProgressBar value={(index + 1) / total} label={t('diabetes.questionOf', { number: index + 1, total })} />
        </div>
        <h1 className="text-2xl font-bold">{text}</h1>
        {isWaist ? (
          <>
            <p className="text-muted">{t('diabetes.waistHint')}</p>
            <section className="rounded-2xl border border-line bg-surface p-4">
              <h2 id="waist-group-question" className="text-lg font-bold">
                {group.text}
              </h2>
              <p className="mt-1 text-sm text-muted">{group.help}</p>
              <div role="radiogroup" aria-labelledby="waist-group-question" className="mt-3 grid grid-cols-2 gap-3">
                {group.options.map((option) => {
                  const selected = answers[group.id] === option.id
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => chooseWaistGroup(option.id)}
                      className={`flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 px-4 text-lg font-bold ${selected ? 'border-brand bg-brand/10' : 'border-line bg-raised'}`}
                    >
                      {option.label}
                      {selected ? <Check aria-hidden className="size-5 shrink-0 text-brand" strokeWidth={3} /> : null}
                    </button>
                  )
                })}
              </div>
            </section>
            {groupChosen ? null : <p className="text-muted">{t('diabetes.waistGroupFirst')}</p>}
          </>
        ) : null}
        {options.length > 0 ? (
          <div role="radiogroup" aria-label={text} className="flex flex-col gap-3">
            {options.map((option) => {
              const selected = answers[questionId] === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => choose(questionId, option.id)}
                  className={`flex min-h-16 w-full items-center gap-4 rounded-2xl border-2 p-4 text-left text-lg font-bold ${selected ? 'border-brand bg-brand/10' : 'border-line bg-surface'}`}
                >
                  <span className="min-w-0 flex-1">{option.label}</span>
                  {selected ? <Check aria-hidden className="size-6 shrink-0 text-brand" strokeWidth={3} /> : null}
                </button>
              )
            })}
          </div>
        ) : null}
        <div className="mt-auto grid grid-cols-2 gap-3 pb-2">
          <Button variant="secondary" size="lg" onClick={() => (index === 0 ? setPhase('home') : setIndex(index - 1))}>
            {t('common.back')}
          </Button>
          <Button variant="ghost" size="lg" onClick={() => setPhase('home')}>
            {t('diabetes.stop')}
          </Button>
        </div>
      </main>
    )
  }

  if (phase === 'result') {
    const card = band ? cardForAction(content.safety, band.action) : null
    return (
      <Screen title={t('diabetes.resultTitle')} back={() => setPhase('home')}>
        {!inApp && !saved ? (
          <Card className="mb-4 flex flex-col gap-4">
            <p>{t('diabetes.officialText')}</p>
            <a href={appSettings.links.ausdriskOfficial} target="_blank" rel="noreferrer" className="flex min-h-14 items-center justify-center gap-3 rounded-2xl border border-line bg-raised px-5 text-lg font-bold">
              <ExternalLink aria-hidden className="size-6" />
              {t('diabetes.openOfficial')}
            </a>
            <Stepper label={t('diabetes.typeScore')} value={typedScore} min={c.scoreInput.min} max={c.scoreInput.max} onChange={setTypedScore} minusLabel={t('common.less')} plusLabel={t('common.more')} />
            {Number.isFinite(typedScore) && !typedOk ? (
              <p role="alert" className="font-bold text-stop">
                {t('body.outOfRange')}
              </p>
            ) : null}
          </Card>
        ) : null}
        {band ? (
          <Card className="flex items-start gap-4">
            <Lamp light={band.light} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted">{t('diabetes.yourScore')}</p>
              <p className="text-4xl font-bold">{score}</p>
              <p className="mt-2 text-lg font-bold">{band.title}</p>
              <p>{band.advice}</p>
            </div>
          </Card>
        ) : null}
        {card ? (
          <div className="mt-3">
            <SafetyCardView id={card} />
          </div>
        ) : null}
        <p className="mt-4 text-muted">{t('diabetes.notDiagnosis')}</p>
        <div className="mt-5 flex flex-col gap-3">
          {saved ? (
            <Button size="xl" full onClick={() => navigate(wayBack.to)}>
              {wayBack.toToday ? t('common.backToToday') : t('diabetes.backToBody')}
            </Button>
          ) : (
            <>
              {band ? (
                <Button size="xl" full onClick={() => void save()}>
                  {t('diabetes.save')}
                </Button>
              ) : null}
              <Button variant="ghost" size="lg" full onClick={() => navigate(wayBack.to)}>
                {t('diabetes.dontSave')}
              </Button>
            </>
          )}
        </div>
        <p className="mt-3 text-sm text-muted">{t('diabetes.saveNote')}</p>
        <Disclaimer />
      </Screen>
    )
  }

  return (
    <Screen
      title={t('body.measure.diabetes')}
      back={wayBack.to}
      footer={
        <Button size="xl" full onClick={start}>
          {past.length > 0 ? t('diabetes.startAgain') : t('diabetes.start')}
        </Button>
      }
    >
      <Card>
        <p className="text-lg">{inApp ? c.intro : t('diabetes.officialIntro')}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-muted">
          {c.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">{t('diabetes.attribution')}</p>
      </Card>

      <SectionTitle>{t('diabetes.pastTitle')}</SectionTitle>
      {past.length === 0 ? (
        <p className="text-muted">{t('diabetes.noPast')}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
          {past.map((r) => {
            const b = classifyAusdriskScore(c, r.score)
            return (
              <li key={r.id} className="flex items-center gap-3 py-2 pl-4 pr-2">
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-bold">{t('diabetes.scoreLine', { score: r.score })}</span>
                  <span className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
                    {formatDate(r.localDate, i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })}
                    <span className="flex items-center gap-1">
                      <Dot light={b.light} /> {b.title}
                    </span>
                  </span>
                </span>
                <button type="button" aria-label={t('diabetes.deleteResult')} onClick={() => setDeleting(r)} className="flex size-12 shrink-0 items-center justify-center rounded-full text-muted active:bg-raised">
                  <Trash2 aria-hidden className="size-6" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {past[0] ? <p className="mt-3 text-sm text-muted">{t('diabetes.repeat', { count: c.repeatAfterMonths, date: formatDate(past[0].localDate, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p> : null}
      <p className="mt-6 text-sm text-muted">{t('diabetes.pointsNote', { points: pointsRules.awards.ausdrisk })}</p>
      <Disclaimer />

      <Sheet title={t('diabetes.deleteTitle')} open={deleting !== null} onClose={() => setDeleting(null)}>
        <p className="mb-4">{t('body.deleteText')}</p>
        <div className="flex flex-col gap-3">
          <Button
            variant="danger"
            size="lg"
            full
            onClick={() => {
              if (deleting) void repo.deleteAusdrisk(deleting.id)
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
