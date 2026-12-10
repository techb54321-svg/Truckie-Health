/**
 * Logging sleep with one tap: a grid of big buttons, one for each whole hour.
 * The question, the hours on offer and the two end labels ("3 or less", "10 or more")
 * live in health-content/front-door.ts.
 */
import { Check } from 'lucide-react'
import { useContent } from '../app/hooks.ts'

export function SleepTap({ label, value, onPick, disabled }: { label: string; value: number | null; onPick: (hours: number) => void; disabled?: boolean }) {
  const { frontDoor } = useContent()
  const { hours, lowestLabel, highestLabel } = frontDoor.sleepTap
  return (
    <div role="group" aria-label={label} className="grid grid-cols-4 gap-2">
      {hours.map((h, i) => {
        const selected = value === h
        return (
          <button
            key={h}
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onPick(h)}
            className={`flex min-h-16 flex-col items-center justify-center rounded-2xl border-2 px-1 py-2 text-center font-bold leading-tight ${selected ? 'border-brand bg-brand text-on-brand' : 'border-line bg-raised'}`}
          >
            {i === 0 || i === hours.length - 1 ? <span className="text-base">{i === 0 ? lowestLabel : highestLabel}</span> : <span className="text-2xl">{h}</span>}
            {selected ? <Check aria-hidden className="size-4" strokeWidth={4} /> : null}
          </button>
        )
      })}
    </div>
  )
}
