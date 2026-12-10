/**
 * "Where you stand" on the Today screen: one light for Sleep and one for Waist and heart.
 *
 * Each light is the worst light of the numbers in its group (see health-content/front-door.ts).
 * It is not a score. Tapping a tile opens Body check, where every number has its own light.
 */
import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useContent } from '../../app/hooks.ts'
import { SectionTitle } from '../../ui/Card.tsx'
import { Lamp } from '../../ui/Lamp.tsx'
import { useStand } from '../body/use-stand.ts'

export function StandTiles() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { frontDoor } = useContent()
  const stand = useStand()
  if (!stand) return null
  return (
    <>
      <SectionTitle>{frontDoor.report.title}</SectionTitle>
      <div className="grid grid-cols-2 gap-3">
        {stand.goals.map(({ goal, now }) => (
          <button key={goal.id} type="button" onClick={() => void navigate('/body')} className="flex min-h-28 min-w-0 flex-col rounded-2xl border border-line bg-surface p-3 text-left active:bg-raised">
            <span className="flex w-full items-start justify-between gap-2">
              <Lamp light={now.light} size="md" />
              <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
            </span>
            <span className="mt-2 block text-sm font-bold text-muted">{goal.name}</span>
            <span className="block text-lg font-bold leading-tight">{t(`body.light.${now.light ?? 'none'}`)}</span>
            {goal.id === 'sleep' && stand.sleepHours ? <span className="block text-sm text-muted">{t('today.stand.averaging', { count: Number(stand.sleepHours), hours: stand.sleepHours })}</span> : null}
            {now.missing > 0 ? <span className="block text-sm text-muted">{t('today.stand.missing', { count: now.missing })}</span> : null}
          </button>
        ))}
      </div>
    </>
  )
}
