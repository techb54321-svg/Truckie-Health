/** "What the AI is told": the plain-language version of AI-DATA.md, with a live preview. */
import { useTranslation } from 'react-i18next'
import { useAppState, useRepo } from '../../app/AppState.tsx'
import { useConsents, useContent } from '../../app/hooks.ts'
import { Card, SectionTitle } from '../../ui/Card.tsx'
import { Toggle } from '../../ui/Controls.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { AiPreview } from '../coach/AiPreview.tsx'

const ALWAYS = ['message', 'shift', 'time'] as const
const ACTIVITY = ['program', 'streak', 'checkins', 'counts'] as const
const BODY = ['bp', 'waist', 'weight', 'sleep'] as const
const CHECKS = ['before', 'rules', 'after', 'limit'] as const

export function AiData() {
  const { t } = useTranslation()
  const repo = useRepo()
  const { mode } = useAppState()
  const content = useContent()
  const consents = useConsents()
  const limits = content.aiCoach.limits

  if (!consents) return <Screen title={t('aiData.title')} back>{null}</Screen>

  const list = (prefix: string, keys: readonly string[]) => (
    <ul className="mt-2 list-disc space-y-1 pl-6">
      {keys.map((key) => (
        <li key={key}>{t(`${prefix}.${key}`, { count: limits.historyMessages, max: limits.maxMessageChars, perDay: limits.maxMessagesPerDay })}</li>
      ))}
    </ul>
  )

  return (
    <Screen title={t('aiData.title')} back>
      <Card>
        <p className="text-lg">{content.aiCoach.notice}</p>
        {mode === 'demo' ? <p className="mt-3 font-bold">{t('coach.ai.demoGate')}</p> : null}
        <div className="mt-4">
          <Toggle checked={consents.ai_basic} onChange={(next) => void repo.recordConsent('ai_basic', next)} label={t('consent.ai_basic.label')} text={t('consent.ai_basic.text')} />
        </div>
      </Card>

      <SectionTitle>{t('aiData.alwaysTitle')}</SectionTitle>
      <Card>{list('aiData.always', ALWAYS)}</Card>

      <SectionTitle>{t('aiData.activityTitle')}</SectionTitle>
      <Card>{list('aiData.activity', ACTIVITY)}</Card>

      <SectionTitle>{t('aiData.bodyTitle')}</SectionTitle>
      <Card>{list('aiData.body', BODY)}</Card>

      <SectionTitle>{t('aiData.neverTitle')}</SectionTitle>
      <Card>
        <p>{t('aiData.neverText')}</p>
      </Card>

      <SectionTitle>{t('aiData.whereTitle')}</SectionTitle>
      <Card className="flex flex-col gap-2">
        <p>{t('aiData.whereText')}</p>
        <p>{t('aiData.keptText')}</p>
      </Card>

      <SectionTitle>{t('aiData.checksTitle')}</SectionTitle>
      <Card>{list('aiData.checks', CHECKS)}</Card>

      <SectionTitle>{t('aiData.liveTitle')}</SectionTitle>
      <AiPreview />
    </Screen>
  )
}
