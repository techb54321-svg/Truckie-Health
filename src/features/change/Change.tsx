/**
 * "Your one change": where a driver picks, swaps or stops their one small habit.
 *
 * The habits are grouped by the light they are for (Sleep, Diabetes risk, Blood pressure).
 * The group for the light that most needs it comes first. The driver can pick any habit, for any light.
 * Only one runs at a time: starting a new one takes the place of the old one.
 *
 * With no change running, or a week that is up, the app's suggestion is already picked, so
 * starting takes one tap. While a change is running, that one is picked instead: there is
 * nothing to start until the driver taps a different habit, so one stray tap on the big
 * button cannot swap a change and start its week again. A short line says so.
 *
 * Which habits are offered for which light, and the line under each, is health content:
 * see health-content/one-change.ts. Nothing here promises that a habit will change a light.
 */
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useRepo } from '../../app/AppState.tsx'
import { useContent } from '../../app/hooks.ts'
import { pointsRules } from '../../domain/points.ts'
import { firstPick } from '../../domain/three-risks.ts'
import { Button } from '../../ui/Button.tsx'
import { Card, SectionTitle } from '../../ui/Card.tsx'
import { Choice } from '../../ui/Choice.tsx'
import { Dot } from '../../ui/Lamp.tsx'
import { useToast } from '../../ui/PointsToast.tsx'
import { Disclaimer } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { useThree } from '../today/use-three.ts'
import { WeekStrip } from './WeekStrip.tsx'

/** The line above the big button while there is nothing to start. The button points to it for a screen reader. */
const HINT = 'change-hint'

export function Change() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const repo = useRepo()
  const content = useContent()
  const three = useThree()
  const { showMessage } = useToast()
  /** The habit the driver has tapped on this screen, as "light:habit". null until they tap one. */
  const [picked, setPicked] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const rules = content.oneChange

  if (!three) return <Screen title={rules.title} back="/">{null}</Screen>

  const { change, suggestion, rows } = three
  const nameOf = (key: string) => content.habits.items.find((h) => h.key === key)?.name ?? key
  // The light the app suggests starting with comes first. The rest keep their usual order.
  const groups = [...rules.lights.filter((l) => l.goal === suggestion.goal), ...rules.lights.filter((l) => l.goal !== suggestion.goal)]
  const running = change !== null && !change.reviewDue
  // Until the driver taps a habit, the pick is the change that is running, or the app's suggestion when none is.
  const first = firstPick(rules, change, suggestion)
  const selected = picked ?? (first ? `${first.goal}:${first.habit}` : null)
  const selectedHabit = selected === null ? null : selected.slice(selected.indexOf(':') + 1)
  // Nothing is picked, or it is the change already running with its week still going: there is nothing to start.
  const nothingToStart = selectedHabit === null || (running && change.habitKey === selectedHabit)

  const start = async (habitKey: string) => {
    setBusy(true)
    await repo.chooseChange(habitKey)
    showMessage(t('change.started'))
    void navigate('/')
  }

  return (
    <Screen
      title={rules.title}
      back="/"
      footer={
        <>
          {nothingToStart ? (
            <p id={HINT} className="mb-2 text-center text-muted">
              {t('change.pickAnother')}
            </p>
          ) : null}
          <Button
            size="xl"
            full
            disabled={busy || nothingToStart}
            aria-describedby={nothingToStart ? HINT : undefined}
            onClick={() => {
              if (selectedHabit !== null) void start(selectedHabit)
            }}
          >
            {t('change.start')}
          </Button>
        </>
      }
    >
      {change ? (
        <Card>
          <p className="text-sm font-bold text-muted">{change.reviewDue ? rules.review.title : t('change.now')}</p>
          <h2 className="text-2xl font-bold leading-tight">{nameOf(change.habitKey)}</h2>
          <div className="mt-3">
            <WeekStrip days={change.days} />
          </div>
          <p className="mt-3 font-bold">{t('change.weekTicked', { ticked: change.ticked, total: change.days.length })}</p>
          {change.reviewDue ? <p className="mt-1 text-muted">{rules.review.text}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            {change.reviewDue ? (
              <Button size="md" variant="secondary" disabled={busy} onClick={() => void start(change.habitKey)}>
                {t('change.keep')}
              </Button>
            ) : null}
            <Button
              size="md"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                void repo.setHabitActive(change.habitKey, false)
                showMessage(t('change.stopped'))
              }}
            >
              {t('change.stop')}
            </Button>
          </div>
        </Card>
      ) : (
        <p className="text-lg">{rules.intro}</p>
      )}
      {change ? <p className="mt-4 text-muted">{t('change.oneAtATime')}</p> : null}

      <div role="radiogroup" aria-label={t('change.chooseTitle')}>
        {groups.map((light) => {
          const row = rows.find((r) => r.goal.id === light.goal)
          const colour = row?.now.light ?? null
          return (
            <section key={light.goal} aria-label={light.lead} className="mt-6">
              <SectionTitle
                action={
                  <span className="flex items-center gap-2 text-sm font-bold text-muted">
                    {colour ? <Dot light={colour} /> : null}
                    {t(`body.light.${colour ?? 'none'}`)}
                  </span>
                }
              >
                {light.lead}
              </SectionTitle>
              <div className="flex flex-col gap-3">
                {light.options.map((option) => {
                  const id = `${light.goal}:${option.habit}`
                  const isNow = running && change.habitKey === option.habit
                  const suggested = suggestion.flagged && light.goal === suggestion.goal && option.habit === suggestion.habit
                  return (
                    <Choice
                      key={id}
                      selected={selected === id}
                      onSelect={() => setPicked(id)}
                      tag={isNow ? t('change.now') : suggested ? rules.startHere : undefined}
                      title={nameOf(option.habit)}
                      text={option.why}
                      note={'note' in option ? option.note : undefined}
                    />
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>

      <p className="mt-6 text-sm text-muted">{t('change.pointsNote', { points: pointsRules.awards.habit })}</p>
      <Disclaimer />
    </Screen>
  )
}
