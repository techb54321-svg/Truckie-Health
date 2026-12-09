import type { HTMLAttributes, ReactNode } from 'react'

export function Card({ className = '', children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`rounded-2xl border border-line bg-surface p-4 ${className}`} {...rest}>
      {children}
    </div>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-end justify-between gap-3 first:mt-0">
      <h2 className="text-lg font-bold">{children}</h2>
      {action}
    </div>
  )
}

/** A full-width row that goes somewhere when tapped. */
export function RowLink({ icon, title, text, right, onClick }: { icon?: ReactNode; title: string; text?: string; right?: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left active:bg-raised">
      {icon ? <span className="shrink-0">{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{title}</span>
        {text ? <span className="block text-sm text-muted">{text}</span> : null}
      </span>
      {right}
    </button>
  )
}
