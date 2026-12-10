import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** A panel that slides up from the bottom, for a quick job like adding a reading or confirming something. */
export function Sheet({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const { t } = useTranslation()
  const panel = useRef<HTMLDivElement>(null)
  // The newest "close" action, kept to one side so the effect below only runs when the sheet opens.
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  }, [onClose])

  // Only when the sheet opens: move focus into it. Doing this on every redraw would pull the
  // cursor (and the phone keyboard) out of a number box after each key.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      // Not while "Are you parked?" is covering the app: nothing behind that question can be used.
      if (e.key === 'Escape' && !panel.current?.closest('[inert]')) close.current()
    }
    document.addEventListener('keydown', onKey)
    panel.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60" onClick={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="rise max-h-[92%] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-line bg-bg px-4 pt-4 outline-none"
        style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
      >
        <div className="mb-3 flex items-center gap-3">
          <h2 className="min-w-0 flex-1 text-xl font-bold">{title}</h2>
          <button type="button" aria-label={t('common.close')} onClick={onClose} className="flex size-12 items-center justify-center rounded-full bg-raised">
            <X aria-hidden className="size-6" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
