/**
 * The daily check-in: one question for each health area, each answered with one tap.
 *
 * One question shows at a time, so the screen stays short. The row of five buttons along the
 * top shows which areas are done, and brings a question back to change the answer.
 * The Today screen and the pit stop both use it.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronRight, CircleCheckBig, Frown, Meh, Smile, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AreaId } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useToday } from '../../app/hooks.ts'
import type { CheckinValue } from '../../data/types.ts'
import { AreaIcon } from '../../ui/AreaIcon.tsx'
import { Button } from '../../ui/Button.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { LifelineLine, SafetyCardView } from '../../ui/SafetyCard.tsx'

const FACES: Record<CheckinValue, LucideIcon> = { 1: Frown, 2: Meh, 3: Smile }
const VALUES: CheckinValue[] = [1, 2, 3]
/** How long an answer stays on the screen before the next question comes up, in milliseconds. */
const HOLD_MS = 500

export function QuickCheckin() {
  const { t } = useTranslation()
  const repo = useRepo()
  const content = useContent()
  const today = useToday()
  const { showAwards } = useToast()
  const rows = useLiveQuery(() => repo.db.checkins.where('localDate').equals(today).toArray(), [repo, today])
  // The area the driver asked to see. With none chosen, the next one not answered yet is shown.
  const [picked, setPicked] = useState<AreaId | undefined>(undefined)
  const [holding, setHolding] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  if (!rows) {
    return (
      <p role="status" className="text-muted">
        {t('common.loading')}
      </p>
    )
  }

  const items = content.checkins.items
  const valueOf = (area: AreaId) => rows.find((r) => r.area === area)?.value
  const current: AreaId | undefined = picked ?? items.find((i) => valueOf(i.area) === undefined)?.area
  const item = items.find((i) => i.area === current)
  const value = current ? valueOf(current) : undefined

  const show = (area: AreaId | undefined) => {
    if (timer.current) clearTimeout(timer.current)
    setHolding(false)
    setPicked(area)
  }

  const answer = (area: AreaId, v: CheckinValue) => {
    // The question stays up for a moment so the driver sees the answer land. The buttons rest
    // meanwhile, so a double tap cannot answer the next question by mistake.
    setPicked(area)
    setHolding(true)
    void repo.checkIn(area, v).then(showAwards)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      setHolding(false)
      // A rough answer stays up, with its message, until the driver moves on.
      if (v !== 1) setPicked(undefined)
    }, HOLD_MS)
  }

  return (
    <div>
      <div className="grid grid-cols-5 gap-1.5">
        {items.map((i) => {
          const area: AreaId = i.area
          const v = valueOf(area)
          const name = content.areas.items.find((a) => a.id === area)?.name ?? area
          return (
            <button
              key={area}
              type="button"
              aria-pressed={area === current}
              aria-label={t('today.checkin.chip', { area: name, answer: v ? i.options[v] : t('today.checkin.notYet') })}
              onClick={() => show(area)}
              className={`relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-0.5 py-1.5 ${area === current ? 'border-brand bg-brand/10' : 'border-line bg-raised'}`}
            >
              <AreaIcon area={area} className="size-6" />
              <span className="max-w-full break-words text-center text-xs font-bold leading-tight">{name}</span>
              {v ? (
                <span aria-hidden className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-brand text-on-brand">
                  <Check className="size-3.5" strokeWidth={4} />
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      <div aria-live="polite" className="mt-4">
        {item && current ? (
          <>
            <p className="text-lg font-bold">{item.question}</p>
            <div role="group" aria-label={item.question} className="mt-3 grid grid-cols-3 gap-2">
              {VALUES.map((v) => {
                const Face = FACES[v]
                const selected = value === v
                return (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={selected}
                    disabled={holding}
                    onClick={() => answer(current, v)}
                    className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1 py-2 font-bold ${selected ? 'border-brand bg-brand text-on-brand' : 'border-line bg-raised'}`}
                  >
                    <Face aria-hidden className="size-7" />
                    <span>{item.options[v]}</span>
                  </button>
                )
              })}
            </div>
            {value === 1 ? (
              <div className="mt-3 flex flex-col gap-3">
                <p>{item.afterRough}</p>
                {item.showCard ? <SafetyCardView id={item.showCard} /> : null}
                <Button variant="secondary" size="md" className="self-end" icon={<ChevronRight aria-hidden className="size-5" />} onClick={() => show(undefined)}>
                  {t('today.checkin.next')}
                </Button>
              </div>
            ) : null}
            {current === 'mind' ? <LifelineLine /> : null}
          </>
        ) : (
          <div className="flex items-center gap-3">
            <CircleCheckBig aria-hidden className="size-8 shrink-0 text-brand" />
            <div>
              <p className="font-bold">{t('today.checkin.allDone')}</p>
              <p className="text-sm text-muted">{t('today.checkin.change')}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
