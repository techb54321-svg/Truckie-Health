/** The bar of big tabs along the bottom of the main screens. Everything else is under "More". */
import { CalendarCheck, Gauge, MapPinned, Menu, MessageCircle, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { appSettings } from '../../app.settings.ts'

const TABS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/', label: 'nav.today', icon: CalendarCheck },
  ...(appSettings.features.stopsMap ? [{ to: '/stops', label: 'nav.stops', icon: MapPinned }] : []),
  { to: '/body', label: 'nav.body', icon: Gauge },
  { to: '/coach', label: 'nav.coach', icon: MessageCircle },
]

export function TabsLayout() {
  const { t } = useTranslation()
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <Outlet />
      </div>
      <nav aria-label={t('nav.label')} className="border-t border-line bg-surface">
        <ul className="mx-auto flex max-w-xl">
          {TABS.map((tab) => (
            <li key={tab.to} className="min-w-0 flex-1">
              <NavLink
                to={tab.to}
                end={tab.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-16 flex-col items-center justify-center gap-1 px-0.5 py-2 text-center text-xs font-bold leading-tight ${isActive ? 'text-brand' : 'text-muted'}`
                }
              >
                <tab.icon aria-hidden className="size-7" />
                <span className="max-w-full break-words">{t(tab.label)}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}

/** The "More" button in the top corner of each main screen: programs, the food guide, habits, progress, medical, roster and settings. */
export function MoreButton() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <button
      type="button"
      onClick={() => navigate('/more')}
      className="flex min-h-12 shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 font-bold active:bg-raised"
    >
      <Menu aria-hidden className="size-6" />
      {t('nav.more')}
    </button>
  )
}
