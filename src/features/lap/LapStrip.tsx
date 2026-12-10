/**
 * A close-up of the lap: the stretch of road between the last town and the next one, with the
 * truck on it. When it is told where the truck was a moment ago, the truck drives to where it is now.
 */
import { Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { LapNow } from '../../domain/lap.ts'

/** How far along this stretch a spot is: 0 at the last town, 1 at the next. */
function alongStretch(now: LapNow, km: number): number {
  const length = now.sinceLast + now.toNext
  return length <= 0 ? 0 : Math.min(1, Math.max(0, (km - now.last.km) / length))
}

export function LapStrip({ now, fromKm }: { now: LapNow; fromKm?: number }) {
  const to = alongStretch(now, now.km)
  const from = fromKm === undefined ? to : alongStretch(now, fromKm)
  // Drawn at the old spot first. A moment later it is moved to the new one, and the page's styles slide it there.
  const [at, setAt] = useState(from)
  useEffect(() => {
    const timer = setTimeout(() => setAt(to), 350)
    return () => clearTimeout(timer)
  }, [to])
  const percent = `${(at * 100).toFixed(1)}%`

  return (
    <div aria-hidden className="w-full">
      <div className="relative mx-4 h-10">
        <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-raised" />
        <div className="road-drive absolute left-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-brand" style={{ width: percent }} />
        <span className="absolute left-0 top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand bg-bg" />
        <span className="absolute right-0 top-1/2 size-4 -translate-y-1/2 translate-x-1/2 rounded-full border-2 border-line bg-bg" />
        <span className="road-drive absolute top-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-surface bg-brand text-on-brand shadow-lg" style={{ left: percent }}>
          <Truck className="size-5" strokeWidth={2.5} />
        </span>
      </div>
      <div className="mt-1 flex justify-between gap-4 text-sm text-muted">
        <span className="min-w-0 truncate">{now.last.name}</span>
        <span className="min-w-0 truncate text-right">{now.next.name}</span>
      </div>
    </div>
  )
}
