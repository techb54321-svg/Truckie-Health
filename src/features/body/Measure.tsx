/**
 * One body check number in detail: the latest reading with its light and message,
 * history over time, every reading in a list, and a big "Add a reading" button.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate, useParams } from 'react-router'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useSettings, useToday } from '../../app/hooks.ts'
import type { BodyEntry } from '../../data/types.ts'
import { classifyBp, classifyWaist, classifyWeight, inRange, type BandResult } from '../../domain/body.ts'
import { addDays, type LocalDate } from '../../domain/dates.ts'
import { pointsRules, type BodyMeasure } from '../../domain/points.ts'
import { agoLabel, formatDate, formatNumber } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { Card, SectionTitle } from '../../ui/Card.tsx'
import { Chips, Stepper } from '../../ui/Controls.tsx'
import { Dot, Lamp } from '../../ui/Lamp.tsx'
import { LineChart, type ChartSeries } from '../../ui/LineChart.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { cardForAction, Disclaimer, SafetyCardView } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { measureFromRoute, measureNow, sleepPerDay } from './summary.ts'
import { useWayBack } from './way-back.ts'

type Range = '1m' | '3m' | '1y' | 'all'
const RANGE_DAYS: Record<Exclude<Range, 'all'>, number> = { '1m': 30, '3m': 91, '1y': 365 }
/** How much of the side scale a chart always shows, so small changes are not drawn as big swings. */
const CHART_MIN_SPAN: Record<BodyMeasure, number> = { bp: 40, waist: 10, weight: 10, sleep: 4 }

