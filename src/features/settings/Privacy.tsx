/**
 * Privacy: what is kept and who can see it, the consent switches, and the driver's
 * right to download or delete everything.
 */
import { Download, Eye, Lock, Map as MapIcon, MapPin, ShieldCheck, Trash2 } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { appSettings } from '../../../app.settings.ts'
import { useAppState, useRepo } from '../../app/AppState.tsx'
import { useConsents, useToday } from '../../app/hooks.ts'
import { formatDate, localDateOfStamp } from '../../lib/format.ts'
import { getLocationOk, getStreetDetail, setLocationOk, setStreetDetail } from '../../lib/prefs.ts'
import { Button } from '../../ui/Button.tsx'
import { Card, SectionTitle } from '../../ui/Card.tsx'
import { Toggle } from '../../ui/Controls.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'

const LATER = ['coach', 'fleet', 'leaderboard', 'feed'] as const

/** "Truckie Health" becomes "truckie-health", so it is safe in a file name. */
function fileSafe(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

function saveFile(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function Privacy() {
  const { t, i18n } = useTranslation()
  const repo = useRepo()
  const today = useToday()
  const { demoKind, mode, backend, deleteEverything, leaveDemo } = useAppState()
  const consents = useConsents()
  const { showMessage } = useToast()
  const history = useLiveQuery(async () => (await repo.db.consents.toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12), [repo])
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  // The two map choices live on this phone only (see lib/prefs.ts), so they are read from there.
  const [locationOk, setLocation] = useState(getLocationOk)
  const [streets, setStreets] = useState(getStreetDetail)

  if (!consents) return <Screen title={t('privacy.title')} back="/more">{null}</Screen>

  const download = async () => {
    setBusy(true)
    let server: unknown = null
    let serverNote = t('privacy.exportNoServer')
    if (mode === 'user') {
      try {
        server = await backend.exportMyData()
        serverNote = t('privacy.exportServerIncluded')
      } catch {
        serverNote = t('privacy.exportServerMissing')
      }
    }
    const { app, exportedAt, data } = await repo.exportAll()
    const file = { app, exportedAt, note: t('privacy.exportNote'), data, serverCopyNote: serverNote, serverCopy: server }
    saveFile(`${fileSafe(appSettings.name)}-${t('privacy.exportFileName')}-${today}.json`, JSON.stringify(file, null, 2))
    setBusy(false)
    showMessage(t('privacy.exportDone'))
  }

  const remove = async () => {
    setBusy(true)
    setProblem(null)
    try {
      if (mode === 'demo') await leaveDemo()
      else await deleteEverything()
    } catch {
      setProblem(t('privacy.deleteFailed'))
      setBusy(false)
    }
  }

  // In the demo, "delete" wipes the demo from this phone: the made-up driver, or what a visitor entered.
  const demoText = demoKind === 'fresh' ? t('privacy.deleteFreshText') : t('privacy.deleteDemoText')

  return (
    <Screen title={t('privacy.title')} back="/more">
      <Card className="flex flex-col gap-4">
        <p className="flex items-start gap-3">
          <MapPin aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
          <span>{mode === 'demo' ? t('privacy.whereDemo') : t('privacy.where')}</span>
        </p>
        <p className="flex items-start gap-3">
          <Eye aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
          <span>{t('privacy.who')}</span>
        </p>
        <p className="flex items-start gap-3">
          <Lock aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
          <span>{t('privacy.employer')}</span>
        </p>
        <p className="flex items-start gap-3">
          <ShieldCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
          <span>{t('privacy.medical')}</span>
        </p>
      </Card>

      <SectionTitle>{t('privacy.choicesTitle')}</SectionTitle>
      <Card className="flex flex-col gap-5">
        <Toggle checked={consents.core} disabled onChange={() => {}} label={t('consent.core.label')} text={t('consent.core.text')} />
        <Toggle checked={consents.ai_basic} onChange={(next) => void repo.recordConsent('ai_basic', next)} label={t('consent.ai_basic.label')} text={t('consent.ai_basic.text')} />
        <Toggle checked={consents.ai_activity} disabled={!consents.ai_basic} onChange={(next) => void repo.recordConsent('ai_activity', next)} label={t('consent.ai_activity.label')} text={t('consent.ai_activity.text')} />
        <Toggle checked={consents.ai_body} disabled={!consents.ai_basic} onChange={(next) => void repo.recordConsent('ai_body', next)} label={t('consent.ai_body.label')} text={t('consent.ai_body.text')} />
      </Card>
      <p className="mt-3 text-sm text-muted">{t('privacy.laterIntro')}</p>
      <ul className="mt-1 list-disc pl-6 text-sm text-muted">
        {LATER.map((key) => (
          <li key={key}>{t(`privacy.later.${key}`)}</li>
        ))}
      </ul>

      {appSettings.features.stopsMap ? (
        <>
          <SectionTitle>{t('privacy.map.title')}</SectionTitle>
          <Card className="flex flex-col gap-5">
            <p className="flex items-start gap-3">
              <MapIcon aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
              <span>{t('privacy.map.own')}</span>
            </p>
            {appSettings.features.nearMe ? (
              <Toggle
                checked={locationOk}
                onChange={(next) => {
                  setLocationOk(next)
                  setLocation(next)
                }}
                label={t('privacy.map.locationLabel')}
                text={t('privacy.map.locationText')}
              />
            ) : null}
            {appSettings.features.onlineStreetDetail ? (
              <Toggle
                checked={streets}
                onChange={(next) => {
                  setStreetDetail(next)
                  setStreets(next)
                }}
                label={t('stops.street.label')}
                text={t('stops.street.text')}
              />
            ) : null}
            <p className="text-sm text-muted">{t('privacy.map.openIn')}</p>
          </Card>
        </>
      ) : null}

      <SectionTitle>{t('privacy.historyTitle')}</SectionTitle>
      {history && history.length > 0 ? (
        <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
          {history.map((row) => (
            <li key={row.id} className="px-4 py-3">
              <span className="block font-bold">
                {t(`consent.${row.kind}.label`)}: {row.granted ? t('privacy.saidYes') : t('privacy.saidNo')}
              </span>
              <span className="block text-sm text-muted">{formatDate(localDateOfStamp(row.createdAt), i18n.language, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">{t('privacy.noHistory')}</p>
      )}

      <SectionTitle>{t('privacy.yoursTitle')}</SectionTitle>
      <div className="flex flex-col gap-3">
        <Button variant="secondary" size="lg" full disabled={busy} icon={<Download aria-hidden className="size-6" />} onClick={() => void download()}>
          {t('privacy.download')}
        </Button>
        <p className="text-sm text-muted">{t('privacy.downloadText')}</p>
        <Button variant="danger" size="lg" full icon={<Trash2 aria-hidden className="size-6" />} onClick={() => setConfirming(true)}>
          {mode === 'demo' ? t('privacy.deleteDemo') : t('privacy.delete')}
        </Button>
        <p className="text-sm text-muted">{mode === 'demo' ? demoText : t('privacy.deleteText')}</p>
      </div>

      <Sheet title={mode === 'demo' ? t('privacy.deleteDemo') : t('privacy.delete')} open={confirming} onClose={() => setConfirming(false)}>
        <p className="mb-4 text-lg">{mode === 'demo' ? demoText : t('privacy.deleteConfirm')}</p>
        {problem ? (
          <p role="alert" className="mb-3 font-bold text-stop">
            {problem}
          </p>
        ) : null}
        <div className="flex flex-col gap-3">
          <Button variant="danger" size="xl" full disabled={busy} onClick={() => void remove()}>
            {t('privacy.deleteYes')}
          </Button>
          <Button variant="secondary" size="lg" full onClick={() => setConfirming(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </Sheet>
    </Screen>
  )
}
