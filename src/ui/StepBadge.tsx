import { Check } from 'lucide-react'

/** The round number at the start of a step. It turns into a tick when the step is done. */
export function StepBadge({ number, done, next = false }: { number: number; done: boolean; next?: boolean }) {
  const look = done ? 'border-brand bg-brand text-on-brand' : next ? 'border-brand text-brand' : 'border-line text-muted'
  return (
    <span aria-hidden className={`flex size-10 shrink-0 items-center justify-center rounded-full border-2 text-lg font-bold ${look}`}>
      {done ? <Check className="size-6" strokeWidth={3} /> : number}
    </span>
  )
}
