/**
 * Body check: the dashboard. A row of warning lights, like a truck's instrument cluster,
 * then one dial for each number and check, grouped under the app's three lights (Sleep,
 * Diabetes risk and Blood pressure) with a program that suits each, and the way in to the GP list.
 *
 * The groups and the programs are health content: see health-content/front-door.ts.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { Activity, ChevronRight, ClipboardList, Eye, Lock, MapPin, ShieldCheck } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import type { Light } from '../../../health-content/schema.ts'
import { useAppState, useRepo } from '../../app/AppState.tsx'
import { useContent, useSettings, useToday } from '../../app/hooks.ts'
import { MoreButton } from '../../app/Layout.tsx'
import { classifyAusdriskScore } from '../../domain/body.ts'
import { isActive } from '../../domain/follow-up.ts'
import type { MemberId } from '../../domain/front-door.ts'
import { serviceDue } from '../../domain/long-haul.ts'
import { BODY_MEASURES, type BodyMeasure } from '../../domain/points.ts'
import { checkDue, latestSnoreCheck, outcomeInfo } from '../../domain/snore-check.ts'
import { agoLabel } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { RowLink, SectionTitle } from '../../ui/Card.tsx'
import { Dot, Lamp } from '../../ui/Lamp.tsx'
import { Sparkline } from '../../ui/LineChart.tsx'
import { Disclaimer } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { MEASURE_ROUTES, measureNow, type MeasureNow } from './summary.ts'
import { partAvailable, useStand } from './use-stand.ts'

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
  const stand = useStand()
  const [whoOpen, setWhoOpen] = useState(false)

  if (!settings || !entries || !risks || !snoreChecks || !followUps || !stand) return <Screen title={t('body.title')} action={<MoreButton />}>{null}</Screen>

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

  // Every number and check, in the order the three lights list them. With the lights switched off, the old order.
  const grouped = f.whereYouStand
  const lightOf: Record<MemberId, Light | null> = {
    sleep: dials.find((d) => d.measure === 'sleep')?.band?.light ?? null,
    snore: snoreInfo?.light ?? null,
    waist: dials.find((d) => d.measure === 'waist')?.band?.light ?? null,
    bp: dials.find((d) => d.measure === 'bp')?.band?.light ?? null,
    weight: dials.find((d) => d.measure === 'weight')?.band?.light ?? null,
    diabetes: riskBand?.light ?? null,
  }
  // The row of lights at the top: one group for each goal. With the goals switched off, one group in the old order.
  const clusterGroups: MemberId[][] = grouped ? content.frontDoor.goals.map((goal) => (goal.members as readonly MemberId[]).filter(partAvailable)) : [[...BODY_MEASURES, 'diabetes']]

  // Nothing logged yet: one short card, so a new driver does not meet a wall of empty dials.
  const emptyTile = (id: MemberId, label: string, title: string, hint: string, to: string) => (
    <button key={id} type="button" onClick={() => navigate(to)} className="flex w-full items-center gap-4 rounded-2xl border border-line bg-surface p-4 text-left active:bg-raised">
      <Lamp light={null} size="md" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-muted">{label}</span>
        <span className="block text-lg font-bold">{title}</span>
        <span className="block text-sm text-muted">{hint}</span>
      </span>
      <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
    </button>
  )

  const dialTile = (d: MeasureNow) =>
    d.valueText ? (
      <button key={d.measure} type="button" onClick={() => navigate(`/body/${MEASURE_ROUTES[d.measure]}`)} className="w-full rounded-2xl border border-line bg-surface p-4 text-left active:bg-raised">
        <span className="flex items-center gap-4">
          <Lamp light={d.band?.light ?? null} size="lg" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-muted">
              {t(`body.measure.${d.measure}`)}
              {d.measure === 'sleep' && d.sleepAverage !== null ? ` · ${t('body.sleepAverageShort', { count: content.sleep.averageOverDays })}` : ''}
            </span>
            <span className="block">
              <span className="text-3xl font-bold">{d.valueText}</span> <span className="text-muted">{unit(d.measure)}</span>
            </span>
          </span>
          <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
        </span>
        <span className="mt-3 flex items-end justify-between gap-3">
          <span className="min-w-0">
            <span className="block font-bold">{d.band ? d.band.title : d.needs ? t(`body.needs.${d.needs}`) : t('body.noLight')}</span>
            <span className="block text-sm text-muted">{d.latest ? agoLabel(d.latest.localDate, today, t, i18n.language) : null}</span>
            {d.startedAt ? <span className="block text-sm text-muted">{t('body.startedAt', { value: d.startedAt, unit: unit(d.measure) })}</span> : null}
            {due(serviceNow.includes(d.measure))}
          </span>
          <Sparkline values={d.trend} />
        </span>
      </button>
    ) : (
      emptyTile(d.measure, t(`body.measure.${d.measure}`), t('body.nothingYet'), t('body.tapToAdd'), `/body/${MEASURE_ROUTES[d.measure]}`)
    )

  const diabetesTile =
    lastRisk && riskBand ? (
      <button key="diabetes" type="button" onClick={() => navigate('/diabetes-check')} className="w-full rounded-2xl border border-line bg-surface p-4 text-left active:bg-raised">
        <span className="flex items-center gap-4">
          <Lamp light={riskBand.light} size="lg" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-muted">{t('body.measure.diabetes')}</span>
            <span className="block">
              <span className="text-3xl font-bold">{lastRisk.score}</span> <span className="text-muted">{t('diabetes.scoreUnit')}</span>
            </span>
          </span>
          <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
        </span>
        <span className="mt-3 block">
          <span className="block font-bold">{riskBand.title}</span>
          <span className="block text-sm text-muted">{agoLabel(lastRisk.localDate, today, t, i18n.language)}</span>
          {due(riskDue)}
        </span>
      </button>
    ) : (
      emptyTile('diabetes', t('body.measure.diabetes'), t('body.nothingYet'), t('diabetes.tileHint'), '/diabetes-check')
    )

  const snoreTile =
    lastSnore && snoreInfo ? (
      <button key="snore" type="button" onClick={() => navigate('/snore-check')} className="w-full rounded-2xl border border-line bg-surface p-4 text-left active:bg-raised">
        <span className="flex items-center gap-4">
          <Lamp light={snoreInfo.light} size="lg" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-muted">{content.snoreCheck.name}</span>
            <span className="block text-xl font-bold">{snoreInfo.title}</span>
          </span>
          <ChevronRight aria-hidden className="size-6 shrink-0 text-muted" />
        </span>
        <span className="mt-3 block">
          <span className="block text-sm text-muted">{agoLabel(lastSnore.localDate, today, t, i18n.language)}</span>
          {due(snoreDue)}
        </span>
      </button>
    ) : (
      emptyTile('snore', content.snoreCheck.name, t('snore.notDone'), t('snore.tileHint'), '/snore-check')
    )

  const tileFor = (id: MemberId): ReactNode => {
    if (id === 'diabetes') return diabetesTile
    if (id === 'snore') return snoreTile
    const dial = dials.find((d) => d.measure === id)
    return dial ? dialTile(dial) : null
  }

  return (
    <Screen title={t('body.title')} subtitle={t('body.subtitle')} action={<MoreButton />}>
      {/* Each light sits in a slot as wide as the longest label, so two labels never run together.
          When the slots do not fit in one row (a small phone, or bigger text) the row breaks between the goals. */}
      <section aria-label={t('body.clusterLabel')} className="rounded-3xl border border-line bg-raised px-2 py-4">
        <div className="flex flex-wrap justify-evenly gap-y-4">
          {clusterGroups.map((group) => (
            <ul key={group.join('-')} className="flex flex-wrap justify-center gap-y-4">
              {group.map((id) => (
                <li key={id} className="flex min-w-[3.2rem] flex-col items-center gap-2 text-center">
                  <Lamp light={lightOf[id]} size="md" />
                  <span className="text-xs font-bold tracking-tight">{t(`body.short.${id}`)}</span>
                  <span className="sr-only">{t(`body.light.${lightOf[id] ?? 'none'}`)}</span>
                </li>
              ))}
            </ul>
          ))}
        </div>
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

      {grouped ? (
        stand.goals.map(({ goal, now }) => {
          // A program that suits this goal: the driver's own if it is one of them, otherwise the best fit.
          const fits: readonly string[] = goal.programs
          const mine = fits.includes(settings.programId ?? '')
          const program = content.programs.items.find((p) => p.id === (mine ? settings.programId : fits[0]))
          return (
            <section key={goal.id} aria-label={goal.name} className="mt-6">
              <SectionTitle
                action={
                  <span className="flex items-center gap-2 text-sm font-bold text-muted">
                    {now.light ? <Dot light={now.light} /> : null}
                    {t(`body.light.${now.light ?? 'none'}`)}
                  </span>
                }
              >
                {goal.name}
              </SectionTitle>
              <div className="flex flex-col gap-3">
                {(goal.members as readonly MemberId[]).filter(partAvailable).map(tileFor)}
                {program ? (
                  <RowLink
                    icon={<Activity aria-hidden className="size-7 text-brand" />}
                    title={mine ? content.frontDoor.plan.onIt : content.frontDoor.plan.forGoal}
                    text={program.name}
                    right={<ChevronRight aria-hidden className="size-6 text-muted" />}
                    onClick={() => navigate(`/programs/${program.id}`)}
                  />
                ) : null}
              </div>
            </section>
          )
        })
      ) : (
        <>
          <SectionTitle>{t('body.numbersTitle')}</SectionTitle>
          <div className="flex flex-col gap-3">
            {dials.map(dialTile)}
            {diabetesTile}
            {f.snoreCheck ? snoreTile : null}
          </div>
        </>
      )}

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
