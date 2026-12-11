/**
 * The week of a change: one small circle for each day, ticked when the habit was done.
 * A day that was not ticked is just an empty circle. The strip never marks a day as a miss.
 */
import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ChangeDay } from '../../domain/three-risks.ts'
import { dateFromLocal } from '../../lib/format.ts'

const LOOK = {
  done: 'border-brand bg-brand text-on-brand',
  today: 'border-brand',
  ahead: 'border-dashed border-line',
  open: 'border-line',
} as const

export function WeekStrip({ days }: { days: readonly ChangeDay[] }) {
  const { t, i18n } = useTranslation()
  const short = new Intl.DateTimeFormat(i18n.language, { weekday: 'narrow' })
  const long = new Intl.DateTimeFormat(i18n.language, { weekday: 'long' })
  return (
    <ol aria-label={t('change.weekLabel')} className="flex gap-1.5">
      {days.map((day) => {
        const date = dateFromLocal(day.date)
        const state = day.done ? 'done' : day.isToday ? 'today' : day.ahead ? 'ahead' : 'open'
        return (
          <li key={day.date} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span aria-hidden className={`text-xs font-bold ${day.isToday ? 'text-ink' : 'text-muted'}`}>
              {short.format(date)}
            </span>
            <span aria-hidden className={`flex size-8 items-center justify-center rounded-full border-2 ${LOOK[state]}`}>
              {day.done ? <Check className="size-5" strokeWidth={3} /> : null}
            </span>
            <span className="sr-only">{t(`change.day.${state}`, { day: long.format(date) })}</span>
          </li>
        )
      })}
    </ol>
  )
}
