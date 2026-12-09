/**
 * The AI coach chat.
 *
 * Safety comes first, in this order:
 *   1. Nothing happens until the driver has switched the AI coach on (clear consent).
 *   2. Every message is checked on the phone for red-flag words. An emergency shows the
 *      "Call 000" card, a mental-health crisis shows Lifeline 13 11 14, and a medicine
 *      question gets "ask your GP or pharmacist". In those cases nothing is sent to the AI.
 *   3. Otherwise the message goes to the server, which checks it again, adds the standing
 *      safety instructions, asks the AI, and checks the reply before it is shown.
 * In the demo nothing is sent anywhere: sample replies are shown instead.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { Bot, Eye, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useAppState, useRepo } from '../../app/AppState.tsx'
import { useConsents, useContent, useToday } from '../../app/hooks.ts'
import { BackendError } from '../../data/backend.ts'
import { screenMessage } from '../../domain/screen.ts'
import { Button } from '../../ui/Button.tsx'
import { LifelineLine, SafetyCardView } from '../../ui/SafetyCard.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { AiPreview } from './AiPreview.tsx'
import { Bubble, Composer } from './Composer.tsx'
import { gatherFacts } from './facts.ts'

export function AiChat() {
  const { t } = useTranslation()
  const repo = useRepo()
  const navigate = useNavigate()
  const { mode, backend } = useAppState()
  const content = useContent()
  const today = useToday()
  const consents = useConsents()
  const messages = useLiveQuery(() => repo.db.aiMessages.orderBy('createdAt').toArray(), [repo])
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [seeOpen, setSeeOpen] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const ai = content.aiCoach
  const demo = mode === 'demo'

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' })
  }, [messages?.length, busy, notice])

  if (!consents) return null

  if (!consents.ai_basic) {
    return (
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <Bot aria-hidden className="size-12 shrink-0 text-brand" />
            <h2 className="text-2xl font-bold">{t('coach.ai.gateTitle')}</h2>
          </div>
          <p className="text-lg">{ai.notice}</p>
          <section className="rounded-2xl border border-line bg-surface p-4">
            <h3 className="font-bold">{t('coach.ai.sentTitle')}</h3>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              <li>{t('coach.ai.sentMessage', { count: ai.limits.historyMessages })}</li>
              <li>{t('coach.ai.sentShift')}</li>
              <li>{t('coach.ai.sentTime')}</li>
            </ul>
            <h3 className="mt-4 font-bold">{t('aiData.neverTitle')}</h3>
            <p className="text-muted">{t('aiData.neverText')}</p>
            <h3 className="mt-4 font-bold">{t('coach.ai.whereTitle')}</h3>
            <p className="text-muted">{t('coach.ai.whereText')}</p>
          </section>
          {demo ? <p className="rounded-2xl border border-line bg-raised p-4 font-bold">{t('coach.ai.demoGate')}</p> : null}
          <Button size="xl" full onClick={() => void repo.recordConsent('ai_basic', true)}>
            {t('coach.ai.turnOn')}
          </Button>
          <Button variant="ghost" full onClick={() => navigate('/settings/ai-data')}>
            {t('coach.ai.readMore')}
          </Button>
          <p className="text-sm text-muted">{t('coach.ai.offAnyTime')}</p>
        </div>
      </div>
    )
  }

  const lists = { emergency: content.redFlags.emergency.phrases, mentalHealth: content.redFlags.mentalHealth.phrases, medicine: content.redFlags.medicine.phrases }

  const send = async (raw: string) => {
    const text = raw.trim().slice(0, ai.limits.maxMessageChars)
    if (!text || busy) return
    setNotice(null)
    setFailed(null)
    const flag = screenMessage(text, lists)
    if (flag || demo) {
      // Shown straight away, with or without signal. Nothing is sent to the AI.
      await repo.addAiMessage({ role: 'user', body: text, flag: null })
      if (flag) await repo.addAiMessage({ role: 'safety', body: flag === 'medicine' ? content.redFlags.medicine.reply : '', flag })
      else await repo.addAiMessage({ role: 'assistant', body: ai.demoReplies.find((r) => ai.starterQuestions.find((q) => q.id === r.starter)?.text === text)?.text ?? ai.demoFallback, flag: null })
      return
    }
    setBusy(true)
    const pending = await repo.addAiMessage({ role: 'user', body: text, flag: null })
    try {
      const facts = await gatherFacts(repo, content, consents, today)
      const reply = await backend.askAi({ message: text, facts: { ...facts } })
      await repo.db.aiMessages.delete(pending.id)
      await repo.addAiReply(reply.messages)
    } catch (error) {
      await repo.db.aiMessages.delete(pending.id)
      const code = error instanceof BackendError ? error.code : 'unknown'
      setNotice(code === 'network' ? ai.offlineMessage : code === 'rate_limited' ? ai.limitMessage : ai.errorMessage)
      setFailed(text)
    } finally {
      setBusy(false)
    }
  }

  const clear = async () => {
    setConfirmClear(false)
    setSeeOpen(false)
    try {
      if (!demo) await backend.clearAiChat()
      await repo.clearAiChat()
    } catch {
      setNotice(ai.offlineMessage)
    }
  }

  return (
    <>
      <div className="flex-1 overflow-y-auto px-4 py-3">
        <section className="rounded-2xl border border-line bg-surface p-3">
          <p className="flex items-start gap-2 font-bold">
            <Bot aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
            <span>{ai.notice}</span>
          </p>
          <LifelineLine />
          <Button variant="secondary" size="md" full icon={<Eye aria-hidden className="size-5" />} onClick={() => setSeeOpen(true)}>
            {t('coach.ai.seeButton')}
          </Button>
        </section>

        <div className="mt-4 flex flex-col gap-3" aria-live="polite">
          {(messages ?? []).map((m) => {
            if (m.role === 'user') return <Bubble key={m.id} mine text={m.body} />
            if (m.role === 'assistant') return <Bubble key={m.id} mine={false} label={ai.label} text={m.body} footnote={demo ? t('coach.ai.demoReply') : undefined} />
            if (m.flag === 'emergency') return <SafetyCardView key={m.id} id={content.redFlags.emergency.card} showSigns />
            if (m.flag === 'mental_health') return <SafetyCardView key={m.id} id={content.redFlags.mentalHealth.card} />
            return <Bubble key={m.id} mine={false} label={ai.label} text={m.body || (m.flag === 'medicine' ? content.redFlags.medicine.reply : content.redFlags.replyBlockedMessage)} />
          })}
          {busy ? <Bubble mine={false} label={ai.label} text={t('coach.ai.thinking')} /> : null}
          {notice ? (
            <div role="alert" className="rounded-2xl border border-line bg-raised p-4">
              <p className="font-bold">{notice}</p>
              {failed ? (
                <Button variant="secondary" size="md" className="mt-3" onClick={() => void send(failed)}>
                  {t('coach.ai.tryAgain')}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        {messages && messages.length === 0 ? (
          <div className="mt-4">
            <p className="mb-2 font-bold">{t('coach.ai.startersTitle')}</p>
            <div className="flex flex-col gap-2">
              {ai.starterQuestions.map((q) => (
                <button key={q.id} type="button" onClick={() => void send(q.text)} className="min-h-14 rounded-2xl border border-line bg-surface px-4 py-3 text-left text-lg font-bold active:bg-raised">
                  {q.text}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div ref={end} />
      </div>

      <Composer label={t('coach.ai.inputLabel')} placeholder={t('coach.ai.placeholder')} maxLength={ai.limits.maxMessageChars} disabled={busy} onSend={(text) => void send(text)} />

      <Sheet
        title={t('coach.ai.seeButton')}
        open={seeOpen}
        onClose={() => {
          setSeeOpen(false)
          setConfirmClear(false)
        }}
      >
        <AiPreview />
        <div className="mt-5 flex flex-col gap-3">
          <Button variant="secondary" full onClick={() => navigate('/settings/ai-data')}>
            {t('coach.ai.readMore')}
          </Button>
          {confirmClear ? (
            <Button variant="danger" full icon={<Trash2 aria-hidden className="size-6" />} onClick={() => void clear()}>
              {t('coach.ai.clearConfirm')}
            </Button>
          ) : (
            <Button variant="ghost" full icon={<Trash2 aria-hidden className="size-6" />} onClick={() => setConfirmClear(true)}>
              {t('coach.ai.clear')}
            </Button>
          )}
          <Button
            variant="ghost"
            full
            onClick={() => {
              setSeeOpen(false)
              void repo.recordConsent('ai_basic', false)
            }}
          >
            {t('coach.ai.turnOff')}
          </Button>
        </div>
      </Sheet>
    </>
  )
}
