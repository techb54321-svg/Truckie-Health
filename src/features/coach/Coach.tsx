/**
 * Coach: two chats side by side.
 *   - AI coach: available any time. It always says it is an AI, follows the health safety
 *     rules, and only starts after the driver has switched it on.
 *   - Your coach: messages to a human coach.
 */
import { Bot, UserRound } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MoreButton } from '../../app/Layout.tsx'
import { AiChat } from './AiChat.tsx'
import { HumanChat } from './HumanChat.tsx'

type Tab = 'ai' | 'human'

export function Coach() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<Tab>('ai')

  return (
    <div className="mx-auto flex h-full w-full max-w-xl flex-col">
      <header className="flex items-center gap-2 px-4 pb-2 pt-3">
        <h1 className="min-w-0 flex-1 truncate text-2xl font-bold">{t('coach.title')}</h1>
        <MoreButton />
      </header>
      <div role="tablist" aria-label={t('coach.title')} className="mx-4 grid grid-cols-2 gap-1 rounded-2xl border border-line bg-surface p-1">
        {(['ai', 'human'] as const).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`coach-tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`coach-panel-${id}`}
            onClick={() => setTab(id)}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 font-bold ${tab === id ? 'bg-brand text-on-brand' : 'text-muted'}`}
          >
            {id === 'ai' ? <Bot aria-hidden className="size-6" /> : <UserRound aria-hidden className="size-6" />}
            {t(`coach.tab.${id}`)}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`coach-panel-${tab}`} aria-labelledby={`coach-tab-${tab}`} className="flex min-h-0 flex-1 flex-col">
        {tab === 'ai' ? <AiChat /> : <HumanChat />}
      </div>
    </div>
  )
}
