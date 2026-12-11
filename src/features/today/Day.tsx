/**
 * "More for today": the day's steps on a screen of their own, one tap from Today.
 *
 * With the three lights switched on, the Today screen asks for very little: a check now and
 * then, and one tick a day. The check-in, the stretch and the three small things from the
 * driver's program are still here for anyone who wants them, as ONE numbered list with ONE
 * count, exactly as before.
 */
import { ChevronRight, Lightbulb } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { appSettings } from '../../../app.settings.ts'
import { useContent, useSettings, useShift, useToday } from '../../app/hooks.ts'
import { findProgram, tipOfTheDay } from '../../domain/shift.ts'
import { Card, SectionTitle } from '../../ui/Card.tsx'
import { Disclaimer } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { DaySteps } from './DaySteps.tsx'
import { useDay } from './use-day.ts'

export function Day() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const content = useContent()
  const today = useToday()
  const settings = useSettings()
  const shift = useShift(today)
  const day = useDay()
  const title = t('today.three.more.title')

  if (!settings || !shift || !day) return <Screen title={title} back="/">{null}</Screen>

  const { plan } = day
  const program = findProgram(content.programs, settings.programId)
  return (
    <Screen title={title} back="/">
      <p className="text-lg text-muted">{t('today.day.intro')}</p>
      <SectionTitle action={<span className="text-sm font-bold text-muted">{t('today.steps.count', { done: plan.done, total: plan.total })}</span>}>{t('today.steps.title')}</SectionTitle>
      <DaySteps day={day} />
      <button type="button" onClick={() => void navigate('/programs')} className="mt-1 flex min-h-12 w-full items-center gap-2 text-left text-sm text-muted">
        <span className="min-w-0 flex-1">{t('today.programLine', { program: program.name })}</span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </button>

      {appSettings.features.pitStop ? null : (
        <>
          {/* With the guided stretch switched off there is no finish screen, so the day's tip lives here. */}
          <SectionTitle>{t('today.tipTitle')}</SectionTitle>
          <Card className="flex items-start gap-3">
            <Lightbulb aria-hidden className="mt-0.5 size-6 shrink-0 text-brand" />
            <p className="text-lg">{tipOfTheDay(content.shiftTips, shift, today).tip.text}</p>
          </Card>
        </>
      )}
      <Disclaimer />
    </Screen>
  )
}
