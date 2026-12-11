/**
 * Built for the long haul: the small things that keep the app useful after the first few weeks.
 *
 * Why it is here: health programs for truck drivers tend to work for a few months and then
 * fade, and drivers who take part early do best. So the app has:
 *   firstWeek     a small goal for the first seven days
 *   welcomeBack   a no-guilt message after a few days away
 *   service       a regular "service" for the body check numbers
 *   yearly        a nudge to do the snore check and the diabetes risk check once a year
 * The Today screen offers these one check at a time. With the three lights switched on, a
 * check that is due again waits as one quiet row until today's change is ticked, and then
 * opens into a card with the main button.
 * With them off it is the "One more thing" card: a GP reminder first, then the next check.
 * The first-week goal shows on the finish screen after a stretch, and the welcome back is one
 * line under the greeting. (The driver medical countdown is not part of this: it is a row of
 * its own on Today. See medical.ts.)
 *
 * Every number here is our own choice. None of it looks at a health result.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'long-haul',
  title: 'Long haul: first week, welcome back and regular checks',
  usedFor: 'The "Due again" card on the Today screen (the yearly checks and the monthly service, one check at a time), the welcome-back line under the greeting, the first-week goal on the finish screen after a stretch, and the "due" notes on the Body check screen.',
  review: 'needs-clinical-review',
  reviewNote: [
    'These are design choices to help drivers keep going. They are not health advice, apart from how often to log numbers.',
    'Why they are here: in the United Kingdom trial the extra steps had gone by 16 to 18 months, and in the United States trial drivers who took part a lot early on did better. The first-week goal, the welcome-back message and the monthly reminder are our own ideas. Neither trial tested anything like them on its own, so they are not proven.',
    'DECIDE 1 (first week): the goal is to show up on 5 of the first 7 days. Any one thing counts (a check-in, a task, a routine). Is 5 of 7 the right goal?',
    'DECIDE 2 (welcome back): shown after 3 days away. It never mentions what was missed. Is the wording right?',
    'DECIDE 3 (monthly service): the app suggests logging blood pressure, waist and weight every 28 days. Is that the right gap for each? Sleep is left out because it is logged day by day.',
    'DECIDE 4 (no machine): the note for drivers with no blood pressure machine says some pharmacies can check it. The Heart Foundation says blood pressure can be measured by a doctor, a nurse, a pharmacist, or at home with a validated monitor. The same note now shows on the first blood pressure check on the Today screen. Is "some pharmacies can check it for you" fair, and is there a better pointer for drivers?',
    'DECIDE 5 (order): with the three lights switched on, the Today screen gives its one main button to the first of these that applies: "See a doctor today" (above everything, and it cannot be put off) or "See your GP soon"; the first checks, one at a time; a routine "See your GP" reminder; the driver\'s one change for the week; then a check that is due again (the yearly snore check, and after the first week the yearly diabetes risk check and the monthly service, one number at a time). A check that is due again waits as one quiet row until today\'s change is ticked, and then opens into a card with the main button. Is that the right order? (Where a "See your GP" reminder sits is asked in the front door section.)',
    'DECIDE 6 (reminders): there are no phone notifications. Drivers in one study wanted more frequent contact. Should the app offer one opt-in reminder a day, sent only at a time the driver picks?',
    '"Not now" puts off one check for 14 days, and the next thing takes its place. The welcome-back line and the first-week goal go away by themselves. The driver medical countdown is not one of these cards: it is a row of its own on Today and cannot be put off.',
  ].join('\n'),
  sources: [S.clemes2022, S.olson2025, S.guest2022, S.healthdirectBpHome, S.hfBloodPressure, S.placeholder],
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
    snoreCheck: { text: 'Five quick questions about snoring and tiredness. It takes about a minute.' },
    diabetesCheck: { text: 'A few questions about you. It takes about 3 minutes.' },
  },
  /** "Not now" hides a card for this many days. */
  notNowDays: 14,
} as const
