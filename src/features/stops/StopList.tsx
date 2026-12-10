/** The stops closest to the driver (or to a town), as a list. Also what a phone that cannot draw the map shows. */
import { Fuel, Toilet, Truck, Utensils, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { appSettings } from '../../../app.settings.ts'
import { NEEDS, type NearStop, type Need } from '../../domain/stops.ts'
import { KindBadge, useStopWords, type Origin } from './words.tsx'

export const NEED_ICONS: Record<Need, LucideIcon> = { trucks: Truck, toilets: Toilet, food: Utensils, fuel: Fuel }

export function StopList({ near, origin, onPick }: { near: readonly NearStop[]; origin: Origin | null; onPick: (id: string) => void }) {
  const { t } = useTranslation()
  const words = useStopWords()

  if (!origin) {
    return (
      <div className="py-10 text-center">
        <p className="text-xl font-bold">{t('stops.list.pickTitle')}</p>
        <p className="mt-1 text-muted">{appSettings.features.nearMe ? t('stops.list.pickText') : t('stops.list.pickTextTown')}</p>
      </div>
    )
  }
  return (
    <>
      <h2 className="text-lg font-bold">{words.closestTo(origin)}</h2>
      <p className="mb-3 text-sm text-muted">{t('stops.straightLine')}</p>
      {near.length === 0 ? (
        <p className="py-8 text-center text-muted">{t('stops.list.none')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {near.map((item) => {
            const { stop } = item
            const line = words.line(stop)
            const has = NEEDS.filter((need) => stop.has.includes(need))
            return (
              <li key={stop.id}>
                <button type="button" onClick={() => onPick(stop.id)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left active:bg-raised">
                  <KindBadge kind={stop.kind} />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-bold leading-tight">{words.name(stop)}</span>
                    {line ? <span className="block truncate text-sm text-muted">{line}</span> : null}
                    <span className="flex items-center gap-3 text-sm">
                      <span className="min-w-0 flex-1 font-bold">{words.from(item, origin)}</span>
                      {has.length > 0 ? (
                        <span className="flex shrink-0 gap-1.5 text-muted">
                          {has.map((need) => {
                            const Icon = NEED_ICONS[need]
                            return (
                              <span key={need}>
                                <Icon aria-hidden className="size-5" />
                                <span className="sr-only">{t(`stops.facility.${need}`)}</span>
                              </span>
                            )
                          })}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
