/**
 * A simple history chart: one or two lines over time.
 *
 * Made to be read at a glance: thin lines, a clear dot on the latest reading with its
 * number beside it, faint grid lines, and a pop-up with the exact numbers when a day is
 * touched (or chosen with the arrow keys). Line colours come from app.settings.ts and are
 * never the traffic-light colours. The list of readings under each chart is the same
 * information as a table.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { addDays, daysBetween, type LocalDate } from '../domain/dates.ts'

export interface ChartPoint {
  date: LocalDate
  value: number
}

export interface ChartSeries {
  id: string
  label: string
  colour: 'series-1' | 'series-2'
  points: ChartPoint[]
}

export interface LineChartProps {
  series: ChartSeries[]
  /** First and last day shown. */
  from: LocalDate
  to: LocalDate
  /** Read out by screen readers, for example "Blood pressure over the last 3 months". */
  label: string
  formatValue: (value: number) => string
  formatDate: (date: LocalDate) => string
  /** Words for the keyboard hint read to screen-reader users. */
  hint: string
  /**
   * The smallest stretch of values the side scale may cover. It stops a small change
   * (say one centimetre) from being drawn as a dramatic climb or drop.
   */
  minSpan?: number
}

const HEIGHT = 220
const PAD = { top: 14, right: 46, bottom: 26, left: 38 }
const STROKE: Record<ChartSeries['colour'], string> = { 'series-1': 'var(--c-series-1)', 'series-2': 'var(--c-series-2)' }

/** Round numbers for the scale up the side: 0, 50, 100 rather than 0, 47, 94. */
export function niceScale(min: number, max: number, lines = 4): { min: number; max: number; ticks: number[] } {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1, ticks: [0, 1] }
  if (min === max) {
    min -= 1
    max += 1
  }
  const rough = (max - min) / lines
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 1000; v += step) ticks.push(Math.round(v * 1000) / 1000)
  return { min: lo, max: hi, ticks }
}

