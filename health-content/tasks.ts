/**
 * The small daily tasks. The day's steps ("More for today" on the Today screen) show three of
 * these each day, picked from the driver's program to suit today's shift.
 *
 *   shifts: which shifts the task suits (day, night, longhaul, off)
 *   when:   start = before or at the start of the shift, break = at a stop,
 *           end = after the shift, any = any time
 * Tasks are things to do when PARKED. None of them need reading or typing while driving.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'tasks',
  title: 'Daily tasks',
  usedFor: 'The three small tasks at the end of the day\'s steps, under "More for today" on the Today screen.',
  review: 'needs-clinical-review',
  reviewNote: [
    'Placeholder tasks in our own words. Check each one is safe, sensible and realistic for drivers.',
    'CHANGED (step by step): the three tasks are now the last numbered steps of the day, listed in the order of a shift: start of shift, at a stop, any time, after the shift.',
    'Backed by a source that was opened: water instead of sugary drinks, more veg and fruit, lighter food overnight on night shift, a cool, dark and quiet place to sleep, sunglasses on the way home after night shift, and having the main sleep just before work where possible.',
    'Our own choices, not from a source: "6 hours" for the caffeine cut-off (sources say 3 to 7 hours), "screens off 30 minutes before sleep", "20 minutes to wind down", the main meal before a night shift, and all the stretching and walking amounts.',
    'CHANGED: an earlier draft told night-shift drivers to go to bed straight after the shift. healthdirect and the Sleep Health Foundation both say to sleep just before work if you can, so the task now says that.',
    'DECIDE: the Heart Foundation says a Heart Health Check with a GP is covered by Medicare from age 45 (from 35 for people living with diabetes, and from 30 for First Nations peoples). The GP list now suggests asking a GP about it (see the GP list section). Should a check-ups task or tip point drivers to it as well?',
    'ADDED after the evidence review: two more fruit and veg tasks ("Pack two pieces of fruit for the cab" and "Ask for extra salad or veg with your meal"). In a 2024 review of 19 studies of health programs for truck drivers, drivers ate a little more fruit and vegetables from before a program to after it, so the app leans on it. That change did not show up against comparison groups, and the authors rate the evidence as very uncertain. "Two pieces" is our own choice.',
  ].join('\n'),
  sources: [
    S.placeholder,
    S.healthdirectBalancedDiet,
    S.hfDrinks,
    S.healthdirectWater,
    S.healthdirectGettingActive,
    S.hfGetActive,
    S.hfSitLess,
    S.hfHeartHealthCheck,
    S.healthdirectSleep,
    S.sleepHealthShiftWork,
    S.sleepHealthShiftPractices,
    S.sleepHealthCaffeine,
    S.dietaryGuidelines,
    S.activityGuidelines,
    S.virgara2024,
    S.gilson2017,
  ],
}

const WORK = ['day', 'night', 'longhaul'] as const
const ALL = ['day', 'night', 'longhaul', 'off'] as const

export const tasks = {
  meta,
  items: [
    // Eat
    { id: 'eat-water-bottle', area: 'eat', text: 'Fill your water bottle before you roll.', shifts: WORK, when: 'start' },
    { id: 'eat-veg-one-meal', area: 'eat', text: 'Add veg or salad to one meal today.', shifts: ALL, when: 'any' },
    { id: 'eat-fruit-snack', area: 'eat', text: 'Swap one snack for a piece of fruit.', shifts: ALL, when: 'any' },
    { id: 'eat-grilled', area: 'eat', text: 'Pick grilled over fried at one stop.', shifts: WORK, when: 'break' },
    { id: 'eat-water-swap', area: 'eat', text: 'Swap one soft drink or energy drink for water.', shifts: ALL, when: 'any' },
    { id: 'eat-pack-snack', area: 'eat', text: 'Pack a snack from home: nuts, fruit or yoghurt.', shifts: WORK, when: 'start' },
    { id: 'eat-breakfast', area: 'eat', text: 'Eat breakfast before you start. Eggs, oats or grainy toast.', shifts: ['day', 'longhaul'], when: 'start' },
    { id: 'eat-main-before-shift', area: 'eat', text: 'Have your main meal before your shift starts.', shifts: ['night'], when: 'start' },
    { id: 'eat-light-overnight', area: 'eat', text: 'Keep it light overnight: small snacks, not a big feed.', shifts: ['night'], when: 'break' },
    { id: 'eat-sit-down', area: 'eat', text: 'Eat one meal sitting down, away from the wheel.', shifts: WORK, when: 'break' },
    { id: 'eat-cook-extra', area: 'eat', text: 'Cook an extra serve to take on the road.', shifts: ['off'], when: 'any' },
    { id: 'eat-stock-up', area: 'eat', text: 'Stock up for the week: fruit, nuts, wraps, tinned fish.', shifts: ['off'], when: 'any' },
    { id: 'eat-fruit-pack', area: 'eat', text: 'Pack two pieces of fruit for the cab.', shifts: WORK, when: 'start' },
    { id: 'eat-extra-veg', area: 'eat', text: 'Ask for extra salad or veg with your meal.', shifts: WORK, when: 'break' },
    // Move
    { id: 'move-walk-10', area: 'move', text: 'Walk for 10 minutes at a stop.', shifts: ALL, when: 'break' },
    { id: 'move-laps', area: 'move', text: 'Walk 3 laps around the truck before you climb back in.', shifts: WORK, when: 'break' },
    { id: 'move-stretch-stop', area: 'move', text: 'Stretch for 2 minutes at a fuel stop.', shifts: WORK, when: 'break' },
    { id: 'move-routine', area: 'move', text: 'Do one 5-minute routine from Programs.', shifts: ALL, when: 'any' },
    { id: 'move-calf-raises', area: 'move', text: 'Do 15 calf raises while you wait.', shifts: WORK, when: 'break' },
    { id: 'move-park-far', area: 'move', text: 'Park at the far end and walk in.', shifts: WORK, when: 'break' },
    { id: 'move-shoulder-rolls', area: 'move', text: 'Roll your shoulders 10 times each way when you park.', shifts: WORK, when: 'break' },
    { id: 'move-walk-20', area: 'move', text: 'Get out for a 20-minute walk.', shifts: ['off'], when: 'any' },
    { id: 'move-with-someone', area: 'move', text: 'Walk or kick a ball with family or a mate.', shifts: ['off'], when: 'any' },
    // Sleep
    { id: 'sleep-wind-down', area: 'sleep', text: 'Give yourself 20 minutes to wind down before sleep.', shifts: ALL, when: 'end' },
    { id: 'sleep-screens-off', area: 'sleep', text: 'Screens off 30 minutes before sleep.', shifts: ALL, when: 'end' },
    { id: 'sleep-caffeine-cutoff', area: 'sleep', text: 'No coffee or energy drinks in the 6 hours before sleep.', shifts: ALL, when: 'any' },
    { id: 'sleep-dark-bunk', area: 'sleep', text: 'Make the bunk dark: curtains shut, eye mask on.', shifts: ['night', 'longhaul'], when: 'end' },
    { id: 'sleep-after-shift', area: 'sleep', text: 'If you can, have your main sleep just before your next shift.', shifts: ['night'], when: 'end' },
    { id: 'sleep-sunnies', area: 'sleep', text: 'Wear sunnies on the way home after night shift.', shifts: ['night'], when: 'end' },
    { id: 'sleep-cool-cab', area: 'sleep', text: 'Cool the cab down before you sleep.', shifts: ['night', 'longhaul'], when: 'end' },
    { id: 'sleep-plan-stops', area: 'sleep', text: "Plan today's rest stops before you leave.", shifts: ['longhaul'], when: 'start' },
    { id: 'sleep-usual-time', area: 'sleep', text: 'Go to bed at your usual time tonight.', shifts: ['day', 'off'], when: 'end' },
    { id: 'sleep-earplugs', area: 'sleep', text: 'Pack earplugs for noisy rest areas.', shifts: ['night', 'longhaul'], when: 'start' },
    // Mind
    { id: 'mind-call-someone', area: 'mind', text: 'Call or text someone you like talking to.', shifts: ALL, when: 'break' },
    { id: 'mind-slow-breaths', area: 'mind', text: 'Take 5 slow breaths before you start the engine.', shifts: WORK, when: 'start' },
    { id: 'mind-one-good-thing', area: 'mind', text: 'Name one good thing from today.', shifts: ALL, when: 'end' },
    { id: 'mind-fresh-air', area: 'mind', text: 'Step outside for 5 minutes of fresh air.', shifts: ALL, when: 'break' },
    { id: 'mind-line-up-listen', area: 'mind', text: 'Line up a podcast or music you enjoy before you drive.', shifts: WORK, when: 'start' },
    { id: 'mind-check-mate', area: 'mind', text: "Ask a mate how they're really going.", shifts: ALL, when: 'any' },
    { id: 'mind-look-forward', area: 'mind', text: 'Plan one thing to look forward to on your next day off.', shifts: WORK, when: 'any' },
    { id: 'mind-just-for-you', area: 'mind', text: 'Do one thing today that is just for you.', shifts: ['off'], when: 'any' },
    // Check-ups
    { id: 'check-bp', area: 'checkups', text: 'Check your blood pressure and log it in Body check.', shifts: ALL, when: 'any' },
    { id: 'check-waist', area: 'checkups', text: 'Measure your waist and log it in Body check.', shifts: ALL, when: 'any' },
    { id: 'check-medical-date', area: 'checkups', text: 'Check when your driver medical is due.', shifts: ALL, when: 'any' },
    { id: 'check-book-gp', area: 'checkups', text: 'Not sure when your last check-up was? Book one with your GP.', shifts: ALL, when: 'any' },
    { id: 'check-sunscreen', area: 'checkups', text: 'Put sunscreen on your window arm and face.', shifts: ['day', 'longhaul'], when: 'start' },
    { id: 'check-diabetes-risk', area: 'checkups', text: 'Do the diabetes risk check in Body check.', shifts: ALL, when: 'any' },
    { id: 'check-seat', area: 'checkups', text: 'Set your seat and mirrors so you sit comfortably.', shifts: WORK, when: 'start' },
    { id: 'check-eyes', area: 'checkups', text: 'At each stop, rest your eyes. Look into the distance for a bit.', shifts: WORK, when: 'break' },
    { id: 'check-sleep-log', area: 'checkups', text: "Log last night's sleep in Body check.", shifts: ALL, when: 'any' },
  ],
} as const

export type TaskId = (typeof tasks.items)[number]['id']
