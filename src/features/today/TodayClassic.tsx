/**
 * The Today screen with the three lights switched off (app.settings.ts): one thing at a time.
 *
 *   "Today's steps"    ONE numbered list with ONE count: check in, stretch, then three small
 *                      things to tick through the shift. The next step is opened up and holds
 *                      the main button.
 *   One other thing    at most one card: a GP visit or the next check.
 *   "Tired right now?" always there.
 *   Driver medical     one row with its countdown, once the medical is close. It is a
 *                      countdown, not a job in the queue, so it is always on show.
 *   "Where you stand"  one quiet row with a light for each group of numbers.
 *
 * There is never more than one main button on this screen. Everything else in the app is
 * one tap away, under the tabs and "More".
 */
import { ChevronRight, Lightbulb } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { toLocalDate, useContent, useSettings, useShift, useToday } from '../../app/hooks.ts'
import { findProgram, tipOfTheDay } from '../../domain/shift.ts'
import { comesFirst } from '../../domain/today-plan.ts'
import { Card, SectionTitle } from '../../ui/Card.tsx'
import { DaySteps } from './DaySteps.tsx'
import { OneMoreCard, useOneMore } from './OneMore.tsx'
import { StandRow } from './StandRow.tsx'
import { TiredNow } from './TiredNow.tsx'
import { MedicalRow, ProgressRow, TodayFrame, WelcomeNote } from './TodayParts.tsx'
import { useDay } from './use-day.ts'

export function TodayClassic() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const settings = useSettings()
  const shift = useShift(today)
  const day = useDay()
  const more = useOneMore()
  const f = appSettings.features

  if (!settings || !shift || !day || more === undefined) return <TodayFrame ready={false} />

  const { plan } = day
  const program = findProgram(content.programs, settings.programId)
  const firstDay = settings.onboardedAt !== null && toLocalDate(new Date(settings.onboardedAt)) === today && plan.done === 0
  const onTop = comesFirst(more)

  return (
    <TodayFrame ready>
      <WelcomeNote firstDay={firstDay ? t('today.firstDay') : null} />

      {more && onTop ? (
        // "See a doctor today" is the one thing that comes before the day's steps.
        <section aria-label={t('today.oneMore.title')} className="mt-4">
          <OneMoreCard thing={more} main={false} />
        </section>
      ) : null}

      <SectionTitle action={<span className="text-sm font-bold text-muted">{t('today.steps.count', { done: plan.done, total: plan.total })}</span>}>{t('today.steps.title')}</SectionTitle>
      <DaySteps day={day} />
      <button type="button" onClick={() => void navigate('/programs')} className="mt-1 flex min-h-12 w-full items-center gap-2 text-left text-sm text-muted">
        <span className="min-w-0 flex-1">{t('today.programLine', { program: program.name })}</span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </button>

      {f.pitStop ? null : (
        <>
          {/* With the guided stretch switched off there is no finish screen, so the day's tip lives here. */}
          <SectionTitle>{t('today.tipTitle')}</SectionTitle>
          <Card className="flex items-start gap-3">
            <Lightbulb aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
            <p className="text-lg">{tipOfTheDay(content.shiftTips, shift, today).tip.text}</p>
          </Card>
        </>
      )}

      {more && !onTop ? (
        <section aria-label={t('today.oneMore.title')}>
          <SectionTitle>{t('today.oneMore.title')}</SectionTitle>
          {/* Its button becomes the main one only when the steps above have none left. */}
          <OneMoreCard thing={more} main={plan.nextGuided === null} />
        </section>
      ) : null}

      <div className="mt-6 flex flex-col gap-3">
        {f.tiredNow ? <TiredNow /> : null}
        <MedicalRow />
        {/* How the lights are going: one for each group, and the way to Body check. It asks for nothing. */}
        {f.whereYouStand ? <StandRow /> : null}
        <ProgressRow />
      </div>
    </TodayFrame>
  )
}
