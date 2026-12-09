/**
 * Messages to a human coach.
 *
 * A coach may not read a message for hours, so red-flag words still bring up the
 * "Call 000" or Lifeline card straight away, on the phone.
 * Coaches join in the next stage of the build. Until then this chat is live in the demo only.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppState, useRepo } from '../../app/AppState.tsx'
import { useContent } from '../../app/hooks.ts'
import { screenMessage, type ScreenResult } from '../../domain/screen.ts'
import { formatTime } from '../../lib/format.ts'
import { LifelineLine, SafetyCardView } from '../../ui/SafetyCard.tsx'
import { Bubble, Composer } from './Composer.tsx'

export function HumanChat() {
  const { t, i18n } = useTranslation()
  const repo = useRepo()
  const { mode } = useAppState()
  const content = useContent()
  const messages = useLiveQuery(() => repo.db.coachMessages.orderBy('createdAt').toArray(), [repo])
  const [flag, setFlag] = useState<ScreenResult>(null)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' })
  }, [messages?.length, flag])

  const demo = mode === 'demo'
  const hasCoach = demo || (messages ?? []).some((m) => m.sender === 'coach')
  const lists = { emergency: content.redFlags.emergency.phrases, mentalHealth: content.redFlags.mentalHealth.phrases, medicine: [] }

  const send = (text: string) => {
    setFlag(screenMessage(text, lists))
    void repo.sendCoachMessage(text)
  }

  return (
    <>
      <div className="flex-1 overflow-y-auto px-4 py-3">
        <section className="rounded-2xl border border-line bg-surface p-3">
          <p className="flex items-start gap-2 font-bold">
            <UserRound aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
            <span>{t('coach.human.notice')}</span>
          </p>
          <LifelineLine />
        </section>

        {hasCoach ? (
          <div className="mt-4 flex flex-col gap-3" aria-live="polite">
            {(messages ?? []).map((m) => (
              <Bubble key={m.id} mine={m.sender === 'driver'} label={m.sender === 'coach' ? t('coach.human.coachLabel') : undefined} text={m.body} footnote={formatTime(m.createdAt, i18n.language)} />
            ))}
            {flag === 'emergency' ? <SafetyCardView id={content.redFlags.emergency.card} showSigns /> : null}
            {flag === 'mental_health' ? <SafetyCardView id={content.redFlags.mentalHealth.card} /> : null}
            {demo ? <p className="text-center text-sm text-muted">{t('coach.human.demoNote')}</p> : null}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <UserRound aria-hidden className="size-16 text-muted" />
            <p className="text-xl font-bold">{t('coach.human.noCoachTitle')}</p>
            <p className="text-muted">{t('coach.human.noCoachText')}</p>
          </div>
        )}
        <div ref={end} />
      </div>
      {hasCoach ? <Composer label={t('coach.human.inputLabel')} placeholder={t('coach.human.placeholder')} maxLength={1000} onSend={send} /> : null}
    </>
  )
}