/** The last reading of each day, oldest first. */
function perDay(entries: readonly BodyEntry[], pick: (e: BodyEntry) => number | null): { date: LocalDate; value: number }[] {
  const byDay = new Map<LocalDate, number>()
  for (const e of [...entries].sort((a, b) => a.takenAt.localeCompare(b.takenAt))) {
    const value = pick(e)
    if (value !== null) byDay.set(e.localDate, value)
  }
  return [...byDay.entries()].map(([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date))
}

export function Measure() {
  const { t, i18n } = useTranslation()
  const { measure: route } = useParams()
  const measure = measureFromRoute(route)
  const navigate = useNavigate()
  const repo = useRepo()
  const content = useContent()
  const today = useToday()
  const settings = useSettings()
  const wayBack = useWayBack()
  const { showAwards } = useToast()
  const all = useLiveQuery(() => repo.db.bodyEntries.toArray(), [repo])
  const [pickedRange, setRange] = useState<Range | null>(null)
  const [adding, setAdding] = useState(false)
  /** A reading was saved on this visit. Opened from Today, the way back then becomes the main button. */
  const [justSaved, setJustSaved] = useState(false)
  const [deleting, setDeleting] = useState<BodyEntry | null>(null)
  const [first, setFirst] = useState(0)
  const [second, setSecond] = useState(0)
  const [height, setHeight] = useState<number>(content.weight.heightInput.start)
  const [problem, setProblem] = useState<string | null>(null)
  const [heightProblem, setHeightProblem] = useState(false)

  if (!measure) return <Navigate to="/body" replace />
  const title = t(`body.measure.${measure}`)
  if (!settings || !all) return <Screen title={title} back={wayBack.to}>{null}</Screen>

  const mine = all.filter((e) => e.measure === measure && !e.deleted).sort((a, b) => b.takenAt.localeCompare(a.takenAt))
  const now = measureNow(content, measure, all, settings, today)
  const locale = i18n.language
  const n = (value: number) => formatNumber(value, locale, 1)
  const unit = measure === 'bp' ? content.bloodPressure.unit : measure === 'waist' ? content.waist.unit : measure === 'weight' ? content.weight.unit : t('body.sleepUnit')
  const limits = measure === 'waist' ? content.waist.input : measure === 'weight' ? content.weight.input : content.sleep.input
  const step = measure === 'sleep' ? content.sleep.input.step : measure === 'weight' ? 0.5 : 1
  const howTo: readonly string[] = measure === 'bp' ? content.bloodPressure.howTo : measure === 'waist' ? content.waist.howTo : []

  const bandFor = (e: BodyEntry): BandResult | null => {
    if (measure === 'bp') return e.systolic !== null && e.diastolic !== null ? classifyBp(content.bloodPressure, e.systolic, e.diastolic) : null
    if (e.value === null) return null
    if (measure === 'waist') return classifyWaist(content.waist, e.value, settings.sex)
    if (measure === 'weight') return classifyWeight(content.weight, e.value, settings.heightCm)
    return null
  }
  const valueOf = (e: BodyEntry) => (measure === 'bp' ? `${e.systolic}/${e.diastolic}` : e.value === null ? '' : n(e.value))

  const series: ChartSeries[] =
    measure === 'bp'
      ? [
          { id: 'systolic', label: t('body.systolic'), colour: 'series-1', points: perDay(mine, (e) => e.systolic) },
          { id: 'diastolic', label: t('body.diastolic'), colour: 'series-2', points: perDay(mine, (e) => e.diastolic) },
        ]
      : [{ id: measure, label: title, colour: 'series-1', points: measure === 'sleep' ? sleepPerDay(mine) : perDay(mine, (e) => e.value) }]
  const earliest = series.flatMap((s) => s.points.map((p) => p.date)).sort()[0] ?? today
  // Until the driver picks a range: show everything, or the last year once there is more than a year of it.
  const range: Range = pickedRange ?? (earliest >= addDays(today, -RANGE_DAYS['1y']) ? 'all' : '1y')
  const from = range === 'all' ? (earliest < today ? earliest : addDays(today, -7)) : addDays(today, -RANGE_DAYS[range])
  const hasChart = series.some((s) => s.points.some((p) => p.date >= from))

  const openAdd = () => {
    const last = mine[0]
    if (measure === 'bp') {
      setFirst(last?.systolic ?? content.bloodPressure.input.systolic.start)
      setSecond(last?.diastolic ?? content.bloodPressure.input.diastolic.start)
    } else {
      setFirst(last?.value ?? limits.start)
    }
    setProblem(null)
    setAdding(true)
  }

  const save = async () => {
    if (measure === 'bp') {
      const ok = inRange(first, content.bloodPressure.input.systolic) && inRange(second, content.bloodPressure.input.diastolic)
      if (!ok) return setProblem(t('body.outOfRange'))
      if (second >= first) return setProblem(t('body.bpOrder'))
      showAwards((await repo.addBodyEntry({ measure, systolic: Math.round(first), diastolic: Math.round(second) })).earned)
    } else {
      if (!inRange(first, limits)) return setProblem(t('body.outOfRange'))
      showAwards((await repo.addBodyEntry({ measure, value: Math.round(first * 10) / 10 })).earned)
    }
    setAdding(false)
    setJustSaved(true)
  }

  const saveHeight = () => {
    const ok = inRange(height, content.weight.heightInput)
    setHeightProblem(!ok)
    if (ok) void repo.saveSettings({ heightCm: Math.round(height) })
  }

  const safetyCard = now.band ? cardForAction(content.safety, now.band.action) : null
  const shortNight = measure === 'sleep' && now.latest?.value != null && now.latest.localDate === today && now.latest.value < content.sleep.shortNight.belowHours

  return (
    <Screen
      title={title}
      back={wayBack.to}
      footer={
        wayBack.toToday && justSaved ? (
          // A check opened from Today, now done: the next step is back on Today.
          <div className="flex flex-col gap-2">
            <Button size="xl" full onClick={() => void navigate(wayBack.to)}>
              {t('common.backToToday')}
            </Button>
            <Button size="md" variant="ghost" full icon={<Plus aria-hidden className="size-5" />} onClick={openAdd}>
              {t(`body.add.${measure}`)}
            </Button>
          </div>
        ) : (
          <Button size="xl" full icon={<Plus aria-hidden className="size-7" />} onClick={openAdd}>
            {t(`body.add.${measure}`)}
          </Button>
        )
      }
    >
      <Card>
        <div className="flex items-center gap-4">
          <Lamp light={now.band?.light ?? null} size="lg" />
          <div className="min-w-0 flex-1">
            {now.valueText && now.latest ? (
              <>
                <p className="text-sm text-muted">{measure === 'sleep' && now.sleepAverage !== null ? t('body.sleepAverageLabel', { count: content.sleep.averageOverDays }) : t('body.latest')}</p>
                <p>
                  <span className="text-4xl font-bold">{now.valueText}</span> <span className="text-lg text-muted">{unit}</span>
                </p>
                <p className="text-sm text-muted">{agoLabel(now.latest.localDate, today, t, locale)}</p>
              </>
            ) : (
              <>
                <p className="text-xl font-bold">{t('body.nothingYet')}</p>
                <p className="text-muted">{t(`body.empty.${measure}`)}</p>
              </>
            )}
          </div>
        </div>
        {now.valueText && now.latest ? (
          <div className="mt-3">
            {now.band ? (
              <>
                <p className="text-lg font-bold">{now.band.title}</p>
                <p>{now.band.advice}</p>
              </>
            ) : (
              <p className="text-muted">{now.needs ? t(`body.needs.${now.needs}`) : t('body.noLight')}</p>
            )}
            {measure === 'weight' && now.bmi !== null ? (
              <p className="mt-2 text-sm text-muted">
                {t('body.bmiLine', { bmi: n(now.bmi) })} {content.weight.note}
              </p>
            ) : null}
          </div>
        ) : null}
      </Card>

      {safetyCard ? (
        <div className="mt-3">
          <SafetyCardView id={safetyCard} showSigns />
        </div>
      ) : null}
      {shortNight ? (
        <div className="mt-3">
          <SafetyCardView id={content.sleep.shortNight.card} />
        </div>
      ) : null}

      {measure === 'waist' && now.latest && !settings.sex ? (
        <Card className="mt-3">
          <p className="font-bold">{t('body.sexQuestion')}</p>
          <p className="mb-3 text-sm text-muted">{t('body.sexWhy')}</p>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={() => void repo.saveSettings({ sex: 'male' })}>
              {t('body.sexMale')}
            </Button>
            <Button variant="secondary" onClick={() => void repo.saveSettings({ sex: 'female' })}>
              {t('body.sexFemale')}
            </Button>
          </div>
        </Card>
      ) : null}
      {measure === 'weight' && now.latest && !settings.heightCm ? (
        <Card className="mt-3 flex flex-col gap-3">
          <Stepper label={t('body.heightQuestion')} unit={t('body.heightUnit')} value={height} min={content.weight.heightInput.min} max={content.weight.heightInput.max} onChange={setHeight} minusLabel={t('common.less')} plusLabel={t('common.more')} />
          {heightProblem ? (
            <p role="alert" className="font-bold text-stop">
              {t('body.outOfRange')}
            </p>
          ) : null}
          <p className="text-sm text-muted">{t('body.heightWhy')}</p>
          <Button variant="secondary" onClick={saveHeight}>
            {t('common.save')}
          </Button>
        </Card>
      ) : null}

      {/* Nothing logged yet: no empty chart and no empty list. How to measure comes straight after. */}
      {mine.length === 0 ? (
        measure === 'sleep' ? (
          <p className="mt-3 text-sm text-muted">{content.sleep.recommended}</p>
        ) : null
      ) : (
        <>
          <SectionTitle>{t('body.historyTitle')}</SectionTitle>
          <Chips
            wrap
            label={t('body.rangeLabel')}
            value={range}
            onChange={setRange}
            options={[
              { id: '1m', label: t('body.range.1m') },
              { id: '3m', label: t('body.range.3m') },
              { id: '1y', label: t('body.range.1y') },
              { id: 'all', label: t('body.range.all') },
            ]}
          />
          <Card className="mt-2">
            {hasChart ? (
              <LineChart
                series={series}
                from={from}
                to={today}
                label={t('body.chartLabel', { measure: title })}
                hint={t('body.chartHint')}
                formatValue={n}
                formatDate={(d) => formatDate(d, locale, { day: 'numeric', month: 'short' })}
                minSpan={CHART_MIN_SPAN[measure]}
              />
            ) : (
              <p className="py-6 text-center text-muted">{t('body.noHistory')}</p>
            )}
            {measure === 'sleep' ? <p className="mt-2 text-sm text-muted">{content.sleep.recommended}</p> : null}
          </Card>

          <SectionTitle>{t('body.readingsTitle')}</SectionTitle>
          <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
            {mine.slice(0, 60).map((e) => {
              const band = bandFor(e)
              return (
                <li key={e.id} className="flex items-center gap-3 py-2 pl-4 pr-2">
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-bold">
                      {valueOf(e)} <span className="text-sm font-normal text-muted">{unit}</span>
                    </span>
                    <span className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
                      {formatDate(e.localDate, locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                      {band ? (
                        <span className="flex items-center gap-1">
                          <Dot light={band.light} /> {band.title}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <button type="button" aria-label={t('body.deleteReading')} onClick={() => setDeleting(e)} className="flex size-12 shrink-0 items-center justify-center rounded-full text-muted active:bg-raised">
                    <Trash2 aria-hidden className="size-6" />
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {howTo.length > 0 ? (
        <>
          <SectionTitle>{t('body.howToTitle')}</SectionTitle>
          <Card>
            <ol className="list-decimal space-y-1 pl-6">
              {howTo.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
          </Card>
        </>
      ) : null}
      {measure === 'sleep' ? (
        <>
          <SectionTitle>{content.sleep.apnoeaSigns.title}</SectionTitle>
          <Card>
            <p>{content.sleep.apnoeaSigns.text}</p>
          </Card>
        </>
      ) : null}

      <p className="mt-6 text-sm text-muted">{t('body.pointsNote', { points: pointsRules.awards.body })}</p>
      <Disclaimer />

      <Sheet title={t(`body.add.${measure}`)} open={adding} onClose={() => setAdding(false)}>
        <div className="flex flex-col gap-5">
          {measure === 'bp' ? (
            <>
              <Stepper label={t('body.systolicLong')} value={first} min={content.bloodPressure.input.systolic.min} max={content.bloodPressure.input.systolic.max} onChange={setFirst} minusLabel={t('common.less')} plusLabel={t('common.more')} />
              <Stepper label={t('body.diastolicLong')} value={second} min={content.bloodPressure.input.diastolic.min} max={content.bloodPressure.input.diastolic.max} onChange={setSecond} minusLabel={t('common.less')} plusLabel={t('common.more')} />
            </>
          ) : (
            <Stepper label={t(`body.inputLabel.${measure}`)} unit={unit} value={first} min={limits.min} max={limits.max} step={step} onChange={setFirst} minusLabel={t('common.less')} plusLabel={t('common.more')} />
          )}
          {problem ? (
            <p role="alert" className="font-bold text-stop">
              {problem}
            </p>
          ) : null}
          <p className="text-sm text-muted">{t('body.savedForToday')}</p>
          <Button size="xl" full onClick={() => void save()}>
            {t('common.save')}
          </Button>
        </div>
      </Sheet>

      <Sheet title={t('body.deleteTitle')} open={deleting !== null} onClose={() => setDeleting(null)}>
        <p className="mb-4">{t('body.deleteText')}</p>
        <div className="flex flex-col gap-3">
          <Button
            variant="danger"
            size="lg"
            full
            onClick={() => {
              if (deleting) void repo.deleteBodyEntry(deleting.id)
              setDeleting(null)
            }}
          >
            {t('common.delete')}
          </Button>
          <Button variant="secondary" size="lg" full onClick={() => setDeleting(null)}>
            {t('common.cancel')}
          </Button>
        </div>
      </Sheet>
    </Screen>
  )
}
