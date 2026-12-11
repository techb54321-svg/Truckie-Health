/**
 * The welcome screen. In a few lines it says what the app is for, how it works and who can
 * see what. The one big button stays at the bottom of the screen the whole time.
 *
 * With no server connected (the public demo), "Start" takes a visitor through the app as a
 * brand-new driver, saved on their own phone only, and a second button opens the made-up
 * driver who is about a month in. With accounts switched on, the big button is "Create account".
 */
import { Download, FileHeart, Lock, LogIn, Play, Trash2, UserPlus, UserRound } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useAppState } from '../../app/AppState.tsx'
import { useContent } from '../../app/hooks.ts'
import { useInstallPrompt } from '../../lib/install.ts'
import { Button } from '../../ui/Button.tsx'

export function Welcome() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { startDemo, startFresh, backend, notice } = useAppState()
  const { safety, frontDoor } = useContent()
  const { canInstall, install } = useInstallPrompt()
  const [busy, setBusy] = useState(false)
  const f = appSettings.features
  // Starting as a new driver with nothing sent anywhere: only while there are no real accounts to make.
  const canStartFresh = f.demoMode && f.demoFreshStart && !backend.configured
  // The made-up driver is the main button only when there is no other way in.
  const demoIsMain = !canStartFresh && !backend.configured
  // The app in three lines. With the three lights: three checks, three lights, one change.
  // Without them: the first check, the day's steps, then one check at a time.
  const steps = f.threeRisks ? ['three.checks', 'three.lights', 'three.change'] : [...(f.startingCheck ? ['check'] : []), f.pitStop ? 'steps' : 'daily', ...(f.startingCheck || f.longHaul ? ['checks'] : [])]
  // The names of the three lights and how long their checks take come from health-content/front-door.ts.
  const threeChecks = {
    names: new Intl.ListFormat(i18n.language, { style: 'long', type: 'conjunction' }).format(frontDoor.goals.map((g) => g.name)),
    minutes: frontDoor.goals.reduce((sum, g) => sum + g.check.minutes, 0),
  }

  const run = (start: () => Promise<void>) => {
    setBusy(true)
    void start().finally(() => setBusy(false))
  }

  const demoButton = (main: boolean) => (
    <Button size={main ? 'xl' : 'lg'} variant={main ? 'primary' : 'secondary'} full disabled={busy} icon={main ? <Play aria-hidden className="size-7" /> : <UserRound aria-hidden className="size-6" />} onClick={() => run(startDemo)}>
      {t('auth.tryDemo')}
    </Button>
  )

  return (
    <main className="mx-auto flex h-full max-w-xl flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        <div className="text-center">
          <img src="./icons/favicon.svg" alt="" className="mx-auto size-16 rounded-2xl" />
          <h1 className="mt-3 text-4xl font-bold">{appSettings.name}</h1>
          <p className="mt-1 text-xl font-bold text-brand">{appSettings.tagline}</p>
          <p className="mt-3 text-lg">{f.threeRisks ? t('auth.welcomeTextThree') : t('auth.welcomeText')}</p>
        </div>

        <h2 className="mb-2 mt-6 text-sm font-bold uppercase tracking-wide text-muted">{t('auth.how.title')}</h2>
        <ol className="flex flex-col gap-3">
          {steps.map((step, i) => (
            <li key={step} className="flex items-start gap-3">
              <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-lg font-bold text-on-brand">
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className="block font-bold">{t(`auth.how.${step}.title`)}</span>
                <span className="block text-muted">{t(`auth.how.${step}.text`, threeChecks)}</span>
              </span>
            </li>
          ))}
        </ol>

        <ul className="mt-6 flex flex-col gap-2 text-sm">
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

        <div className="mt-6 flex flex-col gap-3">
          {backend.configured && f.demoMode ? demoButton(false) : null}
          {demoIsMain ? <p className="rounded-2xl border border-line bg-surface p-4 text-muted">{t('auth.notConnected')}</p> : null}
          {canInstall ? (
            <Button size="lg" full variant="ghost" icon={<Download aria-hidden className="size-6" />} onClick={() => void install()}>
              {t('auth.install')}
            </Button>
          ) : null}
          {canStartFresh ? <p className="text-center text-sm text-muted">{t('auth.freshNote')}</p> : f.demoMode ? <p className="text-center text-sm text-muted">{t('auth.demoNote')}</p> : null}
          <p className="text-center text-sm text-muted">{safety.disclaimer.short}</p>
        </div>
      </div>

      {/* The way in stays on the screen, however small the phone: nobody has to scroll to find it. */}
      <div className="flex shrink-0 flex-col gap-2 border-t border-line bg-bg px-6 py-4">
        {notice === 'signedOut' ? (
          <p role="status" className="rounded-2xl border-2 border-caution bg-caution/10 p-4 font-bold">
            {t('auth.signedOutNotice')}
          </p>
        ) : null}
        {canStartFresh ? (
          <>
            <Button size="xl" full disabled={busy} icon={<Play aria-hidden className="size-7" />} onClick={() => run(startFresh)}>
              {f.startingCheck ? t(f.threeRisks ? 'auth.startCheckThree' : 'auth.startCheck') : t('auth.startFresh')}
            </Button>
            {demoButton(false)}
          </>
        ) : backend.configured ? (
          <>
            <Button size="xl" full icon={<UserPlus aria-hidden className="size-7" />} onClick={() => navigate('/signup')}>
              {t('auth.createAccount')}
            </Button>
            <Button size="lg" full variant="secondary" icon={<LogIn aria-hidden className="size-6" />} onClick={() => navigate('/signin')}>
              {t('auth.signIn')}
            </Button>
          </>
        ) : f.demoMode ? (
          demoButton(true)
        ) : null}
      </div>
    </main>
  )
}
