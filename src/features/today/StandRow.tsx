/**
 * "Where you stand" on the Today screen: one quiet row with a light for each goal
 * (Sleep, Diabetes risk and Blood pressure). Tapping it opens Body check, where every number has its own light.
 * Used by the classic Today screen (TodayClassic.tsx); the three-lights Today shows the lights in full instead.
 *
 * It asks for nothing and has no button of its own. Each light is the worst light of the
 * numbers in its group (see health-content/front-door.ts). It is not a score.
 */
import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useContent } from '../../app/hooks.ts'
import { Lamp } from '../../ui/Lamp.tsx'
import { useStand } from '../body/use-stand.ts'

export function StandRow() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { frontDoor } = useContent()
  const stand = useStand()
  if (!stand) return null
  return (
    <button type="button" onClick={() => void navigate('/body')} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left active:bg-raised">
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{frontDoor.report.title}</span>
        {stand.goals.map(({ goal, now }) => (
          <span key={goal.id} className="mt-2 flex items-center gap-2">
            <Lamp light={now.light} size="sm" />
            <span className="min-w-0 flex-1 leading-snug">
              <span className="font-bold">{goal.name}</span> · {t(`body.light.${now.light ?? 'none'}`)}
              {/* A light can come from only some of the numbers in its group, so say how many are still to do. */}
              {now.light && now.missing > 0 ? <span className="text-muted"> · {t('today.stand.missing', { count: now.missing })}</span> : null}
            </span>
          </span>
        ))}
      </span>
      <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
    </button>
  )
}
