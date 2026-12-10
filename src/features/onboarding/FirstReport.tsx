/**
 * "Where you stand": the screen at the end of the first check.
 *
 * It shows what the driver's two answers mean for the Sleep goal (their last sleep and the
 * snore check), and names the three checks that are still to come for Waist and heart.
 * It only shows. Nothing is saved here: the set-up screen does that when the driver says so.
 *
 * Every light and every line of advice comes from the health-content folder.
 */
import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useContent } from '../../app/hooks.ts'
import type { SnoreOutcome } from '../../data/types.ts'
import { classifySleep } from '../../domain/body.ts'
import { outcomeInfo } from '../../domain/snore-check.ts'
import { Card, RowLink } from '../../ui/Card.tsx'
import { Lamp } from '../../ui/Lamp.tsx'
import { cardForAction, SafetyCardView } from '../../ui/SafetyCard.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { SnoreNextSteps } from '../body/SnoreQuestions.tsx'

export interface FirstReportProps {
  /** The driver's last main sleep, from one tap. null = skipped. */
  sleepHours: number | null
  /** The snore check result. null = skipped, or the snore check is switched off. */
  snore: SnoreOutcome | null
  /** false when the snore check is switched off in app.settings.ts. */
  snoreOffered: boolean
}

export function FirstReport({ sleepHours, snore, snoreOffered }: FirstReportProps) {
  const { t } = useTranslation()
  const content = useContent()
  const { frontDoor } = content
  const { report } = frontDoor
  const [nextOpen, setNextOpen] = useState(false)

  const sleepGoal = frontDoor.goals.find((g) => g.id === 'sleep') ?? frontDoor.goals[0]
  const heartGoal = frontDoor.goals.find((g) => g.id === 'heart') ?? frontDoor.goals[1]
  const sleepBand = sleepHours === null ? null : classifySleep(content.sleep, sleepHours)
  const info = snore ? outcomeInfo(content.snoreCheck, snore) : null

  // The safety cards for this section, each shown once even when two answers ask for the same one.
  const cards: string[] = []
  const addCard = (id: string | null) => {
    if (id && !cards.includes(id)) cards.push(id)
  }
  if (sleepHours !== null && sleepHours < content.sleep.shortNight.belowHours) addCard(content.sleep.shortNight.card)
  if (info) {
    addCard(cardForAction(content.safety, info.action))
    addCard(info.alsoCard)
  }

  // The starting checks still to come, in the order the app will suggest them.
  const heartMembers: readonly string[] = heartGoal.members
  const stillToDo = frontDoor.starting.order.filter((id): id is 'diabetes' | 'waist' | 'bp' => id !== 'sleep' && id !== 'snore' && heartMembers.includes(id))

  return (
    <>
      <h1 className="text-3xl font-bold">{report.title}</h1>

      <section aria-label={sleepGoal.name}>
        <h2 className="mb-2 text-lg font-bold">{sleepGoal.name}</h2>
        <Card className="flex flex-col gap-4">
          <div className="flex items-start gap-4">
            <Lamp light={sleepBand?.light ?? null} size="lg" />
            <div className="min-w-0 flex-1">
              {sleepHours === null ? (
                <p className="text-muted">{report.noSleep}</p>
              ) : (
                <>
                  <p className="text-2xl font-bold">{t('onboarding.check.aboutHours', { count: sleepHours })}</p>
                  {sleepBand ? <p className="font-bold">{sleepBand.title}</p> : null}
                  <p className="mt-1 text-sm text-muted">{report.oneSleep}</p>
                </>
              )}
            </div>
          </div>
          {snoreOffered ? (
            <div className="flex items-start gap-4 border-t border-line pt-4">
              <Lamp light={info?.light ?? null} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-muted">{content.snoreCheck.name}</p>
                {info ? (
                  <>
                    <p className="text-xl font-bold">{info.title}</p>
                    <p className="mt-1">{info.advice}</p>
                  </>
                ) : (
                  <p className="text-muted">{report.noSnore}</p>
                )}
              </div>
            </div>
          ) : null}
        </Card>
        {cards.map((id) => (
          <div key={id} className="mt-3">
            <SafetyCardView id={id} />
          </div>
        ))}
        {info && snore !== 'none' ? (
          <div className="mt-3">
            <RowLink title={content.snoreCheck.next.title} right={<ChevronRight aria-hidden className="size-6 text-muted" />} onClick={() => setNextOpen(true)} />
          </div>
        ) : null}
        {info ? <p className="mt-3 text-sm text-muted">{content.snoreCheck.notDiagnosis}</p> : null}
      </section>

      <section aria-label={heartGoal.name}>
        <h2 className="mb-2 text-lg font-bold">{heartGoal.name}</h2>
        <Card>
          <p>{report.heartLead}</p>
          <ul className="mt-3 flex flex-col gap-3">
            {stillToDo.map((id) => (
              <li key={id} className="flex items-start gap-3">
                <Lamp light={null} size="sm" />
                <span className="min-w-0">
                  <span className="block font-bold">{t(`body.measure.${id}`)}</span>
                  <span className="block text-sm text-muted">{id === 'diabetes' ? content.longHaul.yearly.diabetesCheck.text : t(`body.empty.${id}`)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <Sheet title={content.snoreCheck.next.title} open={nextOpen} onClose={() => setNextOpen(false)}>
        <SnoreNextSteps />
        <p className="mt-4 text-sm text-muted">{content.snoreCheck.notDiagnosis}</p>
      </Sheet>
    </>
  )
}
