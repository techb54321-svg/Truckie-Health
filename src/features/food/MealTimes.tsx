/**
 * "Meal times" for today's shift: when to eat, in three lines. It opens with one tap.
 * The meal plans are in health-content/shift-tips.ts.
 */
import { ChevronDown, ChevronUp, Utensils } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useContent, useShift, useToday } from '../../app/hooks.ts'

export function MealTimes() {
  const { t } = useTranslation()
  const content = useContent()
  const shift = useShift(useToday())
  const [open, setOpen] = useState(false)
  if (!shift) return null
  const block = content.shiftTips.shifts.find((s) => s.shift === shift) ?? content.shiftTips.shifts[0]
  return (
    <div className="mb-3 rounded-2xl border border-line bg-surface px-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen((was) => !was)} className="flex min-h-14 w-full items-center gap-3 text-left font-bold">
        <Utensils aria-hidden className="size-6 shrink-0 text-brand" />
        <span className="min-w-0 flex-1">{t('today.mealsTitle', { shift: block.name })}</span>
        {open ? <ChevronUp aria-hidden className="size-6 shrink-0 text-muted" /> : <ChevronDown aria-hidden className="size-6 shrink-0 text-muted" />}
      </button>
      {open ? (
        <ul className="flex flex-col gap-3 pb-4">
          {block.mealPlan.map((meal) => (
            <li key={meal.when}>
              <span className="block text-sm font-bold text-muted">{meal.when}</span>
              <span className="block">{meal.what}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
