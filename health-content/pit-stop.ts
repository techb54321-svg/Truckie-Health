/**
 * The pit stop: a guided five minutes for when the truck is parked.
 *
 * It strings together things the app already has: the daily check-in, one 5-minute routine
 * and today's three tasks. It gives no extra points of its own.
 *
 * This file says which routines are offered at which point of a shift, and when the app
 * holds back on stretches. The routines themselves are in routines.ts.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'pit-stop',
  title: 'Pit stop',
  usedFor: 'Which 5-minute routine the guided pit stop offers at the start of a shift, on a break and after a shift, and when it offers slow breathing in place of stretches.',
  review: 'needs-clinical-review',
  reviewNote: [
    'Our own choices, written for the demo. No source says which routine suits which part of a shift.',
    'DECIDE 1 (body not right): if the driver answered "Not right" to "How does your body feel?" today, the pit stop offers only slow breathing in the seat, shows the "body not right" safety card again, and gives no button for the other routines. Is that the right call?',
    'DECIDE 2 (tough day): if the driver answered "Struggling" to the Mind check-in today, the pit stop offers slow breathing first. The driver can still swap to another routine. Is that the right call?',
    'Every routine named here is a placeholder from the routines file, and needs the same check by a physio or exercise physiologist.',
  ].join('\n'),
  sources: [S.placeholder],
}

export const pitStop = {
  meta,
  /** About how long a pit stop takes, in minutes. Shown before it starts. */
  minutes: 5,
  /** Asked with one tap at the start of a pit stop on a work day. */
  question: 'Where are you at?',
  /**
   * Each answer has its own list of routines. They take turns: a different one is offered
   * first each day, and "A different one" moves on to the next.
   */
  moments: [
    { id: 'start', name: 'Starting my shift', routines: ['wake-up', 'loosen-up', 'seat-reset'] },
    { id: 'break', name: 'On a break', routines: ['loosen-up', 'back-reset', 'strong-legs', 'walk-loop', 'seat-reset'] },
    { id: 'end', name: 'Done for the day', routines: ['wind-down', 'calm-breathing', 'back-reset'] },
  ],
  /** On a day off the question is not asked. These routines take turns the same way. */
  dayOff: { routines: ['walk-loop', 'strong-legs', 'loosen-up'] },
  /**
   * When to go gently. Each rule looks at today's check-in for one area. If the driver gave
   * the lowest answer ("Not right", "Struggling"), the rule's routine is offered first with the
   * words below. Rules are checked in order and only the first match is used.
   *   onlyThis: true  = no other routine is offered in this pit stop
   *   showCard        = a safety card (see safety.ts) shown again under the words
   */
  goGently: [
    {
      area: 'checkups',
      routine: 'calm-breathing',
      onlyThis: true,
      text: 'You said your body does not feel right today. Leave the stretches. A few minutes of slow breathing in the seat is plenty.',
      showCard: 'body-not-right',
    },
    {
      area: 'mind',
      routine: 'calm-breathing',
      onlyThis: false,
      text: 'You said today is a tough one. A few minutes of slow breathing is a good place to start.',
      showCard: null,
    },
  ],
} as const
