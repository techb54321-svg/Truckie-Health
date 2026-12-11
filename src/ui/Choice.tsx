/** One choice in a list where only one can be picked: a big card with a round tick on the right. */
import { Check } from 'lucide-react'
import type { ReactNode } from 'react'

export function Choice({ selected, onSelect, icon, tag, title, text, note }: { selected: boolean; onSelect: () => void; icon?: ReactNode; tag?: string; title: string; text: string; note?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex min-h-20 w-full items-center gap-4 rounded-2xl border-2 p-4 text-left ${selected ? 'border-brand bg-brand/10' : 'border-line bg-surface'}`}
    >
      {icon}
      <span className="min-w-0 flex-1">
        {tag ? <span className="block text-sm font-bold text-brand">{tag}</span> : null}
        <span className="block text-lg font-bold">{title}</span>
        <span className="block text-muted">{text}</span>
        {note ? <span className="mt-1 block">{note}</span> : null}
      </span>
      <span aria-hidden className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 ${selected ? 'border-brand bg-brand text-on-brand' : 'border-line'}`}>
        {selected ? <Check className="size-5" strokeWidth={3} /> : null}
      </span>
    </button>
  )
}
