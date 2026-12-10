/**
 * Roadhouse food guide: search by place or food, and see a traffic-light rating for each pick.
 * Every pick is sample data marked "needs checking". No calories are shown, on purpose.
 *
 * The Stops map links here with the search already filled in ("?q=BP truck stops") or one kind
 * of place chosen ("?type=servo"), so a driver sees the picks for the place they are looking at.
 */
import { Info, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import type { Light } from '../../../health-content/schema.ts'
import { useContent } from '../../app/hooks.ts'
import { searchFood } from '../../domain/food.ts'
import { Card } from '../../ui/Card.tsx'
import { Chips } from '../../ui/Controls.tsx'
import { Dot } from '../../ui/Lamp.tsx'
import { Disclaimer } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { MealTimes } from './MealTimes.tsx'

const LIGHTS: Light[] = ['green', 'amber', 'red']

export function Food() {
  const { t } = useTranslation()
  const { foodGuide } = useContent()
  const navigate = useNavigate()
  const [asked] = useSearchParams()
  const [query, setQuery] = useState(() => asked.get('q') ?? '')
  const [type, setType] = useState(() => {
    const wanted = asked.get('type')
    return wanted && foodGuide.venueTypes.some((v) => v.id === wanted) ? wanted : 'all'
  })
  // Back to wherever the driver came from (More, or a stop on the map). Opened on its own, back goes to More.
  const cameFromInside = asked.has('q') || asked.has('type')
  const [light, setLight] = useState<Light | 'all'>('all')

  const matches = useMemo(
    () => searchFood(foodGuide, { query, type: type === 'all' ? null : type, light: light === 'all' ? null : light }),
    [foodGuide, query, type, light],
  )
  const count = matches.reduce((sum, m) => sum + m.items.length, 0)

  return (
    <Screen title={t('food.title')} subtitle={t('food.subtitle')} back={cameFromInside ? () => void navigate(-1) : '/more'}>
      <MealTimes />
      <div className="relative">
        <label htmlFor="food-search" className="sr-only">
          {t('food.searchLabel')}
        </label>
        <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-6 -translate-y-1/2 text-muted" />
        <input
          id="food-search"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('food.searchPlaceholder')}
          className="min-h-14 w-full rounded-2xl border border-line bg-surface pl-12 pr-14 text-lg outline-none focus:border-brand"
        />
        {query ? (
          <button type="button" aria-label={t('food.clearSearch')} onClick={() => setQuery('')} className="absolute right-1 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full text-muted">
            <X aria-hidden className="size-6" />
          </button>
        ) : null}
      </div>

      <div className="mt-3 flex flex-col gap-1">
        <Chips label={t('food.typeLabel')} value={type} onChange={setType} options={[{ id: 'all', label: t('food.allPlaces') }, ...foodGuide.venueTypes.map((v) => ({ id: v.id as string, label: v.name as string }))]} />
        <Chips
          label={t('food.lightLabel')}
          value={light}
          onChange={setLight}
          options={[{ id: 'all' as const, label: t('food.allPicks') }, ...LIGHTS.map((l) => ({ id: l, label: foodGuide.lights[l].label as string, icon: <Dot light={l} /> }))]}
        />
      </div>

      <Card className="mt-3 flex items-start gap-3">
        <Info aria-hidden className="mt-0.5 size-6 shrink-0 text-muted" />
        <p className="text-sm text-muted">
          <span className="font-bold text-ink">{foodGuide.needsCheckingLabel}.</span> {foodGuide.needsCheckingNote}
        </p>
      </Card>

      <p role="status" className="mt-4 text-sm text-muted">
        {t('food.results', { count })}
      </p>

      {matches.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-xl font-bold">{t('food.emptyTitle')}</p>
          <p className="mt-1 text-muted">{t('food.emptyText')}</p>
        </div>
      ) : (
        <div className="mt-2 flex flex-col gap-5">
          {matches.map(({ venue, items }) => (
            <section key={venue.id}>
              <h2 className="text-xl font-bold">{venue.name}</h2>
              <p className="mb-2 text-sm text-muted">{foodGuide.venueTypes.find((v) => v.id === venue.type)?.name}</p>
              <ul className="flex flex-col gap-2">
                {items.map((item) => (
                  <li key={item.id} className="rounded-2xl border border-line bg-surface p-4">
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold">
                      <span className="flex items-center gap-2">
                        <Dot light={item.light} />
                        {foodGuide.lights[item.light].label}
                      </span>
                      {item.needsChecking ? <span className="rounded-full border border-line px-2 py-0.5 text-xs font-normal text-muted">{foodGuide.needsCheckingLabel}</span> : null}
                    </p>
                    <p className="mt-1 text-lg font-bold">{item.name}</p>
                    <p className="text-muted">{item.tip}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <ul className="mt-6 flex flex-col gap-1 text-sm text-muted">
        {LIGHTS.map((l) => (
          <li key={l} className="flex items-center gap-2">
            <Dot light={l} />
            <span>
              <span className="font-bold">{foodGuide.lights[l].label}:</span> {foodGuide.lights[l].meaning}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">{t('food.brandNote')}</p>
      <Disclaimer />
    </Screen>
  )
}
