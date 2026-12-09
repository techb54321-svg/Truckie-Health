/**
 * Road safety: "Are you parked?"
 *
 * Shown every time the app is opened, and again if it has been in the background for a while.
 * Nothing else in the app can be touched until the driver answers.
 * Answering "I'm driving" locks the app until they say they have parked.
 *
 * The rest of the app stays loaded underneath (so a half-finished routine is not lost),
 * but it is fully covered and switched off until the driver answers.
 */
import { CircleParking, OctagonAlert, UserRound } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { appSettings } from '../../app.settings.ts'
import { Button } from '../ui/Button.tsx'

type Answer = 'ask' | 'ok' | 'driving'

export function ParkedGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [answer, setAnswer] = useState<Answer>('ask')
  const hiddenAt = useRef<number | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now()
      } else if (hiddenAt.current !== null) {
        const awayMinutes = (Date.now() - hiddenAt.current) / 60_000
        hiddenAt.current = null
        if (awayMinutes >= appSettings.parkedCheck.askAgainAfterMinutes) setAnswer((a) => (a === 'driving' ? a : 'ask'))
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    if (answer !== 'ok') heading.current?.focus()
  }, [answer])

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
                <Button size="xl" full icon={<CircleParking aria-hidden className="size-7" />} onClick={() => setAnswer('ok')}>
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
                  <p className="mt-3 text-lg text-muted">{t('parked.text')}</p>
                </div>
                <div className="flex flex-col gap-4">
                  <Button size="xl" full icon={<CircleParking aria-hidden className="size-7" />} onClick={() => setAnswer('ok')}>
                    {t('parked.yes')}
                  </Button>
                  <Button size="xl" full variant="secondary" icon={<UserRound aria-hidden className="size-7" />} onClick={() => setAnswer('ok')}>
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
