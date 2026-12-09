import { ChevronLeft } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

export interface ScreenProps {
  title: string
  /** Small line under the title. */
  subtitle?: string
  /** Show a back button. Pass a path to go there, true to go back one step, or what to do instead. */
  back?: string | boolean | (() => void)
  /** Something small on the right of the title bar. */
  action?: ReactNode
  /** Pinned to the bottom, above the tab bar. */
  footer?: ReactNode
  children: ReactNode
}

/** The frame every screen sits in: a title bar, scrolling content, and an optional pinned footer. */
export function Screen({ title, subtitle, back, action, footer, children }: ScreenProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const heading = useRef<HTMLHeadingElement>(null)

  // Move focus to the title on each new screen, so screen readers announce it.
  useEffect(() => {
    heading.current?.focus()
  }, [title])

  return (
    <div className="mx-auto flex h-full w-full max-w-xl flex-col">
      <header className="flex items-center gap-2 px-4 pb-2 pt-3">
        {back ? (
          <button
            type="button"
            aria-label={t('common.back')}
            className="-ml-2 flex size-12 shrink-0 items-center justify-center rounded-full active:bg-raised"
            onClick={() => (typeof back === 'function' ? back() : typeof back === 'string' ? navigate(back) : navigate(-1))}
          >
            <ChevronLeft aria-hidden className="size-7" />
          </button>
        ) : null}
        <div className="min-w-0 flex-1">
          <h1 ref={heading} tabIndex={-1} className="line-clamp-2 text-2xl font-bold leading-tight outline-none">
            {title}
          </h1>
          {subtitle ? <p className="text-sm text-muted">{subtitle}</p> : null}
        </div>
        {action}
      </header>
      <main className="flex-1 overflow-y-auto px-4 pb-6 pt-2">{children}</main>
      {footer ? <div className="border-t border-line bg-bg px-4 py-3">{footer}</div> : null}
    </div>
  )
}
