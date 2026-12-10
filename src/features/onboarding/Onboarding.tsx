/**
 * First-time set-up, in three short steps:
 *   1. Clear consent (nothing is stored until the driver agrees)
 *   2. Their usual week of shifts
 *   3. Pick a program
 */
import { Check, Database, Download, Eye, HeartPulse, MapPin, ShieldCheck } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { appSettings } from '../../../app.settings.ts'
import { useAppState, useRepo } from '../../app/AppState.tsx'
import { useConsents, useContent } from '../../app/hooks.ts'
import type { ShiftType } from '../../data/types.ts'
import { toStamp } from '../../domain/times.ts'
import { Button } from '../../ui/Button.tsx'
import { ProgressBar, Toggle } from '../../ui/Controls.tsx'
import { ShiftIcon } from '../../ui/ShiftIcon.tsx'

type RosterChoice = 'day' | 'night' | 'longhaul' | 'mixed'

const WEEK: Record<RosterChoice, ShiftType[]> = {
  day: ['day', 'day', 'day', 'day', 'day', 'off', 'off'],
  night: ['night', 'night', 'night', 'night', 'night', 'off', 'off'],
  longhaul: ['longhaul', 'longhaul', 'longhaul', 'longhaul', 'longhaul', 'off', 'off'],
  mixed: ['day', 'day', 'day', 'day', 'day', 'off', 'off'],
}

