/** Small building blocks: on/off switch, number picker, choice chips, progress bar, text box. */
import { Minus, Plus } from 'lucide-react'
import { useId, type InputHTMLAttributes, type ReactNode } from 'react'

export function Toggle({ checked, onChange, label, text, disabled }: { checked: boolean; onChange: (next: boolean) => void; label: string; text?: string; disabled?: boolean }) {
  const id = useId()
  return (
    <div className={`flex items-center gap-4 ${disabled ? 'opacity-50' : ''}`}>
      <div className="min-w-0 flex-1">
        <span id={id} className="block font-bold">
          {label}
        </span>
        {text ? <span className="block text-sm text-muted">{text}</span> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        // The button is taller than the switch drawn inside it, so it is easy to hit with a thumb.
        className="flex min-h-12 w-[4.5rem] shrink-0 items-center"
      >
        <span className={`relative block h-10 w-full rounded-full border-2 transition-colors ${checked ? 'border-brand bg-brand' : 'border-line bg-raised'}`}>
          <span className={`absolute top-1 size-7 rounded-full transition-all ${checked ? 'left-[2.4rem] bg-on-brand' : 'left-1 bg-muted'}`} />
        </span>
      </button>
    </div>
  )
}

export interface StepperProps {
  label: string
  unit?: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (next: number) => void
  minusLabel: string
  plusLabel: string
}

/** Big plus and minus buttons, with a number box in the middle for typing a value directly. */
export function Stepper({ label, unit, value, min, max, step = 1, onChange, minusLabel, plusLabel }: StepperProps) {
  const id = useId()
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n / step) * step))
  const decimals = step < 1 ? 1 : 0
  return (
    <div>
      <label htmlFor={id} className="mb-2 block font-bold">
        {label}
      </label>
      <div className="flex items-center gap-3">
        <button type="button" aria-label={minusLabel} onClick={() => onChange(clamp(value - step))} className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-line bg-raised active:scale-95">
          <Minus aria-hidden className="size-8" />
        </button>
        <div className="flex min-w-0 flex-1 items-baseline justify-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2">
          <input
            id={id}
            type="number"
            inputMode="decimal"
            min={min}
            max={max}
            step={step}
            value={Number.isFinite(value) ? Number(value.toFixed(decimals)) : ''}
            onChange={(e) => {
              const n = Number(e.target.value)
              if (e.target.value !== '' && Number.isFinite(n)) onChange(n)
            }}
            onBlur={() => onChange(clamp(value))}
            className="w-full min-w-0 bg-transparent text-center text-4xl font-bold outline-none"
          />
          {unit ? <span className="shrink-0 text-muted">{unit}</span> : null}
        </div>
        <button type="button" aria-label={plusLabel} onClick={() => onChange(clamp(value + step))} className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-line bg-raised active:scale-95">
          <Plus aria-hidden className="size-8" />
        </button>
      </div>
    </div>
  )
}

export function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: readonly { id: T; label: string; icon?: ReactNode }[]; value: T; onChange: (next: T) => void }) {
  return (
    <div role="group" aria-label={label} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`flex min-h-12 shrink-0 items-center gap-2 rounded-full border px-4 font-bold ${value === o.id ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface text-ink'}`}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100)
  return (
    <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-3 w-full overflow-hidden rounded-full bg-raised">
      <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
    </div>
  )
}

export interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  hint?: string
  error?: string | null
}

export function Field({ label, hint, error, className = '', ...rest }: FieldProps) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-bold">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`min-h-14 w-full rounded-2xl border bg-surface px-4 text-lg outline-none focus:border-brand ${error ? 'border-stop' : 'border-line'} ${className}`}
        {...rest}
      />
      {hint && !error ? (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm font-bold text-stop">
          {error}
        </p>
      ) : null}
    </div>
  )
}
