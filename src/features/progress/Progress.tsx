/** Progress: points, level, streak and trophies. All of it is for taking part, never for health results. */
import { Check, Flame, Gift, Star, Trophy, Truck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { appSettings } from '../../../app.settings.ts'
import { useContent, useProgress, useSettings, useToday } from '../../app/hooks.ts'
import { lastDays, type LocalDate } from '../../domain/dates.ts'
import { checklistProgress } from '../../domain/medical.ts'
import { activeDatesFromLedger, pointsRules, totalPoints } from '../../domain/points.ts'
import { trophiesNow, trophyStats } from '../../domain/trophies.ts'
import { formatDate, formatNumber } from '../../lib/format.ts'
import { Card, SectionTitle } from '../../ui/Card.tsx'
import { ProgressBar } from '../../ui/Controls.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { LapCard } from '../lap/LapCard.tsx'

export function Progress() {
  const { t, i18n } = useTranslation()
  const content = useContent()
  const today = useToday()
  const settings = useSettings()
  const progress = useProgress(today)

  if (!progress || !settings) return <Screen title={t('progress.title')} back="/more">{null}</Screen>

  const { points, level, streak, ledger } = progress
  const week = lastDays(today, 7)
  const active = new Set(activeDatesFromLedger(ledger))
  const weekPoints = totalPoints(ledger.filter((a) => week.includes(a.localDate)))
  const trophies = trophiesNow(trophyStats(ledger, { medicalReady: checklistProgress(content.medical, settings.medicalChecklist).complete })).filter((x) => !x.feature || appSettings.features[x.feature])
  const earnedCount = trophies.filter((x) => x.earned).length
  // Latest points: one line for each kind of thing on each day ("Daily check-in ×5"), newest day first.
  const grouped = new Map<string, { date: LocalDate; kind: string; count: number; points: number }>()
  for (const award of ledger) {
    const key = `${award.localDate}:${award.kind}`
    const row = grouped.get(key) ?? { date: award.localDate, kind: award.kind, count: 0, points: 0 }
    row.count += 1
    row.points += award.points
    grouped.set(key, row)
  }
  const recent = [...grouped.values()].sort((a, b) => (a.date === b.date ? b.points - a.points : b.date.localeCompare(a.date))).slice(0, 8)
  const n = (value: number) => formatNumber(value, i18n.language, 0)
  const rules = pointsRules

  return (
    <Screen title={t('progress.title')} back="/more">
      <Card>
        <div className="flex items-center gap-4">
          <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-brand text-on-brand">
            <Truck aria-hidden className="size-9" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted">{t('progress.levelLabel', { number: level.index + 1 })}</p>
            <p className="text-2xl font-bold">{t(`levels.${level.id}`)}</p>
          </div>
        </div>
        <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
          <Star aria-hidden className="size-6 shrink-0 self-center fill-brand text-brand" />
          <span className="text-3xl font-bold tabular-nums">{n(points)}</span>
          <span className="text-muted">{t('progress.points')}</span>
        </p>
        <div className="mt-3">
          <ProgressBar value={level.progress} label={t('progress.levelProgress')} />
          <p className="mt-2 text-sm text-muted">{level.next ? t('progress.toNext', { points: n(level.pointsToNext), level: t(`levels.${level.next.id}`) }) : t('progress.topLevel')}</p>
        </div>
      </Card>

      {appSettings.features.lapOfAustralia ? (
        <div className="mt-3">
          <LapCard />
        </div>
      ) : null}

      <SectionTitle>{t('progress.streakTitle')}</SectionTitle>
      <Card>
        <div className="flex items-center gap-4">
          <Flame aria-hidden className="size-12 shrink-0 text-brand" />
          <div className="min-w-0 flex-1">
            <p className="text-2xl font-bold">{t('progress.streakDays', { count: streak.length })}</p>
            <p className="text-sm text-muted">{t('progress.longest', { count: streak.longest })}</p>
          </div>
        </div>
        <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label={t('progress.last7')}>
          {week.map((date) => {
            const on = active.has(date)
            return (
              <li key={date} className="flex flex-col items-center gap-1">
                <span className="text-xs text-muted">{formatDate(date, i18n.language, { weekday: 'short' })}</span>
                <span className={`flex aspect-square w-full max-w-10 items-center justify-center rounded-full border-2 ${on ? 'border-brand bg-brand text-on-brand' : 'border-line'}`}>
                  {on ? <Check aria-hidden className="size-5" strokeWidth={3} /> : null}
                </span>
                <span className="sr-only">{on ? t('progress.dayOn') : t('progress.dayOff')}</span>
              </li>
            )
          })}
        </ol>
        <p className="mt-4 text-sm text-muted">
          {streak.usingRestDay ? t('progress.restDayUsed') : streak.length > 0 && !streak.doneToday ? t('progress.keepAlive') : t('progress.restDayNote')}
        </p>
        {streak.nextMilestone ? <p className="mt-1 text-sm text-muted">{t('progress.nextBonus', { days: streak.nextMilestone.days, points: streak.nextMilestone.points })}</p> : null}
      </Card>

      <SectionTitle action={<span className="text-sm text-muted">{t('progress.trophyCount', { earned: earnedCount, total: trophies.length })}</span>}>{t('progress.trophiesTitle')}</SectionTitle>
      <ul className="grid grid-cols-2 gap-3">
        {trophies.map((trophy) => (
          <li key={trophy.id} className={`flex flex-col gap-2 rounded-2xl border p-3 ${trophy.earned ? 'border-brand bg-brand/10' : 'border-line bg-surface'}`}>
            <Trophy aria-hidden className={`size-8 ${trophy.earned ? 'fill-brand/30 text-brand' : 'text-muted'}`} />
            <span className="font-bold">{t(`trophies.${trophy.id}.name`)}</span>
            <span className="text-sm text-muted">{t(`trophies.${trophy.id}.how`)}</span>
            <span className="mt-auto text-sm font-bold">{trophy.earned ? t('progress.earned') : t('progress.soFar', { value: trophy.value, goal: trophy.goal })}</span>
          </li>
        ))}
      </ul>

      <SectionTitle>{t('progress.howTitle')}</SectionTitle>
      <Card>
        <p className="font-bold">{t('points.principle')}</p>
        <ul className="mt-3 list-disc space-y-1 pl-6 text-muted">
          <li>{t('points.rules.checkin', { points: rules.awards.checkin })}</li>
          <li>{t('points.rules.checkinAll', { points: rules.awards.checkinAll })}</li>
          <li>{t('points.rules.task', { points: rules.awards.task })}</li>
          <li>{t('points.rules.routine', { points: rules.awards.routine, max: rules.caps.routinesPerDay })}</li>
          <li>{t('points.rules.habit', { points: rules.awards.habit, max: rules.caps.habitsPerDay })}</li>
          <li>{t('points.rules.body', { points: rules.awards.body })}</li>
          <li>{t('points.rules.ausdrisk', { points: rules.awards.ausdrisk })}</li>
          {appSettings.features.snoreCheck ? <li>{t('points.rules.snoreCheck', { points: rules.awards.snoreCheck })}</li> : null}
          <li>{t('points.rules.streak', { days: rules.streak.milestones.map((m) => m.days).join(', ') })}</li>
        </ul>
        <p className="mt-3 text-sm text-muted">{t('progress.weekPoints', { points: n(weekPoints) })}</p>
      </Card>

      <SectionTitle>{t('progress.recentTitle')}</SectionTitle>
      {recent.length === 0 ? (
        <p className="text-muted">{t('progress.noPoints')}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
          {recent.map((row) => (
            <li key={`${row.date}:${row.kind}`} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block font-bold">
                  {t(`points.kind.${row.kind}`)}
                  {row.count > 1 ? <span className="font-normal text-muted"> {t('progress.times', { count: row.count })}</span> : null}
                </span>
                <span className="block text-sm text-muted">{formatDate(row.date, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
              </span>
              <span className="shrink-0 font-bold tabular-nums">{t('progress.plusPoints', { points: row.points })}</span>
            </li>
          ))}
        </ul>
      )}

      <Card className="mt-6 flex items-start gap-3">
        <Gift aria-hidden className="mt-0.5 size-6 shrink-0 text-muted" />
        <p className="text-muted">{t('progress.rewardsSoon')}</p>
      </Card>
    </Screen>
  )
}
