/**
 * First-time set-up.
 *
 * With the starting check switched on (app.settings.ts) a new driver goes through:
 *   1. Clear consent (nothing is stored until the driver agrees)
 *   2. Their usual week of shifts
 *   3. One tap: how long was the last main sleep?
 *   4. The snore check questions (left out when the snore check is switched off)
 *   5. "Where you stand": what those answers show, with a choice to save them or not
 *   6. A program, suggested from their week and their sleep
 *
 * With it switched off, set-up is consent, the usual week and picking a program.
 * With the three lights switched on there is no step 6: the app starts the program that fits
 * without asking, and the driver lands on Today, where the next check is waiting. They can
 * swap programs any time.
 *
 * The sleep hours and the snore result are held on this screen only. They are saved in one
 * go when the driver taps Save on step 5, and dropped if the driver chooses not to save.
 */
import { Database, Download, Eye, HeartPulse, MapPin, ShieldCheck } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { appSettings } from '../../../app.settings.ts'
import type { Light } from '../../../health-content/schema.ts'
import { useAppState, useRepo } from '../../app/AppState.tsx'
import { useConsents, useContent } from '../../app/hooks.ts'
import type { ShiftType, SnoreOutcome } from '../../data/types.ts'
import { classifySleep } from '../../domain/body.ts'
import { suggestPlan } from '../../domain/front-door.ts'
import type { Award } from '../../domain/points.ts'
import { toStamp } from '../../domain/times.ts'
import { Button } from '../../ui/Button.tsx'
import { Choice } from '../../ui/Choice.tsx'
import { ProgressBar, Toggle } from '../../ui/Controls.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { ShiftIcon } from '../../ui/ShiftIcon.tsx'
import { SleepTap } from '../../ui/SleepTap.tsx'
import { SnoreQuestions } from '../body/SnoreQuestions.tsx'
import { FirstReport } from './FirstReport.tsx'

type RosterChoice = 'day' | 'night' | 'longhaul' | 'mixed'
type StepId = 'consent' | 'week' | 'sleep' | 'snore' | 'report' | 'plan'

const WEEK: Record<RosterChoice, ShiftType[]> = {
  day: ['day', 'day', 'day', 'day', 'day', 'off', 'off'],
  night: ['night', 'night', 'night', 'night', 'night', 'off', 'off'],
  longhaul: ['longhaul', 'longhaul', 'longhaul', 'longhaul', 'longhaul', 'off', 'off'],
  mixed: ['day', 'day', 'day', 'day', 'day', 'off', 'off'],
}

const f = appSettings.features
/** The steps, in order. With the three lights there is no "pick a program" step: the app starts the one that fits. */
const STEPS: StepId[] = ['consent', 'week', ...(f.startingCheck ? (['sleep', ...(f.snoreCheck ? (['snore'] as const) : []), 'report'] as const) : []), ...(f.threeRisks ? [] : (['plan'] as const))]

