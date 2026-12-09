import { Armchair, Moon, Route, Sun, type LucideIcon } from 'lucide-react'
import type { ShiftType } from '../data/types.ts'

const ICONS: Record<ShiftType, LucideIcon> = { day: Sun, night: Moon, longhaul: Route, off: Armchair }

export function ShiftIcon({ shift, className = 'size-6' }: { shift: ShiftType; className?: string }) {
  const Icon = ICONS[shift]
  return <Icon aria-hidden className={`${className} shrink-0`} />
}
