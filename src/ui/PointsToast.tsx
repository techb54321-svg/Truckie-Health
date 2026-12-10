/** The little "+10 points" pop-up shown after the driver does something. */
import { Star } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { totalPoints, type Award } from '../domain/points.ts'

interface ToastValue {
  /** Shows the points just earned. Does nothing if the list is empty. */
  showAwards: (awards: readonly Award[]) => void
  showMessage: (text: string) => void
}

const Ctx = createContext<ToastValue>({ showAwards: () => {}, showMessage: () => {} })

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [toast, setToast] = useState<{ id: number; text: string; star: boolean } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const counter = useRef(0)

  // The pop-up clears itself after a moment. If the app is closed first, the timer goes with it.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  const show = useCallback((text: string, star: boolean) => {
    if (timer.current) clearTimeout(timer.current)
    setToast({ id: ++counter.current, text, star })
    timer.current = setTimeout(() => setToast(null), 2600)
  }, [])

  const value = useMemo<ToastValue>(
    () => ({
      showAwards: (awards) => {
        if (awards.length === 0) return
        const points = totalPoints(awards)
        const streak = awards.find((a) => a.kind === 'streak')
        const allFive = awards.find((a) => a.kind === 'checkin_all')
        const text = streak ? t('points.toastStreak', { points }) : allFive ? t('points.toastAllFive', { points }) : t('points.toast', { points })
        show(text, true)
      },
      showMessage: (text) => show(text, false),
    }),
    [show, t],
  )

  return (
    <Ctx.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-4">
        {toast ? (
          <div key={toast.id} className="pop flex items-center gap-2 rounded-full border border-line bg-raised px-5 py-3 text-lg font-bold shadow-lg">
            {toast.star ? <Star aria-hidden className="size-6 fill-brand text-brand" /> : null}
            {toast.text}
          </div>
        ) : null}
      </div>
    </Ctx.Provider>
  )
}

export function useToast(): ToastValue {
  return useContext(Ctx)
}
