/**
 * Stops: a real map of rest areas, service centres and fuel stops, for planning where to pull up.
 *
 * - The map is drawn from files that ship with the app, so it works with no signal.
 * - "Near me" uses the phone's location on the phone only. It is kept in memory while this
 *   screen is open, never saved, and never sent anywhere.
 * - Each stop can be handed to the phone's own maps app for directions, and links to the
 *   healthy things to do there: a pit stop, and the best picks from the food guide.
 */
import { Info, Layers, List, LocateFixed, Map as MapIcon, Search, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { appSettings } from '../../../app.settings.ts'
import { Loading } from '../../app/App.tsx'
import { MoreButton } from '../../app/Layout.tsx'
import { isMoving, reportMoving } from '../../app/parked-signal.ts'
import type { LonLat } from '../../domain/geo.ts'
import type { Stop, Town } from '../../domain/map-files.ts'
import { NEEDS, halfway, hasAll, inAustralia, nearestStops, searchTowns, zoomToShow, type NearStop, type Need } from '../../domain/stops.ts'
import { formatNumber } from '../../lib/format.ts'
import { loadBaseMap, loadStops, useMapFile } from '../../lib/map-data.ts'
import { getLocationOk, getStreetDetail, getTheme, setLocationOk, setStreetDetail } from '../../lib/prefs.ts'
import { Button } from '../../ui/Button.tsx'
import { ToggleChips } from '../../ui/Controls.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { AboutMap } from './AboutMap.tsx'
import { STREET_ZOOM } from './map-settings.ts'
import type { MapMove } from './MapView.tsx'
import { StopCard } from './StopCard.tsx'
import { StopDetails } from './StopDetails.tsx'
import { NEED_ICONS, StopList } from './StopList.tsx'
import type { Origin } from './words.tsx'

// The map engine is big, so it is only fetched when this screen opens.
const MapView = lazy(() => import('./MapView.tsx'))

type Problem = 'denied' | 'failed' | 'outside'
/** A first guess at how much of the bottom of the map the stop card covers, in pixels. The card says its real height once it is drawn. */
const CARD_SPACE = 300
/** How many stops the list shows. */
const LIST_LENGTH = 40

export function Stops() {
  const { t, i18n } = useTranslation()
  const base = useMapFile(loadBaseMap)
  const stopsFile = useMapFile(loadStops)
  const heading = useRef<HTMLHeadingElement>(null)

  const [needs, setNeeds] = useState<Need[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [origin, setOrigin] = useState<Origin | null>(null)
  const [view, setView] = useState<'map' | 'list'>('map')
  const [noMap, setNoMap] = useState(false)
  const [move, setMove] = useState<MapMove | null>(null)
  const [sheet, setSheet] = useState<'about' | 'location' | 'details' | null>(null)
  const [locating, setLocating] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [street, setStreet] = useState(() => appSettings.features.onlineStreetDetail && getStreetDetail())
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const zoom = useRef(3)
  const [zoomedIn, setZoomedIn] = useState(false)
  const cardSpace = useRef(CARD_SPACE)
  const moves = useRef(0)

  // Screen readers announce the screen when it opens.
  useEffect(() => {
    heading.current?.focus()
  }, [])

  const all = stopsFile.data?.stops
  const shown = useMemo(() => (all ? all.filter((stop) => hasAll(stop, needs)) : []), [all, needs])
  const near = useMemo(() => (origin ? nearestStops(shown, origin.at, LIST_LENGTH) : []), [shown, origin])
  const selected = useMemo(() => (selectedId ? (shown.find((stop) => stop.id === selectedId) ?? null) : null), [shown, selectedId])
  const selectedNear = selected ? (near.find((n) => n.stop.id === selected.id) ?? null) : null
  const towns = useMemo(() => (searching && base.data ? searchTowns(base.data.towns, query) : []), [searching, base.data, query])
  const listing = view === 'list' || noMap

  const moveTo = (at: LonLat, level: number) => {
    moves.current += 1
    setMove({ at, zoom: level, key: moves.current })
  }

  /** Opens a stop's card and brings it into view, along with the place "closest" is measured from. */
  const open = (stop: Stop, from: Origin | null, closest: NearStop | null) => {
    setSelectedId(stop.id)
    if (from && closest) moveTo(halfway(from.at, stop.at), zoomToShow(closest.km, stop.at[1]))
    else moveTo(stop.at, Math.max(zoom.current, 9))
  }

  const pickFromList = (id: string) => {
    const item = near.find((n) => n.stop.id === id)
    if (!item) return
    if (noMap) {
      setSelectedId(id)
      setSheet('details')
      return
    }
    setView('map')
    open(item.stop, origin, item)
  }

  const next = () => {
    if (near.length < 2) return
    const index = near.findIndex((n) => n.stop.id === selectedId)
    const item = near[(index + 1) % near.length]
    if (item) open(item.stop, origin, item)
  }

  const pickTown = (town: Town) => {
    setQuery(town.name)
    setSearching(false)
    setProblem(null)
    setSelectedId(null)
    setOrigin({ from: 'town', at: town.at, name: town.name })
    moveTo(town.at, town.capital ? 9 : 10)
  }

  const locate = () => {
    if (!('geolocation' in navigator)) {
      setProblem('failed')
      return
    }
    setProblem(null)
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false)
        // Road safety: a phone that is moving gets the "Are you parked?" question again.
        if (isMoving(position.coords.speed)) reportMoving()
        const at: LonLat = [position.coords.longitude, position.coords.latitude]
        if (!inAustralia(at)) {
          setProblem('outside')
          return
        }
        const from: Origin = { from: 'me', at }
        const closest = nearestStops(shownNow.current, at, 1)[0]
        setOrigin(from)
        setQuery('')
        if (closest && !noMapNow.current) open(closest.stop, from, closest)
        else {
          setSelectedId(null)
          moveTo(at, 9)
        }
      },
      (error) => {
        setLocating(false)
        setProblem(error.code === error.PERMISSION_DENIED ? 'denied' : 'failed')
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 30_000 },
    )
  }

  // The phone answers "where am I?" a moment later. These hold what is on screen at that moment.
  const shownNow = useRef(shown)
  shownNow.current = shown
  const noMapNow = useRef(noMap)
  noMapNow.current = noMap

  const nearMe = () => {
    // The first time, say plainly what the location is used for. After that, the phone's own question is enough.
    if (getLocationOk()) locate()
    else setSheet('location')
  }

  const changeStreet = (on: boolean) => {
    setStreet(on)
    setStreetDetail(on)
  }

  if (base.failed || stopsFile.failed) {
    return (
      <div className="mx-auto flex h-full w-full max-w-xl flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">
          {t('stops.loadFailed.title')}
        </h1>
        <p className="text-muted">{t('stops.loadFailed.text')}</p>
        <Button
          onClick={() => {
            base.retry()
            stopsFile.retry()
          }}
        >
          {t('stops.loadFailed.retry')}
        </Button>
      </div>
    )
  }

  const floating = 'flex min-h-14 items-center gap-2 rounded-full border px-5 text-lg font-bold shadow-lg active:scale-[0.98]'

  return (
    <div className="mx-auto flex h-full w-full max-w-xl flex-col">
      <header className="relative z-20 px-4 pb-1 pt-3">
        <h1 ref={heading} tabIndex={-1} className="sr-only">
          {t('stops.title')}
        </h1>
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <label htmlFor="town-search" className="sr-only">
              {t('stops.search.label')}
            </label>
            <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-6 -translate-y-1/2 text-muted" />
            <input
              id="town-search"
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setSearching(true)
              }}
              placeholder={t('stops.search.label')}
              className="min-h-14 w-full rounded-2xl border border-line bg-surface pl-12 pr-12 text-lg outline-none focus:border-brand"
            />
            {query ? (
              <button
                type="button"
                aria-label={t('stops.search.clear')}
                onClick={() => {
                  setQuery('')
                  setSearching(false)
                }}
                className="absolute right-0 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full text-muted"
              >
                <X aria-hidden className="size-6" />
              </button>
            ) : null}
          </div>
          <MoreButton />
        </div>
        {searching && query.trim().length >= 2 ? (
          <div className="absolute inset-x-4 top-full z-30 -mt-1 overflow-hidden rounded-2xl border border-line bg-surface shadow-xl">
            {towns.length > 0 ? (
              <ul>
                {towns.map((town) => (
                  <li key={`${town.name}-${town.state}`} className="border-b border-line last:border-b-0">
                    <button type="button" onClick={() => pickTown(town)} className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-lg active:bg-raised">
                      <span className="min-w-0 flex-1 truncate font-bold">{town.name}</span>
                      <span className="shrink-0 text-muted">{town.state}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p role="status" className="p-4 text-muted">
                {t('stops.search.none')}
              </p>
            )}
          </div>
        ) : null}
        <div className="mt-1">
          <ToggleChips
            label={t('stops.needs.label')}
            value={needs}
            onChange={setNeeds}
            options={NEEDS.map((need) => {
              const Icon = NEED_ICONS[need]
              return { id: need, label: t(`stops.needs.${need}`), icon: <Icon aria-hidden className="size-5" /> }
            })}
          />
        </div>
      </header>

      <main className="relative min-h-0 flex-1 overflow-hidden border-t border-line">
        {!base.data || !all ? (
          <Loading />
        ) : (
          <>
            {noMap ? null : (
              <div className={listing ? 'hidden' : 'absolute inset-0'}>
                <Suspense fallback={<Loading />}>
                  <MapView
                    base={base.data}
                    stops={shown}
                    selectedId={selected?.id ?? null}
                    onSelect={(id) => {
                      const stop = id ? shown.find((s) => s.id === id) : null
                      if (stop) {
                        setSelectedId(stop.id)
                        moveTo(stop.at, Math.max(zoom.current, 8))
                      } else setSelectedId(null)
                    }}
                    me={origin?.from === 'me' ? origin.at : null}
                    moveTo={move}
                    coveredBottom={() => (selected ? cardSpace.current : 0)}
                    streetDetail={street}
                    theme={getTheme()}
                    label={t('stops.mapLabel')}
                    onZoom={(level) => {
                      zoom.current = level
                      setZoomedIn(level >= STREET_ZOOM)
                    }}
                    onFailed={() => setNoMap(true)}
                  />
                </Suspense>
              </div>
            )}

            {listing ? (
              <div className="absolute inset-0 overflow-y-auto px-4 pb-24 pt-3">
                {noMap ? <p className="mb-3 rounded-2xl border border-line bg-surface p-3 text-sm text-muted">{t('stops.noMap')}</p> : null}
                <StopList near={near} origin={origin} onPick={pickFromList} />
              </div>
            ) : null}

            {/* Along the top of the map: what it is showing, and any news about finding the driver. */}
            <div className="pointer-events-none absolute inset-x-2 top-2 z-10 flex flex-col items-start gap-2 pr-16">
              {listing ? null : (
                <div className="pointer-events-auto flex items-center gap-2">
                  <button type="button" aria-label={t('stops.about')} onClick={() => setSheet('about')} className="flex size-12 shrink-0 items-center justify-center rounded-full border border-line bg-surface shadow-lg active:bg-raised">
                    <Info aria-hidden className="size-6" />
                  </button>
                  <p role="status" className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-bold shadow-lg">
                    {t('stops.found', { count: shown.length, number: formatNumber(shown.length, i18n.language) })}
                  </p>
                </div>
              )}
              {needs.length > 0 && !listing && !selected ? <p className="rounded-2xl border border-line bg-surface px-3 py-1.5 text-sm text-muted shadow-lg">{t('stops.needs.note')}</p> : null}
              {/* Zoomed in close with street detail off: the map's own roads thin out, so offer the switch. */}
              {zoomedIn && !street && !listing && !selected && appSettings.features.onlineStreetDetail ? (
                <button type="button" onClick={() => setSheet('about')} className="pointer-events-auto flex min-h-12 items-center gap-2 rounded-full border border-line bg-surface px-4 font-bold shadow-lg active:bg-raised">
                  <Layers aria-hidden className="size-5" />
                  {t('stops.street.offer')}
                </button>
              ) : null}
              {locating ? (
                <p role="status" className="rounded-2xl border border-line bg-surface px-4 py-3 font-bold shadow-lg">
                  {t('stops.finding')}
                </p>
              ) : null}
              {problem ? (
                <div role="alert" className="pointer-events-auto flex items-start gap-2 rounded-2xl border border-line bg-surface p-3 shadow-lg">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{t(`stops.location.${problem}.title`)}</p>
                    <p className="text-sm text-muted">{t(`stops.location.${problem}.text`)}</p>
                  </div>
                  <button type="button" aria-label={t('stops.close')} onClick={() => setProblem(null)} className="flex size-12 shrink-0 items-center justify-center rounded-full bg-raised">
                    <X aria-hidden className="size-6" />
                  </button>
                </div>
              ) : null}
            </div>

            {selected && !listing ? (
              <StopCard
                stop={selected}
                near={selectedNear}
                origin={origin}
                onClose={() => setSelectedId(null)}
                onDetails={() => setSheet('details')}
                onNext={origin && near.length > 1 ? next : undefined}
                onHeight={(pixels) => {
                  cardSpace.current = pixels + 16
                }}
              />
            ) : (
              <>
                <div className="pointer-events-none absolute inset-x-3 bottom-6 z-10 flex items-end justify-between gap-2">
                  {noMap ? (
                    <span />
                  ) : (
                    <button type="button" onClick={() => setView(listing ? 'map' : 'list')} className={`pointer-events-auto border-line bg-surface text-ink ${floating}`}>
                      {listing ? <MapIcon aria-hidden className="size-6" /> : <List aria-hidden className="size-6" />}
                      {listing ? t('stops.showMap') : t('stops.showList')}
                    </button>
                  )}
                  {appSettings.features.nearMe ? (
                    <button type="button" onClick={nearMe} disabled={locating} className={`pointer-events-auto border-brand bg-brand text-on-brand disabled:opacity-60 ${floating}`}>
                      <LocateFixed aria-hidden className="size-6" />
                      {t('stops.nearMe')}
                    </button>
                  ) : null}
                </div>
                {listing ? null : <p className="pointer-events-none absolute inset-x-0 bottom-0 z-10 truncate bg-bg/70 px-2 text-center text-[0.625rem] leading-5 text-muted">{t('stops.credit')}</p>}
              </>
            )}
          </>
        )}
      </main>

      <Sheet title={t('stops.location.title')} open={sheet === 'location'} onClose={() => setSheet(null)}>
        <p className="text-lg">{t('stops.location.text')}</p>
        <p className="mt-3 font-bold">{t('stops.location.stays')}</p>
        <p className="mt-3 text-muted">{t('stops.location.moving')}</p>
        <div className="mt-5 flex flex-col gap-2">
          <Button
            full
            icon={<LocateFixed aria-hidden className="size-6" />}
            onClick={() => {
              setLocationOk(true)
              setSheet(null)
              locate()
            }}
          >
            {t('stops.location.yes')}
          </Button>
          <Button full variant="secondary" onClick={() => setSheet(null)}>
            {t('stops.location.no')}
          </Button>
        </div>
      </Sheet>

      <AboutMap open={sheet === 'about'} onClose={() => setSheet(null)} street={street} onStreet={changeStreet} />

      {sheet === 'details' ? (
        <StopDetails
          stop={selected}
          near={selectedNear}
          origin={origin}
          onClose={() => {
            setSheet(null)
            if (noMap) setSelectedId(null)
          }}
        />
      ) : null}
    </div>
  )
}
