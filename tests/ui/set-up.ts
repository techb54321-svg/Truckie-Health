/**
 * First-time set-up, tapped through the way a new driver would do it:
 * agree, pick a usual week, do (or skip) the 2-minute starting check, and (with the three
 * lights switched off) start a program.
 *
 * The login tests and the tests for the newer parts both use it, so a change to the
 * set-up screens is fixed here once.
 */
import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { words, wordsAnywhere } from './words.ts'

export type Week = 'day' | 'night' | 'longhaul' | 'mixed'

export interface SetUpChoices {
  /** The usual week to pick. Nights, unless a test says otherwise. */
  roster?: Week
  /** The hours button to tap on the sleep step. Left out, the driver taps "Skip". */
  sleepHours?: number
  /** Answers the snore questions: "yes" to the ones named, "no" to the rest. Left out, the driver taps "Skip these". */
  snoreYesTo?: readonly string[]
  /** On "Where you stand": tap Save (the usual) or "Don't save". Only asked when there is something to save. */
  save?: boolean
}

const tap = content.frontDoor.sleepTap
const report = content.frontDoor.report

/** The words on the sleep button for a number of hours: "3 or less", "7", "10 or more". */
export function sleepButton(hours: number): string {
  if (hours === tap.hours[0]) return tap.lowestLabel
  if (hours === tap.hours.at(-1)) return tap.highestLabel
  return String(hours)
}

/** Ticks both boxes on the consent screen and carries on. */
export async function agree(user: UserEvent): Promise<void> {
  await screen.findByRole('heading', { name: words('onboarding.consent.title') })
  await user.click(screen.getByRole('switch', { name: words('onboarding.consent.adult') }))
  await user.click(screen.getByRole('switch', { name: wordsAnywhere('onboarding.consent.agree') }))
  await user.click(screen.getByRole('button', { name: words('onboarding.consent.continue') }))
}

/** "What is your usual week?" */
export async function pickWeek(user: UserEvent, roster: Week): Promise<void> {
  await user.click(await screen.findByRole('radio', { name: wordsAnywhere(`onboarding.roster.${roster}`) }))
  await user.click(screen.getByRole('button', { name: words('common.continue') }))
}

/** "How long was your last main sleep?": one tap on a number of hours, or "Skip" when none is given. */
export async function answerSleep(user: UserEvent, hours?: number): Promise<void> {
  const group = await screen.findByRole('group', { name: tap.question })
  if (hours === undefined) await user.click(screen.getByRole('button', { name: words('onboarding.check.skip') }))
  else await user.click(within(group).getByRole('button', { name: sleepButton(hours) }))
}

/** Answers every snore question on the screen: "yes" to the ones named, "no" to the rest. */
export async function answerSnoreQuestions(user: UserEvent, yesTo: readonly string[]): Promise<void> {
  const snore = content.snoreCheck
  for (const question of snore.questions) {
    const group = await screen.findByRole('radiogroup', { name: question.text })
    await user.click(within(group).getByRole('radio', { name: yesTo.includes(question.id) ? snore.answers.yes : snore.answers.no }))
  }
}

/** The snore questions inside set-up: answered, or "Skip these" when no answers are given. */
export async function answerSnore(user: UserEvent, yesTo?: readonly string[]): Promise<void> {
  if (yesTo === undefined) await user.click(await screen.findByRole('button', { name: words('onboarding.check.skipQuestions') }))
  else await answerSnoreQuestions(user, yesTo)
}

/** Waits for the "Where you stand" screen. */
export async function whereYouStand(): Promise<void> {
  await screen.findByRole('heading', { level: 1, name: report.title })
}

/** Waits for the program step, and hands back its Start button. */
export async function programStep(): Promise<HTMLElement> {
  return screen.findByRole('button', { name: words('onboarding.program.start') })
}

/** From the "usual week" step to the Today screen. With nothing chosen, the driver skips the starting check. */
export async function setUp(user: UserEvent, choices: SetUpChoices = {}): Promise<void> {
  const { roster = 'night', sleepHours, snoreYesTo, save = true } = choices
  await pickWeek(user, roster)

  if (appSettings.features.startingCheck) {
    await answerSleep(user, sleepHours)
    const snoreAsked = appSettings.features.snoreCheck
    if (snoreAsked) await answerSnore(user, snoreYesTo)
    await whereYouStand()
    const somethingToSave = sleepHours !== undefined || (snoreAsked && snoreYesTo !== undefined)
    await user.click(screen.getByRole('button', { name: words(somethingToSave ? (save ? 'onboarding.check.save' : 'onboarding.check.dontSave') : 'common.continue') }))
  }

  // With the three lights there is no program to pick: the app starts one that suits, and Today opens.
  if (!appSettings.features.threeRisks) await user.click(await programStep())
  await screen.findByRole('heading', { name: words('today.title') })
}

/** Consent and set-up, all the way to the Today screen. */
export async function agreeAndSetUp(user: UserEvent, choices: SetUpChoices = {}): Promise<void> {
  await agree(user)
  await setUp(user, choices)
}
