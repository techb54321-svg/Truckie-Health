/**
 * The snore check's questions, one at a time, each answered with one tap.
 *
 * The snore check screen and the first-time starting check both use it. The answers stay
 * in here and are forgotten as soon as the result is worked out: only the result is handed back.
 */
import { Check } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useContent } from '../../app/hooks.ts'
import type { SnoreOutcome } from '../../data/types.ts'
import { snoreOutcome, type SnoreAnswers } from '../../domain/snore-check.ts'
import { Button } from '../../ui/Button.tsx'
import { ProgressBar } from '../../ui/Controls.tsx'

export interface SnoreQuestionsProps {
  /** Called with the result once the last question is answered. */
  onDone: (outcome: SnoreOutcome) => void
  /** "Back" on the first question. */
  onBack: () => void
  /** The second button: give up on the questions. */
  onStop: () => void
  stopLabel: string
  /** A line or two shown above the first question only. */
  lead?: string
  /** Draws the progress line instead of the usual "Question 2 of 5" and bar, for a screen with its own step counter. */
  header?: (now: { index: number; total: number; label: string }) => ReactNode
}

export function SnoreQuestions({ onDone, onBack, onStop, stopLabel, lead, header }: SnoreQuestionsProps) {
  const { t } = useTranslation()
  const c = useContent().snoreCheck
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<SnoreAnswers>({})
  const total = c.questions.length
  const question = c.questions[index] ?? c.questions[0]
  const label = t('snore.questionOf', { number: index + 1, total })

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
    setAnswers({})
    onDone(result)
  }

  return (
    <>
      {header ? (
        header({ index, total, label })
      ) : (
        <div>
          <p className="mb-2 text-sm font-bold text-muted">{label}</p>
          <ProgressBar value={(index + 1) / total} label={label} />
        </div>
      )}
      {lead && index === 0 ? <p className="text-muted">{lead}</p> : null}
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
        <Button variant="secondary" size="lg" onClick={() => (index === 0 ? onBack() : setIndex(index - 1))}>
          {t('common.back')}
        </Button>
        <Button variant="ghost" size="lg" onClick={onStop}>
          {stopLabel}
        </Button>
      </div>
    </>
  )
}

/** "What happens if I get checked?": the same short list on the snore check screen, under a result, and on the first report. */
export function SnoreNextSteps() {
  const { points } = useContent().snoreCheck.next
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
