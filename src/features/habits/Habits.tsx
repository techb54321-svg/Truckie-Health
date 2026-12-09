/** Habits: pick up to five small habits and tick them off each day. */
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Flame, ListChecks } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useToday } from '../../app/hooks.ts'
import { habitStreak } from '../../domain/habits.ts'
import { pointsRules } from '../../domain/points.ts'
import { AreaIcon } from '../../ui/AreaIcon.tsx'
import { Button } from '../../ui/Button.tsx'
import { Toggle } from '../../ui/Controls.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'

export function Habits() {
  const { t } = useTranslation()
  const repo = useRepo()
  const content = useContent()
  const today = useToday()
  const { showAwards } = useToast()
  const [choosing, setChoosing] = useState(false)
  const rows = useLiveQuery(() => repo.db.habits.toArray(), [repo])
  const logs = useLiveQuery(() => repo.db.habitLogs.toArray(), [repo])

  const max = content.habits.maxActive
  const isActive = (key: string) => (rows ?? []).some((r) => r.habitKey === key && r.active)
  const active = content.habits.items.filter((h) => isActive(h.key))
  const doneToday = (key: string) => (logs ?? []).some((l) => l.habitKey === key && l.localDate === today && l.done)
  const full = active.length >= max

  return (
    <Screen
      title={t('habits.title')}
      back="/more"
      footer={
        <Button variant="secondary" size="lg" full icon={<ListChecks aria-hidden className="size-6" />} onClick={() => setChoosing(true)}>
          {t('habits.choose')}
        </Button>
      }
    >
      {rows && active.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-10 text-center">
          <ListChecks aria-hidden className="size-16 text-muted" />
          <p className="text-xl font-bold">{t('habits.emptyTitle')}</p>
          <p className="text-muted">{t('habits.emptyText', { max })}</p>
          <Button size="xl" onClick={() => setChoosing(true)}>
            {t('habits.choose')}
          </Button>
        </div>
      ) : (
        <>
          <p className="mb-3 text-muted">{t('habits.hint')}</p>
          <ul className="flex flex-col gap-3">
            {active.map((habit) => {
              const done = doneToday(habit.key)
              const streak = habitStreak(logs ?? [], habit.key, today)
              return (
                <li key={habit.key}>
                  <button
                    type="button"
                    aria-pressed={done}
                    onClick={() => void repo.setHabitDone(habit.key, !done).then(showAwards)}
                    className={`flex min-h-20 w-full items-center gap-4 rounded-2xl border-2 p-4 text-left ${done ? 'border-brand bg-brand/10' : 'border-line bg-surface'}`}
                  >
                    <span aria-hidden className={`flex size-11 shrink-0 items-center justify-center rounded-full border-2 ${done ? 'border-brand bg-brand text-on-brand' : 'border-line'}`}>
                      {done ? <Check className="size-7" strokeWidth={3} /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-lg font-bold">{habit.name}</span>
                      <span className="mt-1 flex items-center gap-3 text-sm text-muted">
                        <span className="flex items-center gap-1">
                          <AreaIcon area={habit.area} className="size-4" />
                          {content.areas.items.find((a) => a.id === habit.area)?.name}
                        </span>
                        {streak > 1 ? (
                          <span className="flex items-center gap-1">
                            <Flame aria-hidden className="size-4 text-brand" />
                            {t('habits.streak', { count: streak })}
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="mt-4 text-sm text-muted">{t('habits.pointsNote', { points: pointsRules.awards.habit, max: pointsRules.caps.habitsPerDay })}</p>
        </>
      )}

      <Sheet title={t('habits.choose')} open={choosing} onClose={() => setChoosing(false)}>
        <p className="mb-4 text-muted">{t('habits.chooseHint', { max, count: active.length })}</p>
        {content.areas.items.map((area) => (
          <section key={area.id} className="mb-5">
            <h3 className="mb-3 flex items-center gap-2 text-lg font-bold">
              <AreaIcon area={area.id} />
              {area.name}
            </h3>
            <div className="flex flex-col gap-4">
              {content.habits.items
                .filter((h) => h.area === area.id)
                .map((h) => (
                  <Toggle key={h.key} label={h.name} checked={isActive(h.key)} disabled={full && !isActive(h.key)} onChange={(next) => void repo.setHabitActive(h.key, next)} />
                ))}
            </div>
          </section>
        ))}
        <Button size="lg" full onClick={() => setChoosing(false)}>
          {t('common.done')}
        </Button>
      </Sheet>
    </Screen>
  )
}