export function Onboarding() {
  const { t } = useTranslation()
  const repo = useRepo()
  const { signOut, leaveDemo, mode } = useAppState()
  const content = useContent()
  const consents = useConsents()
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [adult, setAdult] = useState(false)
  const [agree, setAgree] = useState(false)
  const [roster, setRoster] = useState<RosterChoice | null>(null)
  const [programId, setProgramId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Someone who has already agreed (for example on another phone) skips straight to the roster.
  const current = step === 1 && consents?.core ? 2 : step
  const suggested = roster === 'night' ? 'night-shift-reset' : content.programs.defaultProgramId
  const chosenProgram = programId ?? suggested

  const agreeAndContinue = async () => {
    setBusy(true)
    await repo.recordConsent('core', true)
    setBusy(false)
    setStep(2)
  }

  const finish = async () => {
    setBusy(true)
    await repo.saveSettings({ roster: { pattern: [...WEEK[roster ?? 'mixed']] }, onboardedAt: toStamp(repo.now()) })
    await repo.setProgram(chosenProgram)
    setBusy(false)
  }

  return (
    <main className="mx-auto flex h-full max-w-xl flex-col overflow-y-auto p-6">
      <div className="mb-5">
        <p className="mb-2 text-sm font-bold text-muted">{t('onboarding.step', { step: current, total: 3 })}</p>
        <ProgressBar value={current / 3} label={t('onboarding.step', { step: current, total: 3 })} />
      </div>

      {current === 1 ? (
        <div className="flex flex-1 flex-col gap-5">
          <h1 className="text-3xl font-bold">{t('onboarding.consent.title')}</h1>
          {appSettings.demoBuild ? <p className="rounded-2xl border border-line bg-surface p-4 font-bold">{t('auth.demoBuildWarning')}</p> : null}
          <ul className="flex flex-col gap-4">
            <Point icon={<Database aria-hidden className="size-6 text-brand" />} title={t('onboarding.consent.whatTitle')} text={t('onboarding.consent.whatText')} />
            <Point icon={<MapPin aria-hidden className="size-6 text-brand" />} title={t('onboarding.consent.whereTitle')} text={t('onboarding.consent.whereText')} />
            <Point icon={<Eye aria-hidden className="size-6 text-brand" />} title={t('onboarding.consent.whoTitle')} text={t('onboarding.consent.whoText')} />
            <Point icon={<ShieldCheck aria-hidden className="size-6 text-brand" />} title={t('onboarding.consent.medicalTitle')} text={t('onboarding.consent.medicalText')} />
            <Point icon={<Download aria-hidden className="size-6 text-brand" />} title={t('onboarding.consent.choiceTitle')} text={t('onboarding.consent.choiceText')} />
            <Point icon={<HeartPulse aria-hidden className="size-6 text-brand" />} title={t('onboarding.consent.safetyTitle')} text={content.safety.disclaimer.long} />
          </ul>
          <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
            <Toggle checked={adult} onChange={setAdult} label={t('onboarding.consent.adult')} />
            <Toggle checked={agree} onChange={setAgree} label={t('onboarding.consent.agree')} text={t('onboarding.consent.agreeText')} />
          </div>
          <div className="mt-auto flex flex-col gap-3 pt-2">
            <Button size="xl" full disabled={!adult || !agree || busy} onClick={() => void agreeAndContinue()}>
              {t('onboarding.consent.continue')}
            </Button>
            <Button variant="ghost" full onClick={() => void (mode === 'demo' ? leaveDemo() : signOut())}>
              {t('onboarding.consent.decline')}
            </Button>
          </div>
        </div>
      ) : null}

      {current === 2 ? (
        <div className="flex flex-1 flex-col gap-5">
          <div>
            <h1 className="text-3xl font-bold">{t('onboarding.roster.title')}</h1>
            <p className="mt-2 text-lg text-muted">{t('onboarding.roster.text')}</p>
          </div>
          <div role="radiogroup" aria-label={t('onboarding.roster.title')} className="flex flex-col gap-3">
            {(['day', 'night', 'longhaul', 'mixed'] as const).map((choice) => (
              <Choice key={choice} selected={roster === choice} onSelect={() => setRoster(choice)} icon={<ShiftIcon shift={choice === 'mixed' ? 'off' : choice} className="size-7" />} title={t(`onboarding.roster.${choice}`)} text={t(`onboarding.roster.${choice}Text`)} />
            ))}
          </div>
          <div className="mt-auto pt-2">
            <Button size="xl" full disabled={!roster} onClick={() => setStep(3)}>
              {t('common.continue')}
            </Button>
          </div>
        </div>
      ) : null}

      {current === 3 ? (
        <div className="flex flex-1 flex-col gap-5">
          <div>
            <h1 className="text-3xl font-bold">{t('onboarding.program.title')}</h1>
            <p className="mt-2 text-lg text-muted">{t('onboarding.program.text')}</p>
          </div>
          <div role="radiogroup" aria-label={t('onboarding.program.title')} className="flex flex-col gap-3">
            {content.programs.items.map((p) => (
              <Choice key={p.id} selected={chosenProgram === p.id} onSelect={() => setProgramId(p.id)} title={p.name} text={`${p.summary} ${t('programs.daysLong', { count: p.days })}`} />
            ))}
          </div>
          <div className="mt-auto flex flex-col gap-3 pt-2">
            <Button size="xl" full disabled={busy} onClick={() => void finish()}>
              {t('onboarding.program.start')}
            </Button>
            <Button variant="ghost" full onClick={() => setStep(2)}>
              {t('common.back')}
            </Button>
          </div>
        </div>
      ) : null}
    </main>
  )
}

function Point({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span>
        <span className="block font-bold">{title}</span>
        <span className="block text-muted">{text}</span>
      </span>
    </li>
  )
}

function Choice({ selected, onSelect, icon, title, text }: { selected: boolean; onSelect: () => void; icon?: ReactNode; title: string; text: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex min-h-20 w-full items-center gap-4 rounded-2xl border-2 p-4 text-left ${selected ? 'border-brand bg-brand/10' : 'border-line bg-surface'}`}
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold">{title}</span>
        <span className="block text-muted">{text}</span>
      </span>
      <span aria-hidden className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 ${selected ? 'border-brand bg-brand text-on-brand' : 'border-line'}`}>
        {selected ? <Check className="size-5" strokeWidth={3} /> : null}
      </span>
    </button>
  )
}
