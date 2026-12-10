/** The card that slides up over the map when a stop is tapped: what it is, where it is, and how to get there. */
import { Check, ChevronRight, Navigation, X } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { Stop } from '../../domain/map-files.ts'
import { NEEDS, facilityFacts, mapsLink, platformOf, type NearStop } from '../../domain/stops.ts'
import { Button } from '../../ui/Button.tsx'
import { KindBadge, useStopWords, type Origin } from './words.tsx'

/** A link that looks like the app's big buttons. It hands the place over to the phone's maps app. */
export function MapsLink({ stop, name, full }: { stop: Stop; name: string; full?: boolean }) {
  const { t } = useTranslation()
  const platform = platformOf(navigator.userAgent)
  // On a computer the link opens a web page, in a new tab so the app stays open.
  const newTab = platform === 'other' ? { target: '_blank', rel: 'noreferrer' } : {}
  return (
    <a
      href={mapsLink(stop.at, platform, name)}
      {...newTab}
      className={`inline-flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-brand px-5 text-lg font-bold text-on-brand active:scale-[0.98] ${full ? 'w-full' : 'flex-1'}`}
    >
      <Navigation aria-hidden className="size-6" />
      <span>{t('stops.openInMaps')}</span>
    </a>
  )
}

export interface StopCardProps {
  stop: Stop
  /** How far the stop is from the driver or the town they searched for, when there is one. */
  near: NearStop | null
  origin: Origin | null
  onClose: () => void
  onDetails: () => void
  /** Steps to the next closest stop. Left out when there is nowhere to step to. */
  onNext?: () => void
  /** Told how tall the card is, so the map can keep the stop clear of it. */
  onHeight?: (pixels: number) => void
}

export function StopCard({ stop, near, origin, onClose, onDetails, onNext, onHeight }: StopCardProps) {
  const { t } = useTranslation()
  const card = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (card.current) onHeight?.(card.current.offsetHeight)
  })
  const words = useStopWords()
  const name = words.name(stop)
  const line = words.line(stop)
  const place = words.place(stop, near ? origin : null)
  const facts = facilityFacts(stop)
  // The card shows the four things drivers ask about most. The rest is under "Details".
  const has = NEEDS.filter((need) => facts.has.includes(need))
  const hasNot = NEEDS.filter((need) => facts.hasNot.includes(need))

  return (
    <section ref={card} aria-label={name} className="rise absolute inset-x-2 bottom-2 z-10 rounded-3xl border border-line bg-surface p-4 shadow-xl">
      <div className="flex items-start gap-3">
        <KindBadge kind={stop.kind} className="size-12" />
        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-2 text-xl font-bold leading-tight">{name}</h2>
          {line ? <p className="truncate text-sm text-muted">{line}</p> : null}
          {place ? <p className="truncate text-sm text-muted">{place}</p> : null}
        </div>
        <button type="button" aria-label={t('stops.close')} onClick={onClose} className="-mr-1 -mt-1 flex size-12 shrink-0 items-center justify-center rounded-full bg-raised">
          <X aria-hidden className="size-6" />
        </button>
      </div>

      {near && origin ? (
        <div className="mt-1 flex items-center gap-2">
          <p className="min-w-0 flex-1 font-bold">{words.from(near, origin)}</p>
          {onNext ? (
            <button type="button" aria-label={t('stops.nextClosest')} onClick={onNext} className="flex min-h-12 shrink-0 items-center gap-1 rounded-full border border-line bg-raised pl-4 pr-2 font-bold active:scale-[0.98]">
              {t('stops.next')}
              <ChevronRight aria-hidden className="size-5" />
            </button>
          ) : null}
        </div>
      ) : null}

      {has.length + hasNot.length > 0 ? (
        <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          {has.map((need) => (
            <li key={need} className="flex items-center gap-1.5 font-bold">
              <Check aria-hidden className="size-5 text-brand" strokeWidth={3} />
              {need === 'trucks' && stop.truckBays ? t('stops.truckBays', { count: stop.truckBays }) : t(`stops.facility.${need}`)}
            </li>
          ))}
          {hasNot.map((need) => (
            <li key={need} className="flex items-center gap-1.5 text-muted">
              <X aria-hidden className="size-5" />
              <span>
                <span className="sr-only">{t('stops.facts.hasNot')} </span>
                <span className="line-through">{t(`stops.facility.${need}`)}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">{t('stops.facts.none')}</p>
      )}

      <div className="mt-3 flex gap-2">
        <MapsLink stop={stop} name={name} />
        <Button variant="secondary" onClick={onDetails}>
          {t('stops.details')}
        </Button>
      </div>
    </section>
  )
}
