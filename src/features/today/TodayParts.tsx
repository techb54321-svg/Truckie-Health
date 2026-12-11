/**
 * The parts both versions of the Today screen share: the frame with the greeting and the
 * shift chip, the short line under the greeting, the driver medical row and the progress row.
 */
import { ChevronDown, ChevronRight, Hand, Trophy } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useProfileName, useProgress, useSettings, useShift, useToday } from '../../app/hooks.ts'
import { MoreButton } from '../../app/Layout.tsx'
import { SHIFT_TYPES, type ShiftType } from '../../data/types.ts'
import { showedUpDates, welcomeBack } from '../../domain/long-haul.ts'
import { medicalCountdown } from '../../domain/medical.ts'
import { formatDate, formatNumber } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { RowLink } from '../../ui/Card.tsx'
import { Lamp } from '../../ui/Lamp.tsx'
import { Disclaimer } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { ShiftIcon } from '../../ui/ShiftIcon.tsx'

/**
 * The frame of the Today screen: the title bar, the greeting, and the chip that says what
 * kind of shift today is. "ready" is false while the phone's store is still being read.
 */
export function TodayFrame({ ready, children }: { ready: boolean; children?: ReactNode }) {
  const { t, i18n } = useTranslation()
  const repo = useRepo()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const shift = useShift(today)
  const name = useProfileName()
  const [shiftOpen, setShiftOpen] = useState(false)

  if (!ready || !shift) {
    return (
      <Screen title={t('today.title')} subtitle={formatDate(today, i18n.language)} action={<MoreButton />}>
        <p role="status" className="text-muted">
          {t('common.loading')}
        </p>
      </Screen>
    )
  }

  const shiftName = (s: ShiftType) => content.shiftTips.shifts.find((x) => x.shift === s)?.name ?? s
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

      {children}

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

/**
 * One short line under the greeting, at most: a no-guilt welcome back after a few days away,
 * or a word on the very first day ("firstDay", when the screen has one to say).
 */
export function WelcomeNote({ firstDay }: { firstDay: string | null }) {
  const content = useContent()
  const today = useToday()
  const progress = useProgress(today)
  const back = appSettings.features.longHaul && progress ? welcomeBack(content.longHaul, showedUpDates(progress.ledger), today) : null
  if (back) {
    return (
      <p className="mt-3 flex items-start gap-3 rounded-2xl border border-line bg-surface p-4">
        <Hand aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
        <span>
          <span className="block font-bold">{content.longHaul.welcomeBack.title}</span>
          <span className="block text-muted">{content.longHaul.welcomeBack.text}</span>
        </span>
      </p>
    )
  }
  return firstDay ? <p className="mt-2 text-lg text-muted">{firstDay}</p> : null
}

/** The driver medical countdown, once the medical is close. It stays on show until the driver puts in a new date. It cannot be put off. */
export function MedicalRow() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const settings = useSettings()
  if (!settings) return null
  const medical = medicalCountdown(content.medical, settings.medicalDueOn, today)
  if (medical.state !== 'amber' && medical.state !== 'red' && medical.state !== 'overdue') return null
  return (
    <RowLink
      icon={<Lamp light={medical.light} size="sm" />}
      title={medical.state === 'overdue' ? t('medical.overdueTitle') : medical.daysLeft === 0 ? t('medical.dueTodayTitle') : t('medical.dueIn', { count: medical.daysLeft ?? 0 })}
      text={medical.message}
      right={<ChevronRight aria-hidden className="size-6 text-muted" />}
      onClick={() => navigate('/medical')}
    />
  )
}

/** Streak and points in one row, and the way to the Progress screen. */
export function ProgressRow() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const today = useToday()
  const progress = useProgress(today)
  if (!progress) return null
  return (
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
  )
}
