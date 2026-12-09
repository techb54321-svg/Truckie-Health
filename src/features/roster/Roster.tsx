/** Roster: the driver's usual week. Tasks, meal timing and sleep tips follow it. */
import { useTranslation } from 'react-i18next'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useSettings, useToday } from '../../app/hooks.ts'
import { SHIFT_TYPES, type ShiftType } from '../../data/types.ts'
import { addDays, weekdayIndex } from '../../domain/dates.ts'
import { DEFAULT_ROSTER } from '../../domain/shift.ts'
import { formatDate } from '../../lib/format.ts'
import { Screen } from '../../ui/Screen.tsx'
import { ShiftIcon } from '../../ui/ShiftIcon.tsx'

export function Roster() {
  const { t, i18n } = useTranslation()
  const repo = useRepo()
  const content = useContent()
  const today = useToday()
  const settings = useSettings()

  if (!settings) return <Screen title={t('roster.title')} back="/more">{null}</Screen>

  const pattern = settings.roster.pattern.length === 7 ? settings.roster.pattern : DEFAULT_ROSTER.pattern
  const monday = addDays(today, -weekdayIndex(today))
  const shiftName = (s: ShiftType) => content.shiftTips.shifts.find((x) => x.shift === s)?.name ?? s
  const setDay = (index: number, shift: ShiftType) => {
    const next = [...pattern]
    next[index] = shift
    void repo.saveSettings({ roster: { pattern: next } })
  }

  return (
    <Screen title={t('roster.title')} back="/more">
      <p className="mb-4 text-muted">{t('roster.text')}</p>
      <ul className="flex flex-col gap-3">
        {pattern.map((shift, index) => {
          const dayName = formatDate(addDays(monday, index), i18n.language, { weekday: 'long' })
          return (
            <li key={index} className="rounded-2xl border border-line bg-surface p-3">
              <p className="mb-2 font-bold">{dayName}</p>
              <div role="radiogroup" aria-label={dayName} className="grid grid-cols-4 gap-2">
                {SHIFT_TYPES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={shift === s}
                    onClick={() => setDay(index, s)}
                    className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border-2 px-1 py-2 text-center text-xs font-bold ${shift === s ? 'border-brand bg-brand text-on-brand' : 'border-line bg-raised'}`}
                  >
                    <ShiftIcon shift={s} className="size-6" />
                    <span>{shiftName(s)}</span>
                  </button>
                ))}
              </div>
            </li>
          )
        })}
      </ul>
      <p className="mt-4 text-sm text-muted">{t('roster.todayNote')}</p>
    </Screen>
  )
}
