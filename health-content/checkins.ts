/**
 * The one-tap daily check-in for each area.
 * Each has one question and three big buttons. 1 = rough, 2 = OK, 3 = good.
 * "showCard" names a safety card (see safety.ts) shown after a rough answer.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'checkins',
  title: 'Daily check-in questions',
  usedFor: 'Step 1 of the day\'s steps ("Check in"), under "More for today" on the Today screen: the five one-tap questions, and what is shown after a "rough" answer.',
  review: 'needs-clinical-review',
  reviewNote: [
    'The questions and answers are our own wording.',
    'Check the follow-up messages, especially for Mind and Check-ups.',
    'A "struggling" answer for Mind always shows the Lifeline card (13 11 14).',
  ].join('\n'),
  sources: [S.placeholder, S.sleepHealthDrowsyDriving, S.lifeline, S.healthdirectHelpline],
}

export const checkins = {
  meta,
  items: [
    {
      area: 'eat',
      question: 'How did you eat today?',
      options: { 1: 'Rough', 2: 'OK', 3: 'Good' },
      afterRough: 'Tough day for food. One better pick tomorrow is a win.',
      showCard: null,
    },
    {
      area: 'move',
      question: 'How much did you move?',
      options: { 1: 'Barely', 2: 'A bit', 3: 'Plenty' },
      afterRough: 'Long sits are hard going. Have a stretch and a short walk at your next stop.',
      showCard: null,
    },
    {
      area: 'sleep',
      question: 'How did you sleep?',
      options: { 1: 'Badly', 2: 'OK', 3: 'Well' },
      afterRough: 'Poor sleep makes driving riskier.',
      showCard: 'sleepy',
    },
    {
      area: 'mind',
      question: "How's your head today?",
      options: { 1: 'Struggling', 2: 'OK', 3: 'Good' },
      afterRough: 'Thanks for being honest. Tough days happen to everyone.',
      showCard: 'mental-health',
    },
    {
      area: 'checkups',
      question: 'How does your body feel?',
      options: { 1: 'Not right', 2: 'OK', 3: 'Good' },
      afterRough: "If something doesn't feel right, don't sit on it.",
      showCard: 'body-not-right',
    },
  ],
} as const