export function LineChart({ series, from, to, label, formatValue, formatDate, hint, minSpan = 0 }: LineChartProps) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(340)
  const [active, setActive] = useState<LocalDate | null>(null)

  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setWidth(Math.max(240, el.clientWidth)))
    observer.observe(el)
    setWidth(Math.max(240, el.clientWidth || 340))
    return () => observer.disconnect()
  }, [])

  const shown = useMemo(
    () =>
      series.map((s) => ({
        ...s,
        points: s.points.filter((p) => p.date >= from && p.date <= to).sort((a, b) => a.date.localeCompare(b.date)),
      })),
    [series, from, to],
  )
  const dates = useMemo(() => [...new Set(shown.flatMap((s) => s.points.map((p) => p.date)))].sort(), [shown])
  const values = shown.flatMap((s) => s.points.map((p) => p.value))
  let lowest = Math.min(...values)
  let highest = Math.max(...values)
  if (highest - lowest < minSpan) {
    const middle = (lowest + highest) / 2
    lowest = Math.max(0, middle - minSpan / 2)
    highest = lowest + minSpan
  }
  const scale = niceScale(lowest, highest)
  const span = Math.max(1, daysBetween(from, to))
  const plotW = width - PAD.left - PAD.right
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const x = (date: LocalDate) => PAD.left + (daysBetween(from, date) / span) * plotW
  const y = (value: number) => PAD.top + (1 - (value - scale.min) / (scale.max - scale.min)) * plotH

  if (values.length === 0) return null

  const nearest = (clientX: number): LocalDate | null => {
    const rect = box.current?.getBoundingClientRect()
    if (!rect || dates.length === 0) return null
    const px = clientX - rect.left
    return dates.reduce((best, d) => (Math.abs(x(d) - px) < Math.abs(x(best) - px) ? d : best), dates[0]!)
  }
  const onPointer = (event: PointerEvent<HTMLDivElement>) => setActive(nearest(event.clientX))
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (dates.length === 0) return
    const at = active ? dates.indexOf(active) : -1
    if (event.key === 'ArrowLeft') setActive(dates[Math.max(0, (at === -1 ? dates.length : at) - 1)]!)
    else if (event.key === 'ArrowRight') setActive(dates[Math.min(dates.length - 1, at + 1)]!)
    else if (event.key === 'Home') setActive(dates[0]!)
    else if (event.key === 'End') setActive(dates[dates.length - 1]!)
    else if (event.key === 'Escape') setActive(null)
    else return
    event.preventDefault()
  }

  // Numbers written beside the latest dots. If two would sit on top of each other, nudge them apart.
  const ends = shown
    .filter((s) => s.points.length > 0)
    .map((s) => {
      const last = s.points[s.points.length - 1]!
      return { id: s.id, cx: x(last.date), cy: y(last.value), labelY: y(last.value), text: formatValue(last.value) }
    })
    .sort((a, b) => a.cy - b.cy)
  for (let i = 1; i < ends.length; i++) {
    const gap = ends[i]!.labelY - ends[i - 1]!.labelY
    if (gap < 15) {
      ends[i - 1]!.labelY -= (15 - gap) / 2
      ends[i]!.labelY += (15 - gap) / 2
    }
  }

  const activeRows = active ? shown.map((s) => ({ s, p: s.points.find((p) => p.date === active) })).filter((r) => r.p !== undefined) : []
  const activeX = active ? x(active) : 0
  const tipLeft = Math.min(Math.max(activeX, 70), width - 70)
  const xLabels = [
    { date: from, anchor: 'start' as const, at: PAD.left },
    ...(span >= 4 && plotW >= 220 ? [{ date: addDays(from, Math.round(span / 2)), anchor: 'middle' as const, at: PAD.left + plotW / 2 }] : []),
    { date: to, anchor: 'end' as const, at: PAD.left + plotW },
  ]

  return (
    <div>
      {shown.length > 1 ? (
        <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {shown.map((s) => (
            <li key={s.id} className="flex items-center gap-2">
              <span aria-hidden className="inline-block h-1 w-5 rounded-full" style={{ background: STROKE[s.colour] }} />
              {s.label}
            </li>
          ))}
        </ul>
      ) : null}
      <div
        ref={box}
        role="group"
        aria-label={`${label}. ${hint}`}
        tabIndex={0}
        onPointerDown={onPointer}
        onPointerMove={onPointer}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
        className="relative w-full touch-pan-y select-none rounded-xl"
      >
        <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} aria-hidden className="block">
          {scale.ticks.map((tick) => (
            <g key={tick}>
              <line x1={PAD.left} x2={PAD.left + plotW} y1={y(tick)} y2={y(tick)} stroke="var(--c-border)" strokeWidth={1} />
              <text x={PAD.left - 6} y={y(tick)} textAnchor="end" dominantBaseline="middle" fontSize={12} fill="var(--c-muted)">
                {formatValue(tick)}
              </text>
            </g>
          ))}
          {xLabels.map((l) => (
            <text key={`${l.date}-${l.anchor}`} x={l.at} y={HEIGHT - 6} textAnchor={l.anchor} fontSize={12} fill="var(--c-muted)">
              {formatDate(l.date)}
            </text>
          ))}
          {shown.map((s) => {
            if (s.points.length === 0) return null
            const path = s.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
            const first = s.points[0]!
            const last = s.points[s.points.length - 1]!
            return (
              <g key={s.id}>
                {shown.length === 1 && s.points.length > 1 ? (
                  <path d={`${path} L${x(last.date).toFixed(1)},${PAD.top + plotH} L${x(first.date).toFixed(1)},${PAD.top + plotH} Z`} fill={STROKE[s.colour]} opacity={0.1} />
                ) : null}
                <path d={path} fill="none" stroke={STROKE[s.colour]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                {s.points.length <= 45
                  ? s.points.slice(0, -1).map((p) => <circle key={p.date} cx={x(p.date)} cy={y(p.value)} r={3} fill={STROKE[s.colour]} />)
                  : null}
                <circle cx={x(last.date)} cy={y(last.value)} r={5} fill={STROKE[s.colour]} stroke="var(--c-surface)" strokeWidth={2} />
              </g>
            )
          })}
          {ends.map((e) => (
            <text key={e.id} x={e.cx + 9} y={e.labelY} dominantBaseline="middle" fontSize={13} fontWeight={700} fill="var(--c-text)">
              {e.text}
            </text>
          ))}
          {active ? (
            <g>
              <line x1={activeX} x2={activeX} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--c-muted)" strokeWidth={1} />
              {activeRows.map(({ s, p }) => (
                <circle key={s.id} cx={activeX} cy={y(p!.value)} r={6} fill={STROKE[s.colour]} stroke="var(--c-surface)" strokeWidth={2} />
              ))}
            </g>
          ) : null}
        </svg>
        {active ? (
          <div className="pointer-events-none absolute top-0 z-10 w-36 -translate-x-1/2 rounded-xl border border-line bg-raised p-2 text-sm shadow-lg" style={{ left: tipLeft }}>
            <p className="font-bold">{formatDate(active)}</p>
            {activeRows.map(({ s, p }) => (
              <p key={s.id} className="flex items-center gap-2">
                <span aria-hidden className="inline-block h-1 w-3 shrink-0 rounded-full" style={{ background: STROKE[s.colour] }} />
                <span className="min-w-0 flex-1 truncate">{s.label}</span>
                <span className="font-bold">{formatValue(p!.value)}</span>
              </p>
            ))}
          </div>
        ) : null}
        <p aria-live="polite" className="sr-only">
          {active ? `${formatDate(active)}: ${activeRows.map(({ s, p }) => `${s.label} ${formatValue(p!.value)}`).join(', ')}` : ''}
        </p>
      </div>
    </div>
  )
}

/** A tiny trend line for a dashboard tile. No scale and no touch: the number beside it does the talking. */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null
  const w = 120
  const h = 32
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const px = (i: number) => 5 + (i / (values.length - 1)) * (w - 10)
  const py = (v: number) => 6 + (1 - (v - min) / range) * (h - 12)
  const path = values.map((v, i) => `${i === 0 ? 'M' : 'L'}${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(' ')
  const lastIndex = values.length - 1
  return (
    <svg viewBox={`0 0 ${w} ${h}`} aria-hidden className="block h-8 w-[7.5rem] shrink-0">
      <path d={path} fill="none" stroke="var(--c-none)" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={px(lastIndex)} cy={py(values[lastIndex]!)} r={4} fill="var(--c-brand)" stroke="var(--c-surface)" strokeWidth={2} />
    </svg>
  )
}
