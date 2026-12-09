/**
 * Lap of Australia: the driver's points move a truck around a real route, the long way round
 * the country. It is only another way of looking at points, so the same rule holds:
 * it moves for taking part, never for health results.
 */
import { Check, ChevronDown, ChevronUp, Flag, Truck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { Loading } from '../../app/App.tsx'
import { capitalAhead, townsAhead } from '../../domain/lap.ts'
import { Button } from '../../ui/Button.tsx'
import { Card, SectionTitle } from '../../ui/Card.tsx'
import { ProgressBar } from '../../ui/Controls.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { LapPicture } from './LapPicture.tsx'
import { useLap, useLapWords } from './use-lap.ts'

/** How many towns "The road ahead" shows before "Show every town" is tapped. */
const AHEAD = 4

export function Lap() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { lap, now, failed, retry } = useLap()
  const say = useLapWords()
  const [all, setAll] = useState(false)
  const here = useRef<HTMLLIElement>(null)

  // With every town showing, start the list at the truck.
  useEffect(() => {
    if (all) here.current?.scrollIntoView?.({ block: 'center' })
  }, [all])

  // Back to wherever the driver came from. Opened on its own, back goes to Today.
  const back = location.key === 'default' ? '/' : () => void navigate(-1)

  if (failed) {
    return (
      <Screen title={t('lap.title')} back={back}>
        <Card>
          <p className="text-lg font-bold">{t('lap.failed.title')}</p>
          <p className="mt-1 text-muted">{t('lap.failed.text')}</p>
          <Button className="mt-4" full onClick={retry}>
            {t('lap.failed.retry')}
          </Button>
        </Card>
      </Screen>
    )
  }
  if (!lap || !now) {
    return (
      <Screen title={t('lap.title')} back={back}>
        <Loading />
      </Screen>
    )
  }

  const capital = capitalAhead(lap, now)
  // The road goes through a few towns twice (up to Darwin and back), so rows are told apart by distance, not name.
  const ahead = townsAhead(lap, now, all ? lap.towns.length : AHEAD)
  const start = lap.towns[0]
  const truckRow = (
    <li ref={here} key="truck" className="flex items-center gap-3 bg-brand/10 px-4 py-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand">
        <Truck aria-hidden className="size-5" strokeWidth={2.5} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{t('lap.youAreHere')}</span>
        <span className="block text-sm text-muted">{say.where(now)}</span>
      </span>
      <span className="shrink-0 font-bold tabular-nums">{say.km(now.km)}</span>
    </li>
  )

  return (
    <Screen title={t('lap.title')} back={back}>
      <Card>
        <LapPicture lap={lap} share={now.share} names label={t('lap.picture', { km: say.n(Math.round(now.km)), total: say.n(lap.km) })} />
        <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
          <span className="text-3xl font-bold tabular-nums">{say.km(now.km)}</span>
          <span className="text-muted">{t('lap.ofLap', { total: say.n(lap.km) })}</span>
        </p>
        <div className="mt-2">
          <ProgressBar value={now.share} label={t('lap.progress')} />
        </div>
        <p className="mt-4 text-lg font-bold">{say.where(now)}</p>
        <p className="text-muted">{say.next(now)}</p>
        {capital && capital.town.name !== now.next.name ? <p className="text-muted">{t('lap.nextCapital', { town: capital.town.name, km: say.n(Math.max(1, Math.round(capital.km))) })}</p> : null}
        {now.laps > 0 ? (
          <p className="mt-3 flex items-center gap-2 font-bold">
            <Flag aria-hidden className="size-5 shrink-0 text-brand" />
            {t('lap.lapsDone', { count: now.laps })}
          </p>
        ) : null}
      </Card>

      <SectionTitle>{all ? t('lap.townsTitle') : t('lap.aheadTitle')}</SectionTitle>
      <ol className="flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {all
          ? lap.towns.slice(0, now.townsReached).map((town) => (
              <li key={town.km} className="flex items-center gap-3 px-4 py-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-brand text-brand">
                  <Check aria-hidden className="size-5" strokeWidth={3} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={town.capital ? 'font-bold' : ''}>{town.name}</span> <span className="text-sm text-muted">{town.state}</span>
                  <span className="sr-only"> {t('lap.reached')}</span>
                </span>
                <span className="shrink-0 tabular-nums text-muted">{say.km(town.km)}</span>
              </li>
            ))
          : null}
        {truckRow}
        {ahead.map(({ town, km }) => (
          <li key={town.km} className="flex items-center gap-3 px-4 py-3">
            <span className="size-8 shrink-0 rounded-full border-2 border-line" />
            <span className="min-w-0 flex-1">
              <span className={town.capital ? 'font-bold' : ''}>{town.name}</span> <span className="text-sm text-muted">{town.state}</span>
              <span className="sr-only"> {t('lap.notYet')}</span>
            </span>
            <span className="shrink-0 tabular-nums text-muted">{say.kmToGo(km)}</span>
          </li>
        ))}
        {start && (all || ahead.length < AHEAD) ? (
          <li className="flex items-center gap-3 px-4 py-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-line text-muted">
              <Flag aria-hidden className="size-4" />
            </span>
            <span className="min-w-0 flex-1 font-bold">{t('lap.backToStart', { town: start.name })}</span>
            <span className="shrink-0 tabular-nums text-muted">{say.kmToGo(lap.km - now.km)}</span>
          </li>
        ) : null}
      </ol>
      <Button className="mt-3" variant="secondary" full aria-expanded={all} icon={all ? <ChevronUp aria-hidden className="size-6" /> : <ChevronDown aria-hidden className="size-6" />} onClick={() => setAll((on) => !on)}>
        {all ? t('lap.fewerTowns') : t('lap.everyTown')}
      </Button>

      <SectionTitle>{t('lap.howTitle')}</SectionTitle>
      <Card>
        <p>{t('lap.howPoints', { km: say.n(appSettings.lap.kmPerPoint) })}</p>
        <p className="mt-2">{t('lap.howRoute', { total: say.n(lap.km) })}</p>
        <p className="mt-2 text-muted">{t('points.principle')}</p>
      </Card>
    </Screen>
  )
}
