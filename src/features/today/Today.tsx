/**
 * The Today screen: one thing at a time.
 *
 *   "Today's steps"    ONE numbered list with ONE count: check in, stretch, then three small
 *                      things to tick through the shift. The next step is opened up and holds
 *                      the main button.
 *   One other thing    at most one card: a GP visit or the next check.
 *   "Tired right now?" always there.
 *   Driver medical     one row with its countdown, once the medical is close. It is a
 *                      countdown, not a job in the queue, so it is always on show.
 *   "Where you stand"  one quiet row: a light for Sleep and one for Waist and heart.
 *
 * There is never more than one main button on this screen. Everything else in the app is
 * one tap away, under the tabs and "More".
 */
import { ChevronDown, ChevronRight, Hand, Lightbulb, Trophy } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { toLocalDate, useContent, useProfileName, useProgress, useSettings, useShift, useToday } from '../../app/hooks.ts'
import { MoreButton } from '../../app/Layout.tsx'
import { SHIFT_TYPES, type ShiftType } from '../../data/types.ts'
import { showedUpDates, welcomeBack } from '../../domain/long-haul.ts'
import { medicalCountdown } from '../../domain/medical.ts'
import { findProgram, tipOfTheDay } from '../../domain/shift.ts'
import { comesFirst } from '../../domain/today-plan.ts'
import { formatDate, formatNumber } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { Card, RowLink, SectionTitle } from '../../ui/Card.tsx'
import { Lamp } from '../../ui/Lamp.tsx'
import { Disclaimer } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { ShiftIcon } from '../../ui/ShiftIcon.tsx'
import { DaySteps } from './DaySteps.tsx'
import { OneMoreCard, useOneMore } from './OneMore.tsx'
import { StandRow } from './StandRow.tsx'
import { TiredNow } from './TiredNow.tsx'
import { useDay } from './use-day.ts'

export function Today() {
  const { t, i18n } = useTranslation()
  const repo = useRepo()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const settings = useSettings()
  const shift = useShift(today)
  const name = useProfileName()
  const progress = useProgress(today)
  const day = useDay()
  const more = useOneMore()
  const [shiftOpen, setShiftOpen] = useState(false)
  const f = appSettings.features

  if (!settings || !shift || !day || more === undefined) {
    return (
      <Screen title={t('today.title')} subtitle={formatDate(today, i18n.language)} action={<MoreButton />}>
        <p role="status" className="text-muted">
          {t('common.loading')}
        </p>
      </Screen>
    )
  }

  const { plan } = day
  const program = findProgram(content.programs, settings.programId)
  const shiftName = (s: ShiftType) => content.shiftTips.shifts.find((x) => x.shift === s)?.name ?? s
  // One short line under the greeting, at most: a no-guilt welcome back, or a word on the very first day.
  const back = f.longHaul && progress ? welcomeBack(content.longHaul, showedUpDates(progress.ledger), today) : null
  const firstDay = settings.onboardedAt !== null && toLocalDate(new Date(settings.onboardedAt)) === today && plan.done === 0
  const onTop = comesFirst(more)
  const medical = medicalCountdown(content.medical, settings.medicalDueOn, today)

  return (
    <Screen title={t('today.title')} subtitle={formatDate(today, i18n.language)} action={<MoreButton />}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="min-w-0 truncate text-xl font-bold">{name ? t('today.greeting', { name }) : t('today.greetingNoName')}</p>
        <button type="button" aria-label={t('today.shiftChip', { shift: shiftName(shift) })} onClick={() => setShiftOpen(true)} className="flex min-h-12 shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 text-left active:bg-raised">
          <ShiftIcon shift={shift} className="size-5 shrink-0 text-brand" />
          <span className="font-bold">{shiftName(shift)}</span>
          <ChevronDown aria-hidden className="size-5 shrink-0 text-muted" />
        </button>
      </div>

      {back ? (
        <p className="mt-3 flex items-start gap-3 rounded-2xl border border-line bg-surface p-4">
          <Hand aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
          <span>
            <span className="block font-bold">{content.longHaul.welcomeBack.title}</span>
            <span className="block text-muted">{content.longHaul.welcomeBack.text}</span>
          </span>
        </p>
      ) : firstDay ? (
        <p className="mt-2 text-lg text-muted">{t('today.firstDay')}</p>
      ) : null}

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
        {medical.state === 'amber' || medical.state === 'red' || medical.state === 'overdue' ? (
          // The countdown stays on show until the driver puts in a new date. It cannot be put off.
          <RowLink
            icon={<Lamp light={medical.light} size="sm" />}
            title={medical.state === 'overdue' ? t('medical.overdueTitle') : medical.daysLeft === 0 ? t('medical.dueTodayTitle') : t('medical.dueIn', { count: medical.daysLeft ?? 0 })}
            text={medical.message}
            right={<ChevronRight aria-hidden className="size-6 text-muted" />}
            onClick={() => navigate('/medical')}
          />
        ) : null}
        {/* How the two goals are going: a light for each, and the way to Body check. It asks for nothing. */}
        {f.whereYouStand ? <StandRow /> : null}
        {progress ? (
          <button
            type="button"
            aria-label={t('today.progressChip', { days: progress.streak.length, points: progress.points })}
            onClick={() => void navigate('/progress')}
            className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left active:bg-raised"
          >
            <Trophy aria-hidden className="size-7 shrink-0 text-brand" />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{t('today.progressTitle')}</span>
              <span className="block text-sm text-muted">
                {progress.streak.length > 0 ? `${t('today.streakDays', { count: progress.streak.length })} · ` : ''}
                {t('today.pointsLine', { count: progress.points, points: formatNumber(progress.points, i18n.language, 0) })}
              </span>
            </span>
            <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
          </button>
        ) : null}
      </div>

      <Disclaimer />

      <Sheet title={t('today.shiftSheetTitle')} open={shiftOpen} onClose={() => setShiftOpen(false)}>
        <p className="mb-4 text-muted">{t('today.shiftSheetText')}</p>
        <div className="flex flex-col gap-3">
          {SHIFT_TYPES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={shift === s}
              onClick={() => {
                void repo.setShiftForDate(today, s)
                setShiftOpen(false)
              }}
              className={`flex min-h-16 w-full items-center gap-4 rounded-2xl border-2 px-4 text-left text-lg font-bold ${shift === s ? 'border-brand bg-brand/10' : 'border-line bg-surface'}`}
            >
              <ShiftIcon shift={s} className="size-7" />
              {shiftName(s)}
            </button>
          ))}
        </div>
        <Button
          variant="ghost"
          full
          className="mt-3"
          onClick={() => {
            setShiftOpen(false)
            navigate('/roster')
          }}
        >
          {t('today.editRoster')}
        </Button>
      </Sheet>
    </Screen>
  )
}
