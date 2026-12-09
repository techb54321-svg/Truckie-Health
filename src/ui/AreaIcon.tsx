import { Brain, Footprints, Moon, Stethoscope, Utensils, type LucideIcon } from 'lucide-react'
import type { AreaId } from '../../app.settings.ts'

const ICONS: Record<AreaId, LucideIcon> = { eat: Utensils, move: Footprints, sleep: Moon, mind: Brain, checkups: Stethoscope }

/** Each area's accent colour (set in app.settings.ts). Written out in full so the styles get built. */
export const AREA_TEXT: Record<AreaId, string> = {
  eat: 'text-area-eat',
  move: 'text-area-move',
  sleep: 'text-area-sleep',
  mind: 'text-area-mind',
  checkups: 'text-area-checkups',
}

export function AreaIcon({ area, className = 'size-6' }: { area: AreaId; className?: string }) {
  const Icon = ICONS[area]
  return <Icon aria-hidden className={`${className} ${AREA_TEXT[area]} shrink-0`} />
}
