/**
 * The daily check-in: one question for each health area, each answered with one tap.
 *
 * One question shows at a time, with three big answers, and the next one comes up by itself.
 * The slim row of markers along the top shows which areas are done, and brings a question
 * back to change the answer. Step 1 of the day uses it (it sits on the Today screen itself
 * when the guided stretch is switched off).
 *
 * Straight after the Sleep question it asks "About how many hours?", answered with one tap.
 * That number is what the Sleep light is worked out from, so it is asked once a day and
 * never twice: if today's sleep is already logged, the question does not come up.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronRight, CircleCheckBig, Frown, Meh, Smile, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { appSettings, type AreaId } from '../../../app.settings.ts'
import { useRepo } from '../../app/AppState.tsx'
import { useContent, useToday } from '../../app/hooks.ts'
import type { CheckinValue } from '../../data/types.ts'
import { AreaIcon } from '../../ui/AreaIcon.tsx'
import { Button } from '../../ui/Button.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { LifelineLine, SafetyCardView } from '../../ui/SafetyCard.tsx'
import { SleepTap } from '../../ui/SleepTap.tsx'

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
  const sleepToday = useLiveQuery(async () => (await repo.db.bodyEntries.where('localDate').equals(today).toArray()).filter((e) => e.measure === 'sleep' && !e.deleted), [repo, today])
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

  if (!rows || !sleepToday) {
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
  // The hours question belongs to the Sleep light, so it follows that switch.
  const sleepLogged = sleepToday.length > 0
  const hoursWanted = appSettings.features.whereYouStand && !sleepLogged
  const askHours = hoursWanted && current === 'sleep' && value !== undefined
  const sleepTap = content.frontDoor.sleepTap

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
    // After the Sleep question, stay put for "About how many hours?".
    const stay = v === 1 || (area === 'sleep' && hoursWanted)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      setHolding(false)
      // A rough answer stays up, with its message, until the driver moves on.
      if (!stay) setPicked(undefined)
    }, HOLD_MS)
  }

  const logSleep = (hours: number) => {
    void repo.addBodyEntry({ measure: 'sleep', value: hours }).then(({ earned }) => showAwards(earned))
    // Move on, unless a rough answer's message is still up.
    if (value !== 1) show(undefined)
  }

  return (
    <div>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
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
              className={`relative flex min-h-12 min-w-0 items-center justify-center rounded-xl border-2 ${area === current ? 'border-brand bg-brand/10' : v ? 'border-brand/50 bg-raised' : 'border-line bg-raised'}`}
            >
              <AreaIcon area={area} className="size-6" />
              {v ? (
                <span aria-hidden className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-brand text-on-brand">
                  <Check className="size-3.5" strokeWidth={4} />
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      <div aria-live="polite" className="mt-5">
        {item && current ? (
          <>
            <p className="text-sm font-bold text-muted">{t('today.checkin.count', { number: items.findIndex((i) => i.area === current) + 1, total: items.length })}</p>
            <p className="mt-1 text-2xl font-bold leading-tight">{item.question}</p>
            <div role="group" aria-label={item.question} className="mt-4 grid grid-cols-3 gap-2">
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
                    className={`flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-2xl border-2 px-1 py-3 text-lg font-bold leading-tight ${selected ? 'border-brand bg-brand text-on-brand' : 'border-line bg-raised'}`}
                  >
                    <Face aria-hidden className="size-10" />
                    <span>{item.options[v]}</span>
                  </button>
                )
              })}
            </div>
            {askHours ? (
              <div className="mt-4">
                <p className="mb-2 text-lg font-bold">{sleepTap.followUp}</p>
                <SleepTap label={sleepTap.followUp} value={null} onPick={logSleep} disabled={holding} />
              </div>
            ) : null}
            {current === 'sleep' && sleepLogged && appSettings.features.whereYouStand ? (
              <p className="mt-3 flex items-center gap-2 text-sm text-muted">
                <Check aria-hidden className="size-4 shrink-0 text-brand" strokeWidth={3} />
                {sleepTap.logged}
              </p>
            ) : null}
            {value === 1 || askHours ? (
              <div className="mt-3 flex flex-col gap-3">
                {value === 1 ? (
                  <>
                    <p>{item.afterRough}</p>
                    {item.showCard ? <SafetyCardView id={item.showCard} /> : null}
                  </>
                ) : null}
                <Button variant="secondary" size="md" className="self-end" icon={<ChevronRight aria-hidden className="size-5" />} onClick={() => show(undefined)}>
                  {t('today.checkin.next')}
                </Button>
              </div>
            ) : null}
            {current === 'mind' ? <LifelineLine /> : null}
          </>
        ) : (
          <div className="flex items-center gap-3">
            <CircleCheckBig aria-hidden className="size-10 shrink-0 text-brand" />
            <div>
              <p className="text-xl font-bold">{t('today.checkin.allDone')}</p>
              <p className="text-muted">{t('today.checkin.change')}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
