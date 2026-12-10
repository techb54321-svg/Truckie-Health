/**
 * Built for the long haul: the small things that keep the app useful after the first few weeks.
 *
 * Why it is here: health programs for truck drivers tend to work for a few months and then
 * fade, and drivers who take part early do best. So the app has:
 *   firstWeek     a small goal for the first seven days
 *   welcomeBack   a no-guilt message after a few days away
 *   service       a regular "service" for the body check numbers
 *   yearly        a nudge to do the snore check and the diabetes risk check once a year
 * Only ONE of these shows on the Today screen at a time, and a GP reminder always comes first.
 *
 * Every number here is our own choice. None of it looks at a health result.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'long-haul',
  title: 'Long haul: first week, welcome back and regular checks',
  usedFor: 'The one "next up" card near the top of the Today screen, and the "due" notes on the Body check screen.',
  review: 'needs-clinical-review',
  reviewNote: [
    'These are design choices to help drivers keep going. They are not health advice, apart from how often to log numbers.',
    'Why they are here: in the United Kingdom trial the extra steps had gone by 16 to 18 months, and in the United States trial drivers who took part a lot early on did better. The first-week goal, the welcome-back message and the monthly reminder are our own ideas. Neither trial tested anything like them on its own, so they are not proven.',
    'DECIDE 1 (first week): the goal is to show up on 5 of the first 7 days. Any one thing counts (a check-in, a task, a routine). Is 5 of 7 the right goal?',
    'DECIDE 2 (welcome back): shown after 3 days away. It never mentions what was missed. Is the wording right?',
    'DECIDE 3 (monthly service): the app suggests logging blood pressure, waist and weight every 28 days. Is that the right gap for each? Sleep is left out because it is logged day by day.',
    'DECIDE 4 (no machine): the note for drivers with no blood pressure machine says some pharmacies can check it. Is that right to say, and is there a better pointer?',
    'DECIDE 5 (order): the card order is GP reminder, welcome back, snore check, first-week goal, diabetes risk check, monthly service. The snore check comes early on purpose.',
    'DECIDE 6 (reminders): there are no phone notifications. Drivers in one study wanted more frequent contact. Should the app offer one opt-in reminder a day, sent only at a time the driver picks?',
    '"Not now" hides a card for 14 days. The welcome back and first-week cards go away by themselves.',
  ].join('\n'),
  sources: [S.clemes2022, S.olson2025, S.guest2022, S.healthdirectBpHome, S.placeholder],
}

export const longHaul = {
  meta,
  firstWeek: {
    days: 7,
    goalDays: 5,
    title: 'Your first week',
    text: 'Show up on most days this week. One tap on the check-in counts.',
    reached: 'First-week goal reached. Keep it rolling.',
  },
  welcomeBack: {
    afterDaysAway: 3,
    title: 'Good to see you back',
    text: 'No catching up needed. One small thing today is a good day.',
  },
  service: {
    everyDays: 28,
    measures: ['bp', 'waist', 'weight'],
    title: 'Monthly service',
    text: 'Time to log your numbers. Once a month is plenty.',
    noGear: 'No blood pressure machine? Some pharmacies can check it for you. Skip it if you cannot get to one.',
    dueNote: 'Due for a check',
  },
  yearly: {
    snoreCheck: { title: 'Do the snore check', text: 'Five quick questions about snoring and tiredness. It takes about a minute.' },
    diabetesCheck: { title: 'Do the diabetes risk check', text: 'A few questions about you. It takes about 3 minutes.' },
  },
  /** "Not now" hides a card for this many days. */
  notNowDays: 14,
} as const
