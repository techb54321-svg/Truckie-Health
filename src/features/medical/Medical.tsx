/** Driver medical reminder: a countdown to the next commercial driver medical, and a get-ready checklist. */
import { CalendarDays, Check, Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useSettings, useToday } from '../../app/hooks.ts'
import { isLocalDate } from '../../domain/dates.ts'
import { checklistProgress, medicalCountdown } from '../../domain/medical.ts'
import { formatDate } from '../../lib/format.ts'
import { Card, SectionTitle } from '../../ui/Card.tsx'
import { ProgressBar } from '../../ui/Controls.tsx'
import { Lamp } from '../../ui/Lamp.tsx'
import { Disclaimer } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'

export function Medical() {
  const { t, i18n } = useTranslation()
  const repo = useRepo()
  const content = useContent()
  const today = useToday()
  const settings = useSettings()

  if (!settings) return <Screen title={t('medical.title')} back="/more">{null}</Screen>

  const countdown = medicalCountdown(content.medical, settings.medicalDueOn, today)
  const progress = checklistProgress(content.medical, settings.medicalChecklist)
  const days = countdown.daysLeft ?? 0

  return (
    <Screen title={t('medical.title')} back="/more">
      <Card className="flex items-center gap-4">
        <Lamp light={countdown.light} size="lg" />
        <div className="min-w-0 flex-1">
          {countdown.state === 'notSet' ? (
            <p className="text-xl font-bold">{t('medical.noDate')}</p>
          ) : (
            <>
              <p className="text-4xl font-bold">{countdown.state === 'overdue' ? t('medical.overdueBy', { count: Math.abs(days) }) : days === 0 ? t('medical.dueToday') : t('medical.daysLeft', { count: days })}</p>
              <p className="text-sm text-muted">{settings.medicalDueOn ? t('medical.dueOn', { date: formatDate(settings.medicalDueOn, i18n.language, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }) : null}</p>
            </>
          )}
          <p className="mt-1 font-bold">{countdown.message}</p>
        </div>
      </Card>

      <Card className="mt-3">
        <label htmlFor="medical-due" className="mb-2 flex items-center gap-2 font-bold">
          <CalendarDays aria-hidden className="size-6 text-brand" />
          {t('medical.dateLabel')}
        </label>
        <input
          id="medical-due"
          type="date"
          value={settings.medicalDueOn ?? ''}
          onChange={(e) => {
            const value = e.target.value
            if (value === '') void repo.saveSettings({ medicalDueOn: null })
            else if (isLocalDate(value)) void repo.saveSettings({ medicalDueOn: value })
          }}
          className="min-h-14 w-full rounded-2xl border border-line bg-raised px-4 text-lg outline-none focus:border-brand"
        />
        <p className="mt-2 text-sm text-muted">{content.medical.about}</p>
      </Card>

      <SectionTitle action={<span className="text-sm text-muted">{t('medical.checklistCount', { done: progress.done, total: progress.total })}</span>}>{t('medical.checklistTitle')}</SectionTitle>
      <ProgressBar value={progress.total === 0 ? 0 : progress.done / progress.total} label={t('medical.checklistCount', { done: progress.done, total: progress.total })} />
      <ul className="mt-3 flex flex-col gap-3">
        {content.medical.checklist.map((item) => {
          const done = settings.medicalChecklist.includes(item.id)
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={done}
                onClick={() => void repo.toggleMedicalItem(item.id)}
                className={`flex min-h-16 w-full items-center gap-4 rounded-2xl border-2 p-4 text-left ${done ? 'border-brand bg-brand/10' : 'border-line bg-surface'}`}
              >
                <span aria-hidden className={`flex size-10 shrink-0 items-center justify-center rounded-full border-2 ${done ? 'border-brand bg-brand text-on-brand' : 'border-line'}`}>
                  {done ? <Check className="size-6" strokeWidth={3} /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{item.text}</span>
                  {item.detail ? <span className="block text-sm text-muted">{item.detail}</span> : null}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {progress.complete ? <p className="mt-3 font-bold text-brand">{t('medical.allReady')}</p> : null}
      <p className="mt-6 flex items-start gap-2 text-sm text-muted">
        <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
        {t('medical.separate')}
      </p>
      <Disclaimer />
    </Screen>
  )
}
