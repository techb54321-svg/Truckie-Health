/** More: everything that is not on the bottom tabs, in three short groups. */
import { Activity, CalendarClock, ChevronRight, ClipboardList, ListChecks, PhoneCall, Settings as SettingsIcon, ShieldCheck, Sprout, Stethoscope, Trophy, Utensils, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { RowLink, SectionTitle } from '../../ui/Card.tsx'
import { Screen } from '../../ui/Screen.tsx'

interface MoreLink {
  to: string
  key: string
  icon: LucideIcon
  off?: boolean
}

const GROUPS: { key: 'daily' | 'care' | 'you'; links: MoreLink[] }[] = [
  {
    key: 'daily',
    links: [
      { to: '/programs', key: 'programs', icon: Activity },
      { to: '/food', key: 'food', icon: Utensils },
      // With the three lights switched on a driver has one habit at a time: "Your one change".
      appSettings.features.threeRisks ? { to: '/change', key: 'change', icon: Sprout } : { to: '/habits', key: 'habits', icon: ListChecks },
      { to: '/progress', key: 'progress', icon: Trophy },
    ],
  },
  {
    key: 'care',
    links: [
      { to: '/gp-list', key: 'gpList', icon: ClipboardList, off: !appSettings.features.gpList },
      { to: '/medical', key: 'medical', icon: Stethoscope },
      { to: '/phone-coaching', key: 'phoneCoaching', icon: PhoneCall, off: !appSettings.features.phoneCoaching },
    ],
  },
  {
    key: 'you',
    links: [
      { to: '/roster', key: 'roster', icon: CalendarClock },
      { to: '/settings/privacy', key: 'privacy', icon: ShieldCheck },
      { to: '/settings', key: 'settings', icon: SettingsIcon },
    ],
  },
]

const COMING = ['challenges', 'rewards', 'feed'] as const

export function More() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <Screen title={t('more.title')} back="/">
      {GROUPS.map((group) => (
        <section key={group.key} aria-label={t(`more.groups.${group.key}`)} className="mt-6 first:mt-0">
          <SectionTitle>{t(`more.groups.${group.key}`)}</SectionTitle>
          <div className="flex flex-col gap-3">
            {group.links
              .filter((link) => !link.off)
              .map((link) => (
                <RowLink
                  key={link.to}
                  icon={<link.icon aria-hidden className="size-7 text-brand" />}
                  title={t(`more.${link.key}.title`)}
                  text={t(`more.${link.key}.text`)}
                  right={<ChevronRight aria-hidden className="size-6 text-muted" />}
                  onClick={() => navigate(link.to)}
                />
              ))}
          </div>
        </section>
      ))}
      <SectionTitle>{t('more.comingTitle')}</SectionTitle>
      <ul className="flex flex-col gap-2">
        {COMING.map((key) => (
          <li key={key} className="rounded-2xl border border-dashed border-line p-4">
            <span className="block font-bold">{t(`more.coming.${key}.title`)}</span>
            <span className="block text-sm text-muted">{t(`more.coming.${key}.text`)}</span>
          </li>
        ))}
      </ul>
    </Screen>
  )
}
