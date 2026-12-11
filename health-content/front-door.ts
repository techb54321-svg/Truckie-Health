/**
 * The front door: what a driver meets first, and which check the app offers next.
 *
 * The app has ONE job: help a driver with the three things that put truck drivers most at
 * risk, which are poor sleep, type 2 diabetes and high blood pressure. This file ties the rest
 * of the app to that job:
 *   goals     the three lights (Sleep, Diabetes risk, Blood pressure): the rows on Today, the
 *             groups on Body check and on the first "Where you stand" screen
 *   starting  the first checks, in the order the Today screen offers them, one at a time
 *   sleepTap  the one-tap "how long did you sleep?" question
 *   report    the "Where you stand" screen shown after the first check
 *   plan      the first program the app starts, and why
 *   tired     the "Tired right now?" help on Today
 *
 * Nothing here is a new health threshold. Every light still comes from the threshold files,
 * the diabetes risk check and the snore check. This file only groups them and says what to
 * offer next. The "one change" a driver ticks each day is in one-change.ts.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'front-door',
  title: 'Front door: the three lights, the first checks and the first program',
  usedFor: 'The three lights on the Today screen (Sleep, Diabetes risk, Blood pressure) and the three checks behind them, offered one at a time; the first-time check and its "Where you stand" screen; the three groups on Body check; the first program the app starts; and the "Tired right now?" help.',
  review: 'needs-clinical-review',
  reviewNote: [
    'This file adds no new numbers. Each light comes from the threshold files, the diabetes risk check and the snore check. The groups, the order and the wording here are our own.',
    'Why a first check: in the United Kingdom trial, about 9 in 10 drivers in the program said feedback from their health checks pushed them to change something. So the app starts by showing a driver where they stand. The trial did not test a check like this one on its own.',
    'CHANGED (three lights): the Today screen is now built around three lights: Sleep, Diabetes risk and Blood pressure. A new driver does three checks, one at a time (about six minutes in total, once). Each check turns into a light. After that the screen shows the three lights, any GP reminder, and "your one change this week" with one tap a day (see the "one change" section). The daily check-in, the stretch and the three small tasks are still in the app, one tap away under "More for today". Why: a 2024 review of 19 studies found driver health programs did not shift blood pressure, weight or sleep, so the app leans on knowing your numbers and getting to a GP, and a 2026 review of 6 studies of driver health apps found drivers drop tools that need frequent input. Neither review tested a design like this one.',
    'DECIDE 1 (three groups): Body check, the first "Where you stand" screen and the Today screen show three groups, each with a light. "Sleep" covers sleep hours and the snore check. "Diabetes risk" covers the diabetes risk check, waist and weight. "Blood pressure" is blood pressure on its own. Is that the right way to group them, and are the names right? In particular: waist and weight sit under "Diabetes risk", so a red waist turns that light red even when the risk check itself came out low. Is that right?',
    'DECIDE 2 (worst light wins): each group shows the worst light of the numbers in it, with the words "Good", "Keep an eye on it" or "Act on this". It is not a score. Is a roll-up light like this safe to show?',
    'DECIDE 3 (the three checks): the first checks, in order, are sleep (hours, then the snore check), the diabetes risk check and blood pressure. The ones that need no gear come first. Waist is no longer one of the first checks: the diabetes risk check asks for a waist size range, and the monthly service asks for a measured waist later. Weight is left out because few drivers have scales on the road. Is that the right list and order?',
    'One check at a time: on the Today screen the next check is opened up and holds the main button. "Not now" puts off that one check for 14 days and the next thing takes its place. A check that has been put off stays on the screen as a row with no light, so it is never hidden. The yearly checks and the monthly service (see the long haul section) come back the same way, one at a time.',
    'DECIDE 4 (one-tap sleep): sleep is logged in whole hours with one tap, from "3 or less" (saved as 3) to "10 or more" (saved as 10). Body check still takes half hours. Is a rough whole number good enough for the sleep light?',
    'DECIDE 5 (a light from one sleep): the first "Where you stand" screen gives a sleep light from a single sleep, using the same cut-offs as the 7-day average, and says so. Under a red light it shows the heading ("Well short on sleep") but not the "See your GP" card, because the advice for that light is to see a GP if poor sleep keeps up for a few weeks. Under 5 hours it shows the "Sleepy? Stop and rest" card. The Sleep screen under Body check shows the full advice and the "See your GP" card, as it did before. Short sleep is still not put on the GP list. Is that right, or should the app wait for more sleeps before it shows a light?',
    'DECIDE 6 (first program): with the three lights switched on, set-up no longer asks the driver to pick a program. The app starts one quietly, by the same rules as before ("Night shift reset" for drivers who work nights, "Sleep first" when the sleep light is red, "Kickstart" for everyone else), and the driver can swap it under Programs. Is that right, and should blood pressure or diabetes risk steer the first program too?',
    'DECIDE 7 (tired right now): the "Tired right now?" help repeats what the tips already say: stop and rest, a 15 to 20 minute nap, walk around before driving again, and the snore check if it happens a lot. It says nothing about caffeine. Is anything missing or wrong?',
    'DECIDE 8 (the headline): the welcome screen says "Sleep better. Feel better. Stay on the road." and "Know where you stand on sleep, diabetes risk and blood pressure. Then change one small thing at a time." Are those fair for an app that gives general wellbeing information only? (The headline is in app.settings.ts.)',
    'DECIDE 9 (where a GP reminder sits): "See a doctor today" sits above everything on the Today screen and cannot be put off. Any other GP reminder sits straight under the three lights, on the first screenful. "See your GP soon" takes the main button at once, ahead of any check still to do. A routine "See your GP" waits its turn: while one of the first checks is still to do, that check holds the main button and the reminder is an amber row. Once the checks are done or put off, the reminder is the main card. Is that the right order, or should a routine "See your GP" reminder come before the remaining checks too?',
    'DECIDE 10 (the times): "about 2 minutes" for the sleep check, "about 3 minutes" for the diabetes risk check, "about 1 minute" for a blood pressure reading and "about six minutes in total" are our own estimates. They have not been timed with drivers.',
    'The "Sleep first" program is a placeholder, like the other programs. It uses tasks and routines that were already in the app.',
  ].join('\n'),
  sources: [
    S.guest2022,
    S.virgara2024,
    S.tadina2026,
    S.healthdirectWaist,
    S.healthdirectPreDiabetes,
    S.healthdirectSleep,
    S.sleepHealthHowMuch,
    S.sleepHealthShiftWork,
    S.sleepHealthShiftPractices,
    S.sleepHealthDrowsyDriving,
    S.healthdirectSleepApnoea,
    S.sleepHealthApnoea,
    S.hfBloodPressure,
    S.placeholder,
  ],
}

export const frontDoor = {
  meta,
  /**
   * The three lights. Each one is a row on Today and a group on Body check, in this order.
   *   members:  the numbers and checks in the group. The light is the worst light among them.
   *   optional: members that do not count as "not checked yet" when they are missing
   *   programs: the programs that suit this light, best fit first
   *   check:    the line on Today that says what the first check is, and about how many minutes it takes
   */
  goals: [
    {
      id: 'sleep',
      name: 'Sleep',
      members: ['sleep', 'snore'],
      optional: [],
      programs: ['sleep-first', 'night-shift-reset'],
      check: { text: 'How long you sleep, and a few questions about snoring.', minutes: 2 },
    },
    {
      id: 'diabetes',
      name: 'Diabetes risk',
      members: ['diabetes', 'waist', 'weight'],
      optional: ['waist', 'weight'],
      programs: ['eat-well-on-the-road', 'move-more'],
      check: { text: 'A few quick questions about you.', minutes: 3 },
    },
    {
      id: 'bp',
      name: 'Blood pressure',
      members: ['bp'],
      optional: [],
      programs: ['move-more', 'eat-well-on-the-road'],
      check: { text: 'One reading from a machine.', minutes: 1 },
    },
  ],
  /**
   * The first checks. The Today screen offers them one at a time, in this order. They are the
   * members of the three lights above, leaving out the optional ones. "title" is the small line
   * on the card when the three lights are switched off.
   */
  starting: {
    title: 'Your next check',
    order: ['sleep', 'snore', 'diabetes', 'bp'],
  },
  /** Logging sleep with one tap. Whole hours only. The first and last buttons stand for "or less" and "or more". */
  sleepTap: {
    question: 'How long was your last main sleep?',
    hint: 'A rough number is fine.',
    hours: [3, 4, 5, 6, 7, 8, 9, 10],
    lowestLabel: '3 or less',
    highestLabel: '10 or more',
    /** Asked straight after the Sleep question in the daily check-in. */
    followUp: 'About how many hours?',
    logged: 'Sleep logged for today.',
  },
  /** The "Where you stand" screen at the end of the first check. */
  report: {
    title: 'Where you stand',
    oneSleep: 'This light is from one sleep. Log your sleep each day and it will follow your average over a week.',
    noSleep: 'No sleep logged yet. You can add it when you check in.',
    noSnore: 'Snore check not done yet. The app will offer it again on Today.',
    restLead: 'The next checks show where you stand on these. The app offers them one at a time.',
    saveNote: 'Nothing from this check is saved until you tap Save.',
  },
  /**
   * The first program. With the three lights switched on the app starts it without asking; with
   * them off the driver picks, and this is the one suggested. Rules are checked top to bottom
   * and the first one that fits is used:
   *   night-roster = the driver said their usual week is night shifts
   *   sleep-red    = the sleep light from their last sleep is red
   *   always       = everyone else
   */
  plan: {
    title: 'Your program',
    text: 'A program gives you three small things to do each day, picked to fit your shift. You can swap programs any time.',
    suggest: [
      { when: 'night-roster', programId: 'night-shift-reset', reason: 'You work nights. This program is built around night shifts.' },
      { when: 'sleep-red', programId: 'sleep-first', reason: 'Your last sleep was short. This program puts sleep first.' },
      { when: 'always', programId: 'kickstart', reason: 'A gentle start, with one small win in each area.' },
    ],
    forGoal: 'A program for this',
    onIt: 'You are on this program.',
  },
  /** "Tired right now?" on Today. "card" names a safety card in safety.ts. */
  tired: {
    title: 'Tired right now?',
    card: 'sleepy',
    points: [
      { id: 'nap', text: 'A 15 to 20 minute nap can sharpen you up.' },
      { id: 'walk', text: 'Walk around for 5 to 10 minutes after, so you are fully awake before you drive.' },
      { id: 'often', text: 'Tired on most days? It can be a sign of sleep apnoea, which can be treated. The snore check takes about a minute.' },
    ],
  },
} as const

export type GoalId = (typeof frontDoor.goals)[number]['id']
export type GoalMember = (typeof frontDoor.goals)[number]['members'][number]
export type StartingCheckId = (typeof frontDoor.starting.order)[number]
