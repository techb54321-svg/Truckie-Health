/**
 * A dashboard warning light: green, amber or red, or switched off when there is nothing to show.
 * Each light also has its own shape inside (tick, triangle, octagon) and always sits next to
 * words, so it never relies on colour alone.
 */
import { Check, Minus, OctagonAlert, TriangleAlert } from 'lucide-react'
import type { Light } from '../../health-content/schema.ts'

const STYLES: Record<Light | 'none', string> = {
  green: 'bg-go text-go lamp',
  amber: 'bg-caution text-caution lamp',
  red: 'bg-stop text-stop lamp',
  none: 'bg-raised text-none lamp-off border border-line',
}

const SIZES = { sm: 'size-7', md: 'size-10', lg: 'size-14' } as const
const ICON_SIZES = { sm: 'size-4', md: 'size-6', lg: 'size-8' } as const

export function Lamp({ light, size = 'md' }: { light: Light | null; size?: keyof typeof SIZES }) {
  const key = light ?? 'none'
  const Icon = key === 'green' ? Check : key === 'amber' ? TriangleAlert : key === 'red' ? OctagonAlert : Minus
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full ${SIZES[size]} ${STYLES[key]}`}>
      <Icon className={`${ICON_SIZES[size]} ${key === 'none' ? 'text-none' : 'text-on-light'}`} strokeWidth={3} />
    </span>
  )
}

const DOT: Record<Light, string> = { green: 'bg-go', amber: 'bg-caution', red: 'bg-stop' }

/** A small plain dot for lists (always shown beside a word label). */
export function Dot({ light }: { light: Light }) {
  return <span aria-hidden className={`inline-block size-3 shrink-0 rounded-full ${DOT[light]}`} />
}
