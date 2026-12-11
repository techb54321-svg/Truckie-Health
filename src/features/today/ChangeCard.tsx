/**
 * "Your one change this week" on the Today screen.
 *
 * One small habit at a time, picked for one of the three lights and ticked with one tap a day.
 * The card has three states:
 *   nothing picked   the habit the app suggests, with one button to start it
 *   running          the habit, its week so far, and the tick for today
 *   a week is up     how the week went, and "keep going, or try a different one?"
 *
 * "main" gives the card the screen's one main button. Without it the card stays, smaller and
 * quieter, so today's tick is always one tap away.
 * Which habits are offered for which light, and every line of wording about them, is health
 * content: see health-content/one-change.ts.
 */
import { Check, ChevronRight, CircleCheckBig, Sprout } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useRepo } from '../../app/AppState.tsx'
import { useContent } from '../../app/hooks.ts'
import { changeOption } from '../../domain/three-risks.ts'
import { Button } from '../../ui/Button.tsx'
import { RowLink, SectionTitle } from '../../ui/Card.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { WeekStrip } from '../change/WeekStrip.tsx'
import type { Three } from './use-three.ts'

export function ChangeCard({ three, main }: { three: Three; main: boolean }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const repo = useRepo()
  const content = useContent()
  const { showAwards, showMessage } = useToast()
  const rules = content.oneChange
  const { change, suggestion } = three
  const nameOf = (key: string) => content.habits.items.find((h) => h.key === key)?.name ?? key
  const box = main ? 'border-2 border-brand bg-brand/10' : 'border border-line bg-surface'
  const chevron = <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
  const sprout = <Sprout aria-hidden className="size-7 text-brand" />

  // Nothing picked yet.
  if (!change) {
    const offer = changeOption(rules, suggestion.habit, suggestion.goal)
    return (
      <section aria-label={rules.title} className="mt-6">
        <SectionTitle>{rules.title}</SectionTitle>
        {main && offer ? (
          <div className={`rounded-2xl p-4 ${box}`}>
            <p className="text-lg">{rules.intro}</p>
            <div className="mt-3 rounded-xl border border-line bg-surface p-3">
              <p className="text-sm font-bold text-brand">{suggestion.flagged ? `${rules.startHere} · ${offer.lead}` : offer.lead}</p>
              <h3 className="text-xl font-bold leading-tight">{nameOf(suggestion.habit)}</h3>
              <p className="mt-1 text-muted">{offer.option.why}</p>
              {'note' in offer.option ? <p className="mt-1">{offer.option.note}</p> : null}
            </div>
            <div className="mt-4 flex flex-col gap-2">
              <Button
                size="xl"
                full
                onClick={() => {
                  void repo.chooseChange(suggestion.habit)
                  showMessage(t('change.started'))
                }}
              >
                {t('change.start')}
              </Button>
              <Button size="md" variant="ghost" full onClick={() => void navigate('/change')}>
                {t('change.seeOthers')}
              </Button>
            </div>
          </div>
        ) : (
          <RowLink icon={sprout} title={t('change.pickRow')} text={rules.intro} right={chevron} onClick={() => void navigate('/change')} />
        )}
      </section>
    )
  }

  const name = nameOf(change.habitKey)
  const found = changeOption(rules, change.habitKey, suggestion.goal)
  const count = <span className="text-sm font-bold text-muted">{t('change.weekCount', { ticked: change.ticked, total: change.days.length })}</span>

  // A week is up: keep going, or try a different one?
  if (change.reviewDue) {
    return (
      <section aria-label={rules.title} className="mt-6">
        <SectionTitle>{rules.title}</SectionTitle>
        {main ? (
          <div className={`rounded-2xl p-4 ${box}`}>
            <p className="text-sm font-bold text-muted">{rules.review.title}</p>
            <h3 className="text-2xl font-bold leading-tight">{name}</h3>
            <div className="mt-3">
              <WeekStrip days={change.days} />
            </div>
            <p className="mt-3 text-lg font-bold">{t('change.weekTicked', { ticked: change.ticked, total: change.days.length })}</p>
            <p className="mt-1 text-muted">{rules.review.text}</p>
            <div className="mt-4 flex flex-col gap-2">
              <Button size="xl" full onClick={() => void repo.chooseChange(change.habitKey)}>
                {t('change.keep')}
              </Button>
              <Button size="lg" variant="secondary" full onClick={() => void navigate('/change')}>
                {t('change.tryAnother')}
              </Button>
            </div>
          </div>
        ) : (
          <RowLink icon={sprout} title={rules.review.title} text={name} right={chevron} onClick={() => void navigate('/change')} />
        )}
      </section>
    )
  }

  // Running: the habit, its week so far, and the tick for today.
  return (
    <section aria-label={rules.title} className="mt-6">
      <SectionTitle action={count}>{rules.title}</SectionTitle>
      <div className={`rounded-2xl px-4 pb-2 pt-4 ${box}`}>
        {found ? <p className="text-sm font-bold text-muted">{found.lead}</p> : null}
        <h3 className="text-2xl font-bold leading-tight">{name}</h3>
        <div className="mt-3">
          <WeekStrip days={change.days} />
        </div>
        {change.doneToday ? (
          <div className="mt-4 flex items-center gap-3">
            <p role="status" className="flex min-w-0 flex-1 items-center gap-2 text-lg font-bold">
              <CircleCheckBig aria-hidden className="size-7 shrink-0 text-brand" />
              {t('change.ticked')}
            </p>
            <Button size="md" variant="ghost" onClick={() => void repo.setHabitDone(change.habitKey, false)}>
              {t('change.undo')}
            </Button>
          </div>
        ) : (
          <Button className="mt-4" size={main ? 'xl' : 'lg'} variant={main ? 'primary' : 'secondary'} full icon={<Check aria-hidden className="size-7" strokeWidth={3} />} onClick={() => void repo.setHabitDone(change.habitKey, true).then(showAwards)}>
            {t('change.tick')}
          </Button>
        )}
        <button type="button" onClick={() => void navigate('/change')} className="mt-2 flex min-h-12 w-full items-center gap-2 text-left text-sm text-muted">
          <span className="min-w-0 flex-1">{t('change.manage')}</span>
          <ChevronRight aria-hidden className="size-5 shrink-0" />
        </button>
      </div>
    </section>
  )
}
