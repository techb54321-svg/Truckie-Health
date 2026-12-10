/** Settings: name, look, text size, language, syncing, and signing out. */
import { BookOpenCheck, ChevronRight, Download, FileText, Info, LogOut, Play, RefreshCw, RotateCcw, ShieldCheck, UserRound } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useAppState, useRepo } from '../../app/AppState.tsx'
import { useContent, useProfileName } from '../../app/hooks.ts'
import { LOCALES, setLocale } from '../../i18n/index.ts'
import { useInstallPrompt } from '../../lib/install.ts'
import { getTextSize, getTheme, setTextSize, setTheme, type TextSize, type Theme } from '../../lib/prefs.ts'
import { Button } from '../../ui/Button.tsx'
import { Card, RowLink, SectionTitle } from '../../ui/Card.tsx'
import { Chips, Field } from '../../ui/Controls.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'

export function Settings() {
  const { t, i18n } = useTranslation()
  const repo = useRepo()
  const navigate = useNavigate()
  const { mode, demoKind, backend, session, sync, syncNow, signOut, leaveDemo, resetDemo, startDemo, startFresh } = useAppState()
  const { showMessage } = useToast()
  const { canInstall, install } = useInstallPrompt()
  const savedName = useProfileName()
  const content = useContent()
  const [name, setName] = useState<string | null>(null)
  const [theme, setThemeState] = useState<Theme>(getTheme)
  const [textSize, setTextSizeState] = useState<TextSize>(getTextSize)
  const [busy, setBusy] = useState(false)
  const [unsaved, setUnsaved] = useState(0)

  const shownName = name ?? savedName

  // Signing out wipes this phone's copy. If something has not reached the server yet, check first.
  const trySignOut = async () => {
    setBusy(true)
    await syncNow().catch(() => false)
    const left = await repo.countUnsynced()
    setBusy(false)
    if (left > 0) setUnsaved(left)
    else await signOut()
  }
  const chevron = <ChevronRight aria-hidden className="size-6 text-muted" />
  // In the demo: swap between the made-up driver and starting as a new driver. Both live in the
  // same store on this phone, so opening one wipes the other. Each swap starts on Today.
  const swapDemo = (open: () => Promise<void>) => {
    void navigate('/')
    void open().then(() => showMessage(t('settings.demoResetDone')))
  }
  const canStartFresh = appSettings.features.demoFreshStart && !backend.configured

  return (
    <Screen title={t('settings.title')} back="/more">
      <Card>
        <Field
          label={t('auth.name')}
          hint={t('auth.nameHint')}
          maxLength={40}
          value={shownName}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            if (name !== null && name.trim() !== savedName) void repo.saveProfile({ displayName: name.trim() })
          }}
        />
      </Card>

      <SectionTitle>{t('settings.lookTitle')}</SectionTitle>
      <Card className="flex flex-col gap-4">
        <div>
          <p className="mb-1 font-bold">{t('settings.theme')}</p>
          <Chips
            wrap
            label={t('settings.theme')}
            value={theme}
            onChange={(next) => {
              setTheme(next)
              setThemeState(next)
            }}
            options={[
              { id: 'dark', label: t('settings.themeDark') },
              { id: 'light', label: t('settings.themeLight') },
            ]}
          />
        </div>
        <div>
          <p className="mb-1 font-bold">{t('settings.textSize')}</p>
          <Chips
            wrap
            label={t('settings.textSize')}
            value={textSize}
            onChange={(next) => {
              setTextSize(next)
              setTextSizeState(next)
            }}
            options={[
              { id: 'normal', label: t('settings.textNormal') },
              { id: 'large', label: t('settings.textLarge') },
              { id: 'xl', label: t('settings.textXl') },
            ]}
          />
        </div>
        <div>
          <p className="mb-1 font-bold">{t('settings.language')}</p>
          <Chips wrap label={t('settings.language')} value={i18n.language} onChange={setLocale} options={LOCALES.map((l) => ({ id: l.code as string, label: l.name as string }))} />
          <p className="mt-1 text-sm text-muted">{t('settings.languageNote')}</p>
        </div>
      </Card>

      <SectionTitle>{t('settings.dataTitle')}</SectionTitle>
      <div className="flex flex-col gap-3">
        <RowLink icon={<ShieldCheck aria-hidden className="size-7 text-brand" />} title={t('more.privacy.title')} text={t('more.privacy.text')} right={chevron} onClick={() => navigate('/settings/privacy')} />
        <RowLink icon={<FileText aria-hidden className="size-7 text-brand" />} title={t('aiData.title')} text={t('settings.aiDataText')} right={chevron} onClick={() => navigate('/settings/ai-data')} />
        <RowLink icon={<Info aria-hidden className="size-7 text-brand" />} title={t('about.title')} text={t('settings.aboutText')} right={chevron} onClick={() => navigate('/settings/about')} />
        {appSettings.features.evidencePage ? (
          <RowLink icon={<BookOpenCheck aria-hidden className="size-7 text-brand" />} title={content.evidence.title} text={t('settings.evidenceText')} right={chevron} onClick={() => navigate('/settings/evidence')} />
        ) : null}
      </div>

      {mode === 'user' ? (
        <>
          <SectionTitle>{t('settings.syncTitle')}</SectionTitle>
          <Card className="flex flex-col gap-3">
            <p>{sync.pending > 0 ? t('settings.syncPending', { count: sync.pending }) : t('settings.syncDone')}</p>
            <p className="text-sm text-muted">{t(`settings.syncStatus.${sync.status}`)}</p>
            <Button
              variant="secondary"
              disabled={busy}
              icon={<RefreshCw aria-hidden className="size-6" />}
              onClick={() => {
                setBusy(true)
                void syncNow()
                  .then((ok) => showMessage(ok ? t('settings.syncDone') : t('settings.syncFailed')))
                  .finally(() => setBusy(false))
              }}
            >
              {t('settings.syncNow')}
            </Button>
          </Card>
        </>
      ) : null}

      <SectionTitle>{mode === 'demo' ? t('settings.demoTitle') : t('settings.accountTitle')}</SectionTitle>
      <div className="flex flex-col gap-3">
        {canInstall ? (
          <Button variant="secondary" full icon={<Download aria-hidden className="size-6" />} onClick={() => void install()}>
            {t('auth.install')}
          </Button>
        ) : (
          <p className="text-sm text-muted">{t('settings.installHelp')}</p>
        )}
        {mode === 'demo' ? (
          <>
            <p className="text-muted">{demoKind === 'fresh' ? t('settings.demoFreshText') : t('settings.demoText')}</p>
            <Button variant="secondary" full icon={<RotateCcw aria-hidden className="size-6" />} onClick={() => swapDemo(resetDemo)}>
              {t('settings.demoReset')}
            </Button>
            {demoKind === 'fresh' ? (
              <Button variant="secondary" full icon={<UserRound aria-hidden className="size-6" />} onClick={() => swapDemo(startDemo)}>
                {t('auth.tryDemo')}
              </Button>
            ) : canStartFresh ? (
              <Button variant="secondary" full icon={<Play aria-hidden className="size-6" />} onClick={() => swapDemo(startFresh)}>
                {t('settings.demoAsNew')}
              </Button>
            ) : null}
            <Button variant="secondary" full icon={<LogOut aria-hidden className="size-6" />} onClick={() => void leaveDemo()}>
              {t('settings.demoLeave')}
            </Button>
          </>
        ) : (
          <>
            {session ? <p className="text-muted">{t('settings.signedInAs', { email: session.email })}</p> : null}
            <Button variant="secondary" full disabled={busy} icon={<LogOut aria-hidden className="size-6" />} onClick={() => void trySignOut()}>
              {t('settings.signOut')}
            </Button>
            <p className="text-sm text-muted">{t('settings.signOutNote')}</p>
          </>
        )}
      </div>

      <Sheet title={t('settings.unsavedTitle')} open={unsaved > 0} onClose={() => setUnsaved(0)}>
        <p className="mb-4">{t('settings.unsavedText', { count: unsaved })}</p>
        <div className="flex flex-col gap-3">
          <Button size="lg" full onClick={() => setUnsaved(0)}>
            {t('settings.unsavedStay')}
          </Button>
          <Button variant="danger" size="lg" full onClick={() => void signOut()}>
            {t('settings.unsavedLeave')}
          </Button>
        </div>
      </Sheet>
    </Screen>
  )
}
