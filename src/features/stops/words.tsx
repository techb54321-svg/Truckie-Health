/** How stops are named, pictured and described, shared by the map card, the list and the details sheet. */
import { Droplet, Moon, Utensils, type LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { LonLat } from '../../domain/geo.ts'
import type { Stop, StopKind } from '../../domain/map-files.ts'
import { roundDistance, type NearStop } from '../../domain/stops.ts'
import { formatNumber } from '../../lib/format.ts'

/** Where "closest" is measured from: the driver's phone, or a town they searched for. */
export type Origin = { from: 'me'; at: LonLat } | { from: 'town'; at: LonLat; name: string }

const ICONS: Record<StopKind, LucideIcon> = { rest: Moon, services: Utensils, fuel: Droplet }
/** The same shapes as the pins on the map: a circle, a square and a diamond. */
const SHAPES: Record<StopKind, string> = {
  rest: 'inset-[6%] rounded-full bg-pin-rest',
  services: 'inset-[8%] rounded-[28%] bg-pin-services',
  fuel: 'inset-[16%] rotate-45 rounded-[18%] bg-pin-fuel',
}

/** The picture for a kind of stop. Shape and symbol tell the kinds apart, not colour alone. */
export function KindBadge({ kind, className = 'size-11' }: { kind: StopKind; className?: string }) {
  const Icon = ICONS[kind]
  return (
    <span aria-hidden className={`relative flex shrink-0 items-center justify-center ${className}`}>
      <span className={`absolute ${SHAPES[kind]}`} />
      <Icon className="relative size-[46%] text-on-light" strokeWidth={2.5} />
    </span>
  )
}

export function useStopWords() {
  const { t, i18n } = useTranslation()
  return useMemo(() => {
    const distance = (km: number) => {
      const d = roundDistance(km)
      return t(d.measuredIn === 'km' ? 'stops.km' : 'stops.m', { value: formatNumber(d.value, i18n.language) })
    }
    return {
      /** "Marulan Truck Stop", or the brand on the sign, or just "Rest area". */
      name: (stop: Stop) => stop.name ?? stop.brand ?? t(`stops.kind.${stop.kind}`),
      kind: (kind: StopKind) => t(`stops.kind.${kind}`),
      /** "Rest area · Hume Highway". The kind is left off when it is already the name. */
      line: (stop: Stop) => [stop.name || stop.brand ? t(`stops.kind.${stop.kind}`) : null, stop.road ?? null].filter(Boolean).join(' · '),
      /** "9 km south of Gulgong". Left out when the line under it measures from that same town, so nothing is said twice. */
      place: (stop: Stop, measuredFrom?: Origin | null) => {
        if (!stop.near) return null
        if (measuredFrom?.from === 'town' && measuredFrom.name === stop.near.town) return null
        if (stop.near.km < 1) return t('stops.inTown', { town: stop.near.town })
        return t('stops.nearTown', { distance: distance(stop.near.km), way: t(`stops.way.${stop.near.way}`), town: stop.near.town })
      },
      /** "12 km north of you" */
      from: (near: NearStop, origin: Origin) => {
        const fill = { distance: distance(near.km), way: t(`stops.way.${near.way}`) }
        return origin.from === 'me' ? t('stops.fromYou', fill) : t('stops.nearTown', { ...fill, town: origin.name })
      },
      /** "Closest to you" */
      closestTo: (origin: Origin) => (origin.from === 'me' ? t('stops.closestToYou') : t('stops.closestToTown', { town: origin.name })),
    }
  }, [t, i18n.language])
}
