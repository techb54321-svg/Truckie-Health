/**
 * Body check: the dashboard. Five warning lights, like a truck's instrument cluster,
 * then one dial for each number with its latest reading.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import type { Light } from '../../../health-content/schema.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useSettings, useToday } from '../../app/hooks.ts'
import { MoreButton } from '../../app/Layout.tsx'
import { classifyAusdriskScore } from '../../domain/body.ts'
import { BODY_MEASURES, type BodyMeasure } from '../../domain/points.ts'
import { agoLabel } from '../../lib/format.ts'
import { SectionTitle } from '../../ui/Card.tsx'
import { Lamp } from '../../ui/Lamp.tsx'
import { Sparkline } from '../../ui/LineChart.tsx'
import { Disclaimer } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { MEASURE_ROUTES, measureNow } from './summary.ts'

export function Body() {
  const { t, i18n } = useTranslation()
  const repo = useRepo()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const settings = useSettings()
  const entries = useLiveQuery(() => repo.db.bodyEntries.toArray(), [repo])
  const risks = useLiveQuery(() => repo.db.ausdrisk.toArray(), [repo])

  if (!settings || !entries || !risks) return <Screen title={t('body.title')} action={<MoreButton />}>{null}</Screen>

  const dials = BODY_MEASURES.map((measure) => measureNow(content, measure, entries, settings, today))
  const lastRisk = risks.filter((r) => !r.deleted).sort((a, b) => b.localDate.localeCompare(a.localDate))[0]
  const riskBand = lastRisk ? classifyAusdriskScore(content.ausdrisk, lastRisk.score) : null
  const unit = (measure: BodyMeasure) => (measure === 'bp' ? content.bloodPressure.unit : measure === 'waist' ? content.waist.unit : measure === 'weight' ? content.weight.unit : t('body.sleepUnit'))

  const cluster: { id: string; label: string; light: Light | null }[] = [
    ...dials.map((d) => ({ id: d.measure, label: t(`body.short.${d.measure}`), light: d.band?.light ?? null })),
    { id: 'diabetes', label: t('body.short.diabetes'), light: riskBand?.light ?? null },
  ]

  return (
    <Screen title={t('body.title')} subtitle={t('body.subtitle')} action={<MoreButton />}>
      <section aria-label={t('body.clusterLabel')} className="rounded-3xl border border-line bg-raised p-4">
        <ul className="grid grid-cols-5 gap-1">
          {cluster.map((c) => (
            <li key={c.id} className="flex flex-col items-center gap-2 text-center">
              <Lamp light={c.light} size="md" />
              <span className="text-xs font-bold">{c.label}</span>
              <span className="sr-only">{c.light ? t(`body.light.${c.light}`) : t('body.light.none')}</span>
            </li>
          ))}
        </ul>
      </section>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        <li className="flex items-center gap-2">
          <Lamp light="green" size="sm" /> {t('body.light.green')}
        </li>
        <li className="flex items-center gap-2">
          <Lamp light="amber" size="sm" /> {t('body.light.amber')}
        </li>
        <li className="flex items-center gap-2">
          <Lamp light="red" size="sm" /> {t('body.light.red')}
        </li>
      </ul>

      <SectionTitle>{t('body.numbersTitle')}</SectionTitle>
      <div className="flex flex-col gap-3">
        {dials.map((d) => (
          <button
            key={d.measure}
            type="button"
            onClick={() => navigate(`/body/${MEASURE_ROUTES[d.measure]}`)}
            className="w-full rounded-2xl border border-line bg-surface p-4 text-left active:bg-raised"
          >
            <span className="flex items-center gap-4">
              <Lamp light={d.band?.light ?? null} size="lg" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-muted">
                  {t(`body.measure.${d.measure}`)}
                  {d.measure === 'sleep' && d.sleepAverage !== null ? ` · ${t('body.sleepAverageShort', { count: content.sleep.averageOverDays })}` : ''}
                </span>
                {d.valueText ? (
                  <span className="block">
                    <span className="text-3xl font-bold">{d.valueText}</span> <span className="text-muted">{unit(d.measure)}</span>
                  </span>
                ) : (
                  <span className="block text-xl font-bold">{t('body.nothingYet')}</span>
                )}
              </span>
              <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
            </span>
            <span className="mt-3 flex items-end justify-between gap-3">
              <span className="min-w-0">
                {d.valueText ? (
                  <>
                    <span className="block font-bold">{d.band ? d.band.title : d.needs ? t(`body.needs.${d.needs}`) : t('body.noLight')}</span>
                    <span className="block text-sm text-muted">{d.latest ? agoLabel(d.latest.localDate, today, t, i18n.language) : null}</span>
                  </>
                ) : (
                  <span className="block text-sm text-muted">{t('body.tapToAdd')}</span>
                )}
              </span>
              <Sparkline values={d.trend} />
            </span>
          </button>
        ))}

        <button type="button" onClick={() => navigate('/diabetes-check')} className="w-full rounded-2xl border border-line bg-surface p-4 text-left active:bg-raised">
          <span className="flex items-center gap-4">
            <Lamp light={riskBand?.light ?? null} size="lg" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-muted">{t('body.measure.diabetes')}</span>
              {lastRisk && riskBand ? (
                <span className="block">
                  <span className="text-3xl font-bold">{lastRisk.score}</span> <span className="text-muted">{t('diabetes.scoreUnit')}</span>
                </span>
              ) : (
                <span className="block text-xl font-bold">{t('body.nothingYet')}</span>
              )}
            </span>
            <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
          </span>
          <span className="mt-3 block">
            {lastRisk && riskBand ? (
              <>
                <span className="block font-bold">{riskBand.title}</span>
                <span className="block text-sm text-muted">{agoLabel(lastRisk.localDate, today, t, i18n.language)}</span>
              </>
            ) : (
              <span className="block text-sm text-muted">{t('diabetes.tileHint')}</span>
            )}
          </span>
        </button>
      </div>

      <p className="mt-6 text-sm text-muted">{t('body.pointsNote')}</p>
      <Disclaimer />
    </Screen>
  )
}
