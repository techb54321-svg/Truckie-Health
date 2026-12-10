/**
 * Tips that change with the driver's shift: when to eat, and how to protect sleep.
 * The Today screen shows the meal plan and one tip for today's shift.
 *
 * Each line of a meal plan says which part of the shift it is for: start, break or end.
 * The finish screen after a stretch uses that to show the one line that fits where the driver is at.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'shift-tips',
  title: 'Shift tips: meal timing and sleep',
  usedFor: "The meal timing guide and the sleep tips shown for the driver's shift (day, night, long-haul or day off).",
  review: 'needs-clinical-review',
  reviewNote: [
    'Tips in our own words. The sleep, nap, caffeine and night-shift eating tips follow pages that were opened (Sleep Health Foundation and healthdirect).',
    'The meal plans are our own: the only Australian source found on eating around night shifts says to eat less overnight, choose smaller, lighter meals, and not go to bed hungry. It gives no clock times, so none are shown.',
    'DECIDE 1 (naps): sources differ on nap length (15 minutes; 15 to 20 minutes; up to 20 minutes). The app says 15 to 20 minutes and to walk around before driving, because grogginess after waking can last 15 to 30 minutes or longer.',
    'DECIDE 2 (main sleep on night shift): both sources say to sleep just before work if you can, rather than straight after the shift. Is that realistic advice for drivers?',
    'DECIDE 3 (caffeine): healthdirect says caffeine can raise blood pressure in people who have high blood pressure. The caffeine tips in the app are about timing only (for example coffee early in the shift, and none in the 6 hours before sleep), with no amounts. Should they carry a line for drivers with high blood pressure?',
    'Heavy vehicle work and rest hours are set by law and are not covered here.',
    'ADDED after the evidence review (night-shift eating): four reports from small Australian sleep laboratory studies found that a large meal in the middle of a night shift made simulated driving and sleepiness worse, and a snack did not. The people studied were healthy young adults, not shift workers and not truck drivers. This backs "keep it light overnight", which the app already said. It does not back any clock times, so none are shown.',
    'DECIDE 4 (snoring tip): added after the evidence review. Each work shift now has one tip that says loud snoring and constant tiredness can be signs of sleep apnoea, and to ask a GP. It follows the healthdirect and Sleep Health Foundation pages. Is the wording right for a tip that every driver sees?',
  ].join('\n'),
  sources: [
    S.placeholder,
    S.sleepHealthShiftWork,
    S.sleepHealthShiftPractices,
    S.sleepHealthDrowsyDriving,
    S.sleepHealthCaffeine,
    S.healthdirectSleep,
    S.healthdirectWater,
    S.dietaryGuidelines,
    S.healthdirectSleepApnoea,
    S.sleepHealthApnoea,
    S.gupta2017,
    S.gupta2019Performance,
    S.gupta2019Hunger,
    S.gupta2021,
  ],
}

export const shiftTips = {
  meta,
  shifts: [
    {
      shift: 'day',
      name: 'Day shift',
      mealPlan: [
        { moment: 'start', when: 'Before you start', what: 'Breakfast. Eggs, oats or grainy toast.' },
        { moment: 'break', when: 'Middle of the day', what: 'Main meal. Something grilled with veg or salad.' },
        { moment: 'end', when: 'After your shift', what: 'Lighter dinner, not right on bedtime.' },
      ],
      tips: [
        { id: 'day-1', area: 'sleep', text: 'Aim for the same bedtime each night. 7 to 9 hours is the goal.' },
        { id: 'day-2', area: 'sleep', text: 'Caffeine can hang around for hours. Make your last coffee an early-afternoon one.' },
        { id: 'day-3', area: 'eat', text: 'Keep water in reach. Sip through the day.' },
        { id: 'day-4', area: 'move', text: 'Every stop is a chance to move. Two minutes counts.' },
        { id: 'day-5', area: 'sleep', text: 'Loud snoring and tired all the time? They can be signs of sleep apnoea, which can be treated. Ask your GP.' },
      ],
    },
    {
      shift: 'night',
      name: 'Night shift',
      mealPlan: [
        { moment: 'start', when: 'Before you start', what: 'Main meal. Protein, veg and grains to last the night.' },
        { moment: 'break', when: 'Overnight', what: 'Light snacks and water. Fruit, nuts, yoghurt, a sandwich.' },
        { moment: 'end', when: 'After your shift', what: 'Something small and light. Skip the big fry-up.' },
      ],
      tips: [
        { id: 'night-1', area: 'sleep', text: 'If you can, have your main sleep just before work. If you cannot, a nap before your shift may help.' },
        { id: 'night-2', area: 'sleep', text: 'Coffee early in the shift, not in the last few hours.' },
        { id: 'night-3', area: 'sleep', text: 'A 15 to 20 minute nap can sharpen you up. Walk around for a few minutes after, so you are fully awake before you drive.' },
        { id: 'night-4', area: 'eat', text: 'Big meals in the middle of the night sit heavy. Keep it light.' },
        { id: 'night-5', area: 'mind', text: 'Tell family your sleep hours so they can help protect them.' },
        { id: 'night-6', area: 'sleep', text: 'Keep where you sleep cool, dark and quiet. Earplugs or a fan can help with noise.' },
        { id: 'night-7', area: 'sleep', text: 'Loud snoring and tired all the time? They can be signs of sleep apnoea, which can be treated. Ask your GP.' },
      ],
    },
    {
      shift: 'longhaul',
      name: 'Long-haul',
      mealPlan: [
        { moment: 'start', when: 'Before you leave', what: 'A proper meal. Pack water and snacks for the trip.' },
        { moment: 'break', when: 'On the road', what: 'One sit-down meal away from the wheel. Pick grilled over fried.' },
        { moment: 'end', when: 'Before your main sleep', what: 'Light meal. Do not go to bed hungry, and do not go to bed stuffed.' },
      ],
      tips: [
        { id: 'long-1', area: 'sleep', text: 'Protect your main sleep block. Plan where you will stop before you leave.' },
        { id: 'long-2', area: 'sleep', text: 'Sleepy? Pull over somewhere safe. A 15 to 20 minute nap helps. Walk around for 5 to 10 minutes before you drive again.' },
        { id: 'long-3', area: 'move', text: 'Walk a few laps of the truck at every stop.' },
        { id: 'long-4', area: 'eat', text: 'A small esky with fruit, wraps and yoghurt beats the bain-marie.' },
        { id: 'long-5', area: 'mind', text: 'Line up a call with someone at your next stop.' },
        { id: 'long-6', area: 'sleep', text: 'Loud music and an open window do not fix tired. Only sleep does.' },
        { id: 'long-7', area: 'sleep', text: 'Loud snoring and tired all the time? They can be signs of sleep apnoea, which can be treated. Ask your GP.' },
      ],
    },
    {
      shift: 'off',
      name: 'Day off',
      mealPlan: [
        { moment: 'start', when: 'Morning', what: 'Breakfast at home. Take your time.' },
        { moment: 'break', when: 'Middle of the day', what: 'Fresh food you do not get on the road. Veg, salad, fruit.' },
        { moment: 'end', when: 'Evening', what: 'Cook once, pack twice: make extra for the road.' },
      ],
      tips: [
        { id: 'off-1', area: 'sleep', text: 'Catch up on sleep, but stay close to your usual sleep times if you can.' },
        { id: 'off-2', area: 'move', text: 'Get outside for a walk in the daylight.' },
        { id: 'off-3', area: 'mind', text: 'Do one thing that is just for you.' },
        { id: 'off-4', area: 'checkups', text: 'Good day to book that check-up or log your numbers.' },
      ],
    },
  ],
} as const
