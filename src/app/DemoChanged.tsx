/**
 * Asked once of someone who opened an earlier version of the demo: the first-time path has
 * changed, so would they like to see it from the start, as a new driver?
 *
 * Only the demo asks this (see enterDemo in AppState.tsx). A driver with an account never sees it.
 */
import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { appSettings } from '../../app.settings.ts'
import { Button } from '../ui/Button.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import { useAppState } from './AppState.tsx'

export function DemoChanged() {
  const { t } = useTranslation()
  const { demoChanged, keepDemo, leaveDemo } = useAppState()
  const [busy, setBusy] = useState(false)
  return (
    <Sheet title={t('auth.demoChanged.title')} open={demoChanged} onClose={keepDemo}>
      <p className="text-lg">{t(appSettings.features.threeRisks ? 'auth.demoChanged.textThree' : 'auth.demoChanged.text')}</p>
      <p className="mt-2 text-sm text-muted">{t('auth.demoChanged.clears')}</p>
      <div className="mt-5 flex flex-col gap-3">
        <Button
          size="xl"
          full
          disabled={busy}
          icon={<RotateCcw aria-hidden className="size-7" />}
          onClick={() => {
            setBusy(true)
            void leaveDemo()
          }}
        >
          {t('auth.demoChanged.restart')}
        </Button>
        <Button size="lg" full variant="secondary" disabled={busy} onClick={keepDemo}>
          {t('auth.demoChanged.keep')}
        </Button>
      </div>
    </Sheet>
  )
}
