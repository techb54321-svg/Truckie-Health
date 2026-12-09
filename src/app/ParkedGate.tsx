/**
 * Road safety: "Are you parked?"
 *
 * Shown every time the app is opened, and again if it has been in the background for a while.
 * Nothing else in the app can be touched until the driver answers.
 * Answering "I'm driving" locks the app until they say they have parked.
 * It also comes back if the Stops map sees the phone moving (unless the last answer was "I'm a passenger").
 *
 * The rest of the app stays loaded underneath (so a half-finished routine is not lost),
 * but it is fully covered and switched off until the driver answers.
 */
import { CircleParking, OctagonAlert, UserRound } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { appSettings } from '../../app.settings.ts'
import { Button } from '../ui/Button.tsx'
import { onMoving } from './parked-signal.ts'

type Answer = 'ask' | 'ok' | 'driving'

export function ParkedGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [answer, setAnswer] = useState<Answer>('ask')
  /** Why the question is showing: the app was opened, or the phone seems to be moving. */
  const [moving, setMoving] = useState(false)
  const passenger = useRef(false)
  const hiddenAt = useRef<number | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now()
      } else if (hiddenAt.current !== null) {
        const awayMinutes = (Date.now() - hiddenAt.current) / 60_000
        hiddenAt.current = null
        if (awayMinutes >= appSettings.parkedCheck.askAgainAfterMinutes) {
          passenger.current = false
          setMoving(false)
          setAnswer((a) => (a === 'driving' ? a : 'ask'))
        }
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // The Stops map says the phone is moving. A passenger has already told us they are not the one driving.
  useEffect(
    () =>
      onMoving(() => {
        if (passenger.current) return
        setMoving(true)
        setAnswer((a) => (a === 'driving' ? a : 'ask'))
      }),
    [],
  )

  useEffect(() => {
    if (answer !== 'ok') heading.current?.focus()
  }, [answer])

  const allow = (asPassenger: boolean) => {
    passenger.current = asPassenger
    setMoving(false)
    setAnswer('ok')
  }

  const blocked = answer !== 'ok'

  return (
    <>
      <div className="h-full min-h-0" inert={blocked} aria-hidden={blocked || undefined}>
        {children}
      </div>
      {blocked ? (
        <div role="dialog" aria-modal="true" aria-labelledby="parked-title" className="fixed inset-0 z-[60] overflow-y-auto bg-bg">
          <div className="mx-auto flex min-h-full max-w-xl flex-col justify-center gap-8 p-6">
            {answer === 'driving' ? (
              <>
                <div className="text-center">
                  <OctagonAlert aria-hidden className="mx-auto size-24 text-stop" />
                  <h1 id="parked-title" ref={heading} tabIndex={-1} className="mt-4 text-4xl font-bold outline-none">
                    {t('parked.lockedTitle')}
                  </h1>
                  <p className="mt-3 text-xl text-muted">{t('parked.lockedText')}</p>
                </div>
                <Button size="xl" full icon={<CircleParking aria-hidden className="size-7" />} onClick={() => allow(false)}>
                  {t('parked.nowParked')}
                </Button>
              </>
            ) : (
              <>
                <div className="text-center">
                  <CircleParking aria-hidden className="mx-auto size-20 text-brand" />
                  <h1 id="parked-title" ref={heading} tabIndex={-1} className="mt-4 text-4xl font-bold outline-none">
                    {t('parked.title')}
                  </h1>
                  <p className="mt-3 text-lg text-muted">{t(moving ? 'parked.movingText' : 'parked.text')}</p>
                </div>
                <div className="flex flex-col gap-4">
                  <Button size="xl" full icon={<CircleParking aria-hidden className="size-7" />} onClick={() => allow(false)}>
                    {t('parked.yes')}
                  </Button>
                  <Button size="xl" full variant="secondary" icon={<UserRound aria-hidden className="size-7" />} onClick={() => allow(true)}>
                    {t('parked.passenger')}
                  </Button>
                  <Button size="xl" full variant="danger" icon={<OctagonAlert aria-hidden className="size-7" />} onClick={() => setAnswer('driving')}>
                    {t('parked.driving')}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  )
}
