/**
 * "What the AI is told": shows the driver the exact facts that would go with their next
 * message, and holds the two extra switches (both off until the driver turns them on).
 */
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRepo } from '../../app/AppState.tsx'
import { useConsents, useContent, useToday } from '../../app/hooks.ts'
import { allowedFacts, buildDriverContext } from '../../domain/ai-payload.ts'
import { Toggle } from '../../ui/Controls.tsx'
import { aiConsents, gatherFacts } from './facts.ts'

export function AiPreview() {
  const { t } = useTranslation()
  const repo = useRepo()
  const content = useContent()
  const today = useToday()
  const consents = useConsents()
  const [preview, setPreview] = useState('')

  useEffect(() => {
    if (!consents) return
    let cancelled = false
    void gatherFacts(repo, content, consents, today).then((raw) => {
      if (cancelled) return
      // The same gatekeeper the server uses, so this preview is what would really be sent.
      const facts = allowedFacts(raw, { ...aiConsents(consents), basic: true }, content.programs.items.map((p) => p.id))
      const names = Object.fromEntries(content.programs.items.map((p) => [p.id, p.name]))
      setPreview(facts ? buildDriverContext(facts, names) : '')
    })
    return () => {
      cancelled = true
    }
  }, [repo, content, consents, today])

  if (!consents) return null
  const limits = content.aiCoach.limits

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="mb-2 font-bold">{t('aiData.previewTitle')}</p>
        <pre className="whitespace-pre-wrap rounded-2xl border border-line bg-raised p-4 font-sans text-base">{preview}</pre>
        <p className="mt-2 text-sm text-muted">{t('aiData.previewPlus', { count: limits.historyMessages, max: limits.maxMessageChars })}</p>
      </div>
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
        <Toggle checked={consents.ai_activity} disabled={!consents.ai_basic} onChange={(next) => void repo.recordConsent('ai_activity', next)} label={t('consent.ai_activity.label')} text={t('consent.ai_activity.text')} />
        <Toggle checked={consents.ai_body} disabled={!consents.ai_basic} onChange={(next) => void repo.recordConsent('ai_body', next)} label={t('consent.ai_body.label')} text={t('consent.ai_body.text')} />
      </div>
      <div>
        <p className="font-bold">{t('aiData.neverTitle')}</p>
        <p className="text-muted">{t('aiData.neverText')}</p>
      </div>
    </div>
  )
}
