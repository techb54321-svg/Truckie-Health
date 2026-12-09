/**
 * A small picture of Australia with the lap drawn on it: the road already driven, the road
 * still to go, and the truck. It is drawn from the lap file that ships with the app.
 */
import { Truck } from 'lucide-react'
import { useMemo } from 'react'
import { lineUpTo, pointAlongLine, unpackLine, type LonLat } from '../../domain/geo.ts'
import type { LapFile } from '../../domain/map-files.ts'
import { AUSTRALIA_BOX } from '../../domain/stops.ts'

const WIDTH = 1000
// Lines of longitude are closer together away from the equator. This keeps the country its real shape.
const SQUEEZE = Math.cos((((AUSTRALIA_BOX.south + AUSTRALIA_BOX.north) / 2) * Math.PI) / 180)
const SCALE = WIDTH / ((AUSTRALIA_BOX.east - AUSTRALIA_BOX.west) * SQUEEZE)
const HEIGHT = Math.round((AUSTRALIA_BOX.north - AUSTRALIA_BOX.south) * SCALE)

const x = (lon: number) => (lon - AUSTRALIA_BOX.west) * SQUEEZE * SCALE
const y = (lat: number) => (AUSTRALIA_BOX.north - lat) * SCALE
const path = (points: readonly LonLat[], close = false) => (points.length === 0 ? '' : `M${points.map((p) => `${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join('L')}${close ? 'Z' : ''}`)

export interface LapPictureProps {
  lap: LapFile
  /** How far round the lap the truck is: 0 to 1. */
  share: number
  /** Said by screen readers in place of the picture. Leave it out where the words beside the picture already say it. */
  label?: string
  /** Name the capital cities. Left off on the small picture, where there is no room. */
  names?: boolean
  className?: string
}

export function LapPicture({ lap, share, label, names = false, className = '' }: LapPictureProps) {
  const drawn = useMemo(() => {
    const line = unpackLine(lap.line)
    return { line, land: lap.land.map((ring) => path(unpackLine(ring), true)).join(''), road: path(line) }
  }, [lap])
  const driven = useMemo(() => path(lineUpTo(drawn.line, share)), [drawn, share])
  const truck = useMemo(() => pointAlongLine(drawn.line, share)?.point ?? null, [drawn, share])

  return (
    <div className={`relative ${className}`}>
      <svg {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block h-auto w-full">
        <path d={drawn.land} style={{ fillRule: 'evenodd', fill: 'var(--c-raised)', stroke: 'var(--c-border)', strokeWidth: 3 }} />
        <path d={drawn.road} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2 12" style={{ stroke: 'var(--c-muted)', strokeWidth: 5 }} />
        <path d={driven} fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: 'var(--c-brand)', strokeWidth: 12 }} />
        {lap.towns
          .filter((town) => town.capital)
          .map((town) => {
            // The name goes on the inland side of the dot, clear of the coast road.
            const side = town.at[0] > 141 ? -1 : town.at[0] < 120 ? 1 : 0
            return (
              <g key={town.name}>
                <circle cx={x(town.at[0])} cy={y(town.at[1])} r={9} style={{ fill: 'var(--c-bg)', stroke: 'var(--c-text)', strokeWidth: 4 }} />
                {names ? (
                  <text
                    x={x(town.at[0]) + side * 20}
                    y={y(town.at[1]) + (side === 0 ? 42 : 11)}
                    textAnchor={side < 0 ? 'end' : side > 0 ? 'start' : 'middle'}
                    style={{ fill: 'var(--c-text)', fontSize: 32, fontWeight: 700, paintOrder: 'stroke', stroke: 'var(--c-raised)', strokeWidth: 7 }}
                  >
                    {town.name}
                  </text>
                ) : null}
              </g>
            )
          })}
      </svg>
      {truck ? (
        <span
          aria-hidden
          className="absolute flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-surface bg-brand text-on-brand shadow-lg"
          style={{ left: `${(x(truck[0]) / WIDTH) * 100}%`, top: `${(y(truck[1]) / HEIGHT) * 100}%` }}
        >
          <Truck className="size-4.5" strokeWidth={2.5} />
        </span>
      ) : null}
    </div>
  )
}
