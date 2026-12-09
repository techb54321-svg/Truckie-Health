/**
 * Keeps the installed app up to date and working with no signal.
 * When a new version has been downloaded, a small bar offers to switch to it.
 * (Kept out of App.tsx so tests do not need the service worker.)
 */
import { RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useRegisterSW } from 'virtual:pwa-register/react'

export function PwaUpdater() {
  const { t } = useTranslation()
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null
  return (
    <div role="status" className="fixed inset-x-0 bottom-20 z-[80] flex justify-center px-4">
      <button
        type="button"
        onClick={() => void updateServiceWorker(true)}
        className="flex min-h-14 items-center gap-3 rounded-full border border-line bg-raised px-5 font-bold shadow-lg"
      >
        <RefreshCw aria-hidden className="size-5 text-brand" />
        {t('common.updateReady')}
      </button>
    </div>
  )
}
