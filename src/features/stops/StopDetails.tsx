/** Everything the map knows about one stop, plus what the driver can do for their health while stopped. */
import { Check, ChevronRight, CircleHelp, MapPinned, Timer, Utensils, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useContent } from '../../app/hooks.ts'
import { foodForStop } from '../../domain/food.ts'
import type { Facility, Stop } from '../../domain/map-files.ts'
import { facilityFacts, type NearStop } from '../../domain/stops.ts'
import { Button } from '../../ui/Button.tsx'
import { RowLink } from '../../ui/Card.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { openAt } from '../pitstop/open-at.ts'
import { MapsLink } from './StopCard.tsx'
import { KindBadge, useStopWords, type Origin } from './words.tsx'

export interface StopDetailsProps {
  stop: Stop | null
  near: NearStop | null
  origin: Origin | null
  onClose: () => void
  /** Jumps to the stop on the map. Left out when the map is already showing it, or cannot be drawn. */
  onShowOnMap?: () => void
}

export function StopDetails({ stop, near, origin, onClose, onShowOnMap }: StopDetailsProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const words = useStopWords()
  const { foodGuide } = useContent()
  if (!stop) return null

  const name = words.name(stop)
  const line = words.line(stop)
  const place = words.place(stop, near ? origin : null)
  const facts = facilityFacts(stop)
  const food = foodForStop(foodGuide, stop)
  const label = (facility: Facility) => (facility === 'trucks' && stop.truckBays ? t('stops.truckBays', { count: stop.truckBays }) : t(`stops.facility.${facility}`))
  const foodLink = food ? `/food?${new URLSearchParams(food.query ? { q: food.query } : { type: food.type ?? '' }).toString()}` : null

  return (
    <Sheet title={name} open onClose={onClose}>
      <div className="flex items-center gap-3">
        <KindBadge kind={stop.kind} className="size-12" />
        <div className="min-w-0 flex-1">
          {line ? <p className="font-bold">{line}</p> : null}
          {place ? <p className="text-muted">{place}</p> : null}
        </div>
      </div>
      {near && origin ? (
        <p className="mt-3">
          <span className="font-bold">{words.from(near, origin)}.</span> <span className="text-sm text-muted">{t('stops.straightLine')}</span>
        </p>
      ) : null}

      {facts.has.length > 0 ? (
        <>
          <h3 className="mt-4 font-bold">{t('stops.facts.has')}</h3>
          <ul className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1">
            {facts.has.map((facility) => (
              <li key={facility} className="flex items-center gap-2">
                <Check aria-hidden className="size-5 shrink-0 text-brand" strokeWidth={3} />
                {label(facility)}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {facts.hasNot.length > 0 ? (
        <>
          <h3 className="mt-4 font-bold">{t('stops.facts.hasNot')}</h3>
          <ul className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-muted">
            {facts.hasNot.map((facility) => (
              <li key={facility} className="flex items-center gap-2">
                <X aria-hidden className="size-5 shrink-0" />
                {t(`stops.facility.${facility}`)}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {facts.notKnown.length > 0 ? (
        <>
          <h3 className="mt-4 font-bold">{t('stops.facts.notKnown')}</h3>
          <ul className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-muted">
            {facts.notKnown.map((facility) => (
              <li key={facility} className="flex items-center gap-2">
                <CircleHelp aria-hidden className="size-5 shrink-0" />
                {t(`stops.facility.${facility}`)}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <div className="mt-5 flex flex-col gap-2">
        <MapsLink stop={stop} name={name} full />
        {onShowOnMap ? (
          <Button variant="secondary" full icon={<MapPinned aria-hidden className="size-6" />} onClick={onShowOnMap}>
            {t('stops.showOnMap')}
          </Button>
        ) : null}
      </div>

      {appSettings.features.pitStop || foodLink ? (
        <>
          <h3 className="mb-2 mt-6 text-lg font-bold">{t('stops.healthy.title')}</h3>
          <div className="flex flex-col gap-2">
            {appSettings.features.pitStop ? (
              <RowLink
                icon={<Timer aria-hidden className="size-7 text-brand" />}
                title={t('stops.healthy.pitStop.title')}
                text={t('stops.healthy.pitStop.text')}
                right={<ChevronRight aria-hidden className="size-6 text-muted" />}
                onClick={() => navigate('/pitstop', openAt('stretch'))}
              />
            ) : null}
            {food && foodLink ? (
              <RowLink
                icon={<Utensils aria-hidden className="size-7 text-brand" />}
                title={t('stops.healthy.food.title')}
                text={t('stops.healthy.food.text', { name: food.name })}
                right={<ChevronRight aria-hidden className="size-6 text-muted" />}
                onClick={() => navigate(foodLink)}
              />
            ) : null}
          </div>
        </>
      ) : null}

      <p className="mt-5 text-sm text-muted">
        {t(`stops.source.${stop.from}`)} {t('stops.checkSigns')}
      </p>
    </Sheet>
  )
}
