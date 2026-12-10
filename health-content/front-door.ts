/**
 * The front door: what a driver meets first, and which check the app offers next.
 *
 * The app has ONE job: help a driver sleep better, and look after their waist, blood pressure
 * and diabetes risk. This file ties the rest of the app to that job:
 *   goals     the two groups on Body check and on the first "Where you stand" screen, and the lights row on Today
 *   starting  the five starting checks, in the order the Today screen offers them, one at a time
 *   sleepTap  the one-tap "how long did you sleep?" question
 *   report    the "Where you stand" screen shown after the first check
 *   plan      the first program the app suggests, and why
 *   tired     the "Tired right now?" help on Today
 *
 * Nothing here is a new health threshold. Every light still comes from the threshold files
 * and the snore check. This file only groups them and says what to offer next.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'front-door',
  title: 'Front door: the two goals, the starting checks and the first program',
  usedFor: 'The first-time check and its "Where you stand" screen, the "Your next check" card on Today (one check at a time), the "Where you stand" row on Today, the two groups on Body check, the first program the app suggests, and the "Tired right now?" help.',
  review: 'needs-clinical-review',
  reviewNote: [
    'This file adds no new numbers. Each light comes from the threshold files and the snore check. The groups, the order and the wording here are our own.',
    'Why a first check: in the United Kingdom trial, about 9 in 10 drivers in the program said feedback from their health checks pushed them to change something. So the app now starts by showing a driver where they stand, and suggests the first program from that. The trial did not test a check like this one on its own.',
    'CHANGED (step by step): the Today screen no longer shows the two lights as tiles at the top, or a "starting checks" card with its own count. Today is now one numbered list of the day\'s steps, and under it the app offers ONE other thing at a time. The two lights sit in one quiet row near the bottom of Today, headed "Where you stand". A tap on it opens Body check. The row is always there, so a red light stays in sight on Today even when its GP reminder has been put off, or when it has none (a red sleep light does not go on the GP list).',
    'DECIDE 1 (two groups): Body check, the first "Where you stand" screen and one row on Today show two groups, each with a light. "Sleep" covers sleep hours and the snore check. "Waist and heart" covers waist, blood pressure, weight and the diabetes risk check. Is that the right way to group them, and are the names right?',
    'DECIDE 2 (worst light wins): each group shows the worst light of the numbers in it, with the words "Good", "Keep an eye on it" or "Act on this", and how many are not checked yet. It is not a score. Is a roll-up light like this safe to show?',
    'DECIDE 3 (starting checks): the five starting checks, in order, are sleep hours, the snore check, the diabetes risk check, waist and blood pressure. The ones that need no gear come first. Weight is left out because few drivers have scales on the road. Is that the right list and order?',
    'One check at a time: the Today screen offers the next starting check in a card called "Your next check". "Not now" puts off that one check for 14 days and the next one takes its place. The yearly checks and the monthly service (see the long haul section) follow once the starting checks are done or put off. A GP reminder comes before any check. The driver medical countdown is not part of this: it is a row of its own on Today.',
    'DECIDE 4 (one-tap sleep): sleep is logged in whole hours with one tap, from "3 or less" (saved as 3) to "10 or more" (saved as 10). Body check still takes half hours. Is a rough whole number good enough for the sleep light?',
    'DECIDE 5 (a light from one sleep): the first "Where you stand" screen gives a sleep light from a single sleep, using the same cut-offs as the 7-day average, and says so. Under a red light it shows the heading ("Well short on sleep") but not the "See your GP" card, because the advice for that light is to see a GP if poor sleep keeps up for a few weeks. Under 5 hours it shows the "Sleepy? Stop and rest" card. The Sleep screen under Body check shows the full advice and the "See your GP" card, as it did before, and with one-tap logging more drivers will see that on their first day. Short sleep is still not put on the GP list. Is that right, or should the app wait for more sleeps before it shows a light?',
    'DECIDE 6 (first program): the app suggests "Night shift reset" to drivers who work nights, "Sleep first" when the sleep light is red, and "Kickstart" to everyone else. The driver can pick any program. Should waist or blood pressure steer the first program too?',
    'DECIDE 7 (tired right now): the "Tired right now?" help repeats what the tips already say: stop and rest, a 15 to 20 minute nap, walk around before driving again, and the snore check if it happens a lot. It says nothing about caffeine. Is anything missing or wrong?',
    'DECIDE 8 (the headline): the welcome screen says "Sleep better. Feel better. Stay on the road." and "Helps you sleep better and look after your waist, blood pressure and diabetes risk." Are those fair for an app that gives general wellbeing information only? (The headline is in app.settings.ts.)',
    'The "Sleep first" program is a new placeholder, like the other programs. It uses tasks and routines that were already in the app.',
  ].join('\n'),
  sources: [
    S.guest2022,
    S.healthdirectWaist,
    S.healthdirectSleep,
    S.sleepHealthHowMuch,
    S.sleepHealthShiftWork,
    S.sleepHealthShiftPractices,
    S.sleepHealthDrowsyDriving,
    S.healthdirectSleepApnoea,
    S.sleepHealthApnoea,
    S.placeholder,
  ],
}

export const frontDoor = {
  meta,
  /**
   * The two goals. Each one is a light on Today and a group on Body check.
   *   members:  the numbers and checks in the group
   *   optional: members that do not count as "not checked yet" when they are missing
   *   programs: the programs that suit this goal, best fit first
   */
  goals: [
    {
      id: 'sleep',
      name: 'Sleep',
      members: ['sleep', 'snore'],
      optional: [],
      programs: ['sleep-first', 'night-shift-reset'],
    },
    {
      id: 'heart',
      name: 'Waist and heart',
      members: ['waist', 'bp', 'weight', 'diabetes'],
      optional: ['weight'],
      programs: ['eat-well-on-the-road', 'move-more'],
    },
  ],
  /** The five starting checks. The Today screen offers them one at a time, in this order. "title" is the small line on the card. */
  starting: {
    title: 'Your next check',
    order: ['sleep', 'snore', 'diabetes', 'waist', 'bp'],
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
    heartLead: 'Three more checks show where you stand here. The app will offer them one at a time.',
    saveNote: 'Nothing from this check is saved until you tap Save.',
  },
  /**
   * The first program the app suggests. Rules are checked top to bottom and the first one that
   * fits is used:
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
