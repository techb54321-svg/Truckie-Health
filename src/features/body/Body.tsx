/**
 * Body check: the dashboard. Five warning lights, like a truck's instrument cluster,
 * then one dial for each number with its latest reading, the two yearly checks
 * (diabetes risk and the snore check), and the way in to the GP list.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, ClipboardList, Eye, Lock, MapPin, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import type { Light } from '../../../health-content/schema.ts'
import { useAppState, useRepo } from '../../app/AppState.tsx'
import { useContent, useSettings, useToday } from '../../app/hooks.ts'
import { MoreButton } from '../../app/Layout.tsx'
import { classifyAusdriskScore } from '../../domain/body.ts'
import { isActive } from '../../domain/follow-up.ts'
import { serviceDue } from '../../domain/long-haul.ts'
import { BODY_MEASURES, type BodyMeasure } from '../../domain/points.ts'
import { checkDue, latestSnoreCheck, outcomeInfo } from '../../domain/snore-check.ts'
import { agoLabel } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { RowLink, SectionTitle } from '../../ui/Card.tsx'
import { Lamp } from '../../ui/Lamp.tsx'
import { Sparkline } from '../../ui/LineChart.tsx'
import { Disclaimer } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { MEASURE_ROUTES, measureNow } from './summary.ts'

export function Body() {
  const { t, i18n } = useTranslation()
  const repo = useRepo()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const settings = useSettings()
  const { mode } = useAppState()
  const entries = useLiveQuery(() => repo.db.bodyEntries.toArray(), [repo])
  const risks = useLiveQuery(() => repo.db.ausdrisk.toArray(), [repo])
  const snoreChecks = useLiveQuery(() => repo.db.snoreChecks.toArray(), [repo])
  const followUps = useLiveQuery(() => repo.db.followUps.toArray(), [repo])
  const [whoOpen, setWhoOpen] = useState(false)

  if (!settings || !entries || !risks || !snoreChecks || !followUps) return <Screen title={t('body.title')} action={<MoreButton />}>{null}</Screen>

  const dials = BODY_MEASURES.map((measure) => measureNow(content, measure, entries, settings, today))
  const lastRisk = risks.filter((r) => !r.deleted).sort((a, b) => b.localDate.localeCompare(a.localDate))[0]
  const riskBand = lastRisk ? classifyAusdriskScore(content.ausdrisk, lastRisk.score) : null
  const unit = (measure: BodyMeasure) => (measure === 'bp' ? content.bloodPressure.unit : measure === 'waist' ? content.waist.unit : measure === 'weight' ? content.weight.unit : t('body.sleepUnit'))

  const f = appSettings.features
  const lastSnore = latestSnoreCheck(snoreChecks)
  const snoreInfo = lastSnore ? outcomeInfo(content.snoreCheck, lastSnore.outcome) : null
  // "Due for a check": only for numbers and checks that have been done before. A first one has its own hint.
  const dueNote = f.longHaul ? content.longHaul.service.dueNote : null
  const serviceNow = f.longHaul ? serviceDue(content.longHaul, entries, today) : []
  const riskDue = lastRisk !== undefined && checkDue(lastRisk.localDate, content.ausdrisk.repeatAfterMonths, today)
  const snoreDue = lastSnore !== null && checkDue(lastSnore.localDate, content.snoreCheck.repeatAfterMonths, today)
  const due = (show: boolean) => (show && dueNote ? <span className="mt-1 inline-block rounded-full border border-caution px-2 py-0.5 text-sm font-bold">{dueNote}</span> : null)

  const onGpList = followUps.filter(isActive)
  const openOnGpList = new Set(onGpList.filter((r) => r.status === 'open').map((r) => r.topic)).size
  const gpRowText = openOnGpList > 0 ? t('gp.rowText.open', { count: openOnGpList }) : onGpList.length > 0 ? t('gp.rowText.booked') : t('gp.rowText.empty')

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
                    {due(serviceNow.includes(d.measure))}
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
                {due(riskDue)}
              </>
            ) : (
              <span className="block text-sm text-muted">{t('diabetes.tileHint')}</span>
            )}
          </span>
        </button>

        {f.snoreCheck ? (
          <button type="button" onClick={() => navigate('/snore-check')} className="w-full rounded-2xl border border-line bg-surface p-4 text-left active:bg-raised">
            <span className="flex items-center gap-4">
              <Lamp light={snoreInfo?.light ?? null} size="lg" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-muted">{content.snoreCheck.name}</span>
                <span className="block text-xl font-bold">{snoreInfo ? snoreInfo.title : t('snore.notDone')}</span>
              </span>
              <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
            </span>
            <span className="mt-3 block">
              {lastSnore ? (
                <>
                  <span className="block text-sm text-muted">{agoLabel(lastSnore.localDate, today, t, i18n.language)}</span>
                  {due(snoreDue)}
                </>
              ) : (
                <span className="block text-sm text-muted">{t('snore.tileHint')}</span>
              )}
            </span>
          </button>
        ) : null}
      </div>

      {f.gpList ? (
        <div className="mt-6">
          <RowLink icon={<ClipboardList aria-hidden className="size-7 text-brand" />} title={t('gp.title')} text={gpRowText} right={<ChevronRight aria-hidden className="size-6 text-muted" />} onClick={() => navigate('/gp-list')} />
        </div>
      ) : null}

      <button type="button" onClick={() => setWhoOpen(true)} className="mt-4 flex min-h-12 w-full items-center gap-2 text-left font-bold text-brand underline">
        <Lock aria-hidden className="size-5 shrink-0" />
        {t('body.whoSees')}
      </button>

      <p className="mt-6 text-sm text-muted">{t('body.pointsNote')}</p>
      <Disclaimer />

      <Sheet title={t('body.whoSees')} open={whoOpen} onClose={() => setWhoOpen(false)}>
        <ul className="flex flex-col gap-4">
          <li className="flex items-start gap-3">
            <Eye aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
            <span>{t('privacy.who')}</span>
          </li>
          <li className="flex items-start gap-3">
            <Lock aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
            <span>{t('privacy.employer')}</span>
          </li>
          <li className="flex items-start gap-3">
            <ShieldCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
            <span>{t('privacy.medical')}</span>
          </li>
          <li className="flex items-start gap-3">
            <MapPin aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
            <span>{mode === 'demo' ? t('privacy.whereDemo') : t('privacy.where')}</span>
          </li>
        </ul>
        <Button
          variant="secondary"
          size="lg"
          full
          className="mt-5"
          onClick={() => {
            setWhoOpen(false)
            navigate('/settings/privacy')
          }}
        >
          {t('body.toPrivacy')}
        </Button>
      </Sheet>
    </Screen>
  )
}