export function Onboarding() {
  const { t } = useTranslation()
  const repo = useRepo()
  const { signOut, leaveDemo, mode } = useAppState()
  const content = useContent()
  const consents = useConsents()
  const { showAwards } = useToast()
  const { frontDoor } = content
  const [step, setStep] = useState<StepId>('consent')
  const [adult, setAdult] = useState(false)
  const [agree, setAgree] = useState(false)
  const [roster, setRoster] = useState<RosterChoice | null>(null)
  /** The two answers of the starting check. Held here only, until the driver taps Save. */
  const [sleepHours, setSleepHours] = useState<number | null>(null)
  const [snore, setSnore] = useState<SnoreOutcome | null>(null)
  const [saved, setSaved] = useState(false)
  const [programId, setProgramId] = useState<string | null>(null)
  const [otherPlans, setOtherPlans] = useState(false)
  const [busy, setBusy] = useState(false)

  // Someone who has already agreed (for example on another phone) skips straight to the roster.
  const current: StepId = step === 'consent' && consents?.core ? 'week' : step
  const index = STEPS.indexOf(current)
  const isLast = index === STEPS.length - 1
  const next = () => setStep(STEPS[index + 1] ?? current)
  const back = () => setStep(STEPS[index - 1] ?? current)
  const stepLabel = t('onboarding.step', { step: index + 1, total: STEPS.length })
  // A visitor trying the app as a new driver: everything stays on this phone.
  const demoVisitor = mode === 'demo'

  const sleepLight = sleepHours === null ? null : (classifySleep(content.sleep, sleepHours)?.light ?? null)
  const suggestion = f.startingCheck ? suggestPlan(frontDoor.plan, { nightRoster: roster === 'night', sleepLight }) : null
  /** The first program for a driver with this sleep light. With the starting check switched off it goes by the usual week alone. */
  const planFor = (light: Light | null) => (f.startingCheck ? suggestPlan(frontDoor.plan, { nightRoster: roster === 'night', sleepLight: light }).programId : roster === 'night' ? 'night-shift-reset' : content.programs.defaultProgramId)
  const suggestedId = planFor(sleepLight)
  const chosenProgram = programId ?? suggestedId
  const allPlans = suggestion ? [...content.programs.items.filter((p) => p.id === suggestedId), ...content.programs.items.filter((p) => p.id !== suggestedId)] : content.programs.items
  const plansShown = suggestion && !otherPlans ? allPlans.filter((p) => p.id === chosenProgram) : allPlans

  const agreeAndContinue = async () => {
    setBusy(true)
    await repo.recordConsent('core', true)
    setBusy(false)
    setStep('week')
  }

  /** Saves the two answers of the starting check, once. */
  const saveCheck = async () => {
    setBusy(true)
    const earned: Award[] = []
    if (sleepHours !== null) {
      // If set-up was closed half way and started again, today's sleep is already there. Two entries would add up.
      const today = repo.today()
      const already = (await repo.db.bodyEntries.toArray()).some((e) => e.measure === 'sleep' && !e.deleted && e.localDate === today)
      if (!already) earned.push(...(await repo.addBodyEntry({ measure: 'sleep', value: sleepHours })).earned)
    }
    if (snore) earned.push(...(await repo.saveSnoreCheck({ outcome: snore, contentVersion: content.snoreCheck.version })).earned)
    showAwards(earned)
    setSaved(true)
    setBusy(false)
    await advance(sleepLight)
  }

  /** "Don't save": the answers are dropped on the spot, and the first program no longer leans on them. */
  const dropCheck = () => {
    setSleepHours(null)
    setSnore(null)
    void advance(null)
  }

  const finish = async (program: string = chosenProgram) => {
    setBusy(true)
    await repo.setProgram(program)
    await repo.saveSettings({ roster: { pattern: [...WEEK[roster ?? 'mixed']] }, onboardedAt: toStamp(repo.now()) })
    setBusy(false)
  }

  /**
   * Moves on: to the next step, or out of set-up when this was the last one (the three lights
   * have no "pick a program" step). "light" is the sleep light the first program may lean on:
   * null when the driver gave no sleep, or chose not to save it.
   */
  const advance = async (light: Light | null) => {
    if (isLast) await finish(planFor(light))
    else next()
  }

  return (
    <main className="mx-auto flex h-full max-w-xl flex-col gap-5 overflow-y-auto p-6">
      {current === 'snore' ? null : <StepHeader label={stepLabel} value={(index + 1) / STEPS.length} />}

      {current === 'consent' ? (
        <div className="flex flex-1 flex-col gap-5">
          <h1 className="text-3xl font-bold">{t('onboarding.consent.title')}</h1>
          {demoVisitor ? (
            <p className="rounded-2xl border border-line bg-surface p-4 font-bold">{t('auth.demoFreshWarning')}</p>
          ) : appSettings.demoBuild ? (
            <p className="rounded-2xl border border-line bg-surface p-4 font-bold">{t('auth.demoBuildWarning')}</p>
          ) : null}
          <ul className="flex flex-col gap-4">
            <Point icon={<Database aria-hidden className="size-6 text-brand" />} title={t('onboarding.consent.whatTitle')} text={t('onboarding.consent.whatText')} />
            <Point icon={<MapPin aria-hidden className="size-6 text-brand" />} title={t('onboarding.consent.whereTitle')} text={demoVisitor ? t('privacy.whereDemo') : t('onboarding.consent.whereText')} />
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

      {current === 'week' ? (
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
            <Button size="xl" full disabled={!roster || busy} onClick={() => void advance(null)}>
              {t('common.continue')}
            </Button>
          </div>
        </div>
      ) : null}

      {current === 'sleep' ? (
        <div className="flex flex-1 flex-col gap-5">
          <div>
            <h1 className="text-3xl font-bold">{frontDoor.sleepTap.question}</h1>
            <p className="mt-2 text-lg text-muted">{frontDoor.sleepTap.hint}</p>
          </div>
          <SleepTap
            label={frontDoor.sleepTap.question}
            value={sleepHours}
            onPick={(hours) => {
              setSleepHours(hours)
              next()
            }}
          />
          <div className="mt-auto grid grid-cols-2 gap-3 pt-2">
            <Button variant="secondary" size="lg" onClick={back}>
              {t('common.back')}
            </Button>
            <Button
              variant="ghost"
              size="lg"
              onClick={() => {
                setSleepHours(null)
                next()
              }}
            >
              {t('onboarding.check.skip')}
            </Button>
          </div>
        </div>
      ) : null}

      {current === 'snore' ? (
        <SnoreQuestions
          lead={content.snoreCheck.intro}
          header={({ index: question, total, label }) => <StepHeader label={t('onboarding.check.stepAndQuestion', { step: stepLabel, question: label })} value={(index + (question + 1) / total) / STEPS.length} />}
          onDone={(result) => {
            setSnore(result)
            next()
          }}
          onBack={back}
          onStop={() => {
            setSnore(null)
            next()
          }}
          stopLabel={t('onboarding.check.skipQuestions')}
        />
      ) : null}

      {current === 'report' ? (
        <div className="flex flex-1 flex-col gap-5">
          <FirstReport sleepHours={sleepHours} snore={snore} snoreOffered={f.snoreCheck} />
          <div className="mt-auto flex flex-col gap-3 pt-2">
            {saved ? (
              <>
                <p role="status" className="text-center font-bold">
                  {t('onboarding.check.saved')}
                </p>
                <Button size="xl" full disabled={busy} onClick={() => void advance(sleepLight)}>
                  {t('common.continue')}
                </Button>
              </>
            ) : sleepHours !== null || snore ? (
              <>
                <Button size="xl" full disabled={busy} onClick={() => void saveCheck()}>
                  {t('onboarding.check.save')}
                </Button>
                <div className="grid grid-cols-2 gap-3">
                  <Button variant="secondary" size="lg" disabled={busy} onClick={back}>
                    {t('common.back')}
                  </Button>
                  <Button variant="ghost" size="lg" disabled={busy} onClick={dropCheck}>
                    {t('onboarding.check.dontSave')}
                  </Button>
                </div>
                <p className="text-center text-sm text-muted">{frontDoor.report.saveNote}</p>
              </>
            ) : (
              <>
                <Button size="xl" full disabled={busy} onClick={() => void advance(null)}>
                  {t('common.continue')}
                </Button>
                <Button variant="ghost" full disabled={busy} onClick={back}>
                  {t('common.back')}
                </Button>
              </>
            )}
          </div>
        </div>
      ) : null}

      {current === 'plan' ? (
        <div className="flex flex-1 flex-col gap-5">
          <div>
            <h1 className="text-3xl font-bold">{suggestion ? frontDoor.plan.title : t('onboarding.program.title')}</h1>
            <p className="mt-2 text-lg text-muted">{suggestion ? frontDoor.plan.text : t('onboarding.program.text')}</p>
          </div>
          <div role="radiogroup" aria-label={suggestion ? frontDoor.plan.title : t('onboarding.program.title')} className="flex flex-col gap-3">
            {plansShown.map((p) => (
              <Choice
                key={p.id}
                selected={chosenProgram === p.id}
                onSelect={() => setProgramId(p.id)}
                tag={suggestion && p.id === suggestedId ? t('onboarding.check.suggested') : undefined}
                title={p.name}
                text={`${p.summary} ${t('programs.daysLong', { count: p.days })}`}
                note={suggestion && p.id === suggestedId ? suggestion.reason : undefined}
              />
            ))}
          </div>
          {suggestion && !otherPlans ? (
            <Button variant="ghost" full onClick={() => setOtherPlans(true)}>
              {t('onboarding.check.otherPrograms')}
            </Button>
          ) : null}
          <div className="mt-auto flex flex-col gap-3 pt-2">
            <Button size="xl" full disabled={busy} onClick={() => void finish()}>
              {t('onboarding.program.start')}
            </Button>
            <Button variant="ghost" full disabled={busy} onClick={back}>
              {t('common.back')}
            </Button>
          </div>
        </div>
      ) : null}
    </main>
  )
}

function StepHeader({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="mb-2 text-sm font-bold text-muted">{label}</p>
      <ProgressBar value={value} label={label} />
    </div>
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

