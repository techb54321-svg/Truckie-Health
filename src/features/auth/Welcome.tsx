import { Download, FileHeart, Lock, LogIn, Play, Trash2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useAppState } from '../../app/AppState.tsx'
import { useContent } from '../../app/hooks.ts'
import { useInstallPrompt } from '../../lib/install.ts'
import { Button } from '../../ui/Button.tsx'

export function Welcome() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { startDemo, backend, notice } = useAppState()
  const { safety } = useContent()
  const { canInstall, install } = useInstallPrompt()
  const [busy, setBusy] = useState(false)

  return (
    <main className="mx-auto flex h-full max-w-xl flex-col justify-between gap-8 overflow-y-auto p-6">
      <div className="pt-6 text-center">
        <img src="./icons/favicon.svg" alt="" className="mx-auto size-24 rounded-3xl" />
        <h1 className="mt-5 text-4xl font-bold">{appSettings.name}</h1>
        <p className="mt-2 text-xl text-muted">{appSettings.tagline}</p>
        <p className="mt-5 text-lg">{t('auth.welcomeText')}</p>
        <ul className="mx-auto mt-5 flex max-w-sm flex-col gap-2 text-left">
          <li className="flex items-start gap-3">
            <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
            <span>{t('auth.trust.yours')}</span>
          </li>
          <li className="flex items-start gap-3">
            <FileHeart aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
            <span>{t('auth.trust.medical')}</span>
          </li>
          <li className="flex items-start gap-3">
            <Trash2 aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
            <span>{t('auth.trust.control')}</span>
          </li>
        </ul>
      </div>

      <div className="flex flex-col gap-3">
        {notice === 'signedOut' ? (
          <p role="status" className="rounded-2xl border-2 border-caution bg-caution/10 p-4 font-bold">
            {t('auth.signedOutNotice')}
          </p>
        ) : null}
        {appSettings.features.demoMode ? (
          <Button
            size="xl"
            full
            disabled={busy}
            icon={<Play aria-hidden className="size-7" />}
            onClick={() => {
              setBusy(true)
              void startDemo().finally(() => setBusy(false))
            }}
          >
            {t('auth.tryDemo')}
          </Button>
        ) : null}
        {backend.configured ? (
          <>
            <Button size="lg" full variant="secondary" icon={<LogIn aria-hidden className="size-6" />} onClick={() => navigate('/signin')}>
              {t('auth.signIn')}
            </Button>
            <Button size="lg" full variant="secondary" icon={<UserPlus aria-hidden className="size-6" />} onClick={() => navigate('/signup')}>
              {t('auth.createAccount')}
            </Button>
          </>
        ) : (
          <p className="rounded-2xl border border-line bg-surface p-4 text-muted">{t('auth.notConnected')}</p>
        )}
        {canInstall ? (
          <Button size="lg" full variant="ghost" icon={<Download aria-hidden className="size-6" />} onClick={() => void install()}>
            {t('auth.install')}
          </Button>
        ) : null}
        <p className="mt-2 text-center text-sm text-muted">{t('auth.demoNote')}</p>
        <p className="text-center text-sm text-muted">{safety.disclaimer.short}</p>
      </div>
    </main>
  )
}
