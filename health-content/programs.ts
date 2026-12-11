/**
 * Programs. A driver follows one program at a time.
 * Each day the day's steps ("More for today" on the Today screen) show three small tasks from the program.
 *
 *   plan:     which three areas the daily tasks come from. The list repeats.
 *   routines: the 5-minute routines that belong to this program (see routines.ts).
 * All content here is placeholder for the demo.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'programs',
  title: 'Programs',
  usedFor: 'The list of programs a driver can pick, and which areas each program draws its daily tasks from.',
  review: 'needs-clinical-review',
  reviewNote: [
    'Placeholder programs. The names, lengths and plans are made up for the demo.',
    'Replace with real programs designed with coaches.',
    'ADDED after the evidence review: the "Brisk bursts walk" routine joins the Move more program. In the studies, drivers who took part a lot in the first weeks did best, so every program starts small. The first-week goal is in the long haul section.',
    'ADDED with the new front door: a "Sleep first" program, for drivers who are short on sleep on any roster. It is a placeholder like the others, and uses tasks and routines that were already in the app. Which program the app suggests first is in the front door section.',
  ].join('\n'),
  sources: [S.placeholder],
}

export const programs = {
  meta,
  defaultProgramId: 'kickstart',
  items: [
    {
      id: 'kickstart',
      name: 'Kickstart',
      summary: 'A gentle start. One small win in each area.',
      days: 14,
      focus: ['eat', 'move', 'sleep', 'mind', 'checkups'],
      plan: [
        ['eat', 'move', 'sleep'],
        ['mind', 'move', 'checkups'],
        ['eat', 'sleep', 'mind'],
        ['move', 'eat', 'checkups'],
        ['sleep', 'mind', 'move'],
      ],
      routines: ['loosen-up', 'seat-reset', 'calm-breathing'],
    },
    {
      id: 'night-shift-reset',
      name: 'Night shift reset',
      summary: 'Sleep and eat better when you work nights.',
      days: 21,
      focus: ['sleep', 'eat', 'mind'],
      plan: [
        ['sleep', 'eat', 'mind'],
        ['sleep', 'eat', 'move'],
        ['sleep', 'mind', 'eat'],
        ['sleep', 'move', 'checkups'],
      ],
      routines: ['wind-down', 'wake-up', 'calm-breathing'],
    },
    {
      id: 'move-more',
      name: 'Move more',
      summary: 'Undo the long sits with short moves at every stop.',
      days: 28,
      focus: ['move', 'mind'],
      plan: [
        ['move', 'move', 'eat'],
        ['move', 'sleep', 'mind'],
        ['move', 'move', 'checkups'],
        ['move', 'eat', 'mind'],
      ],
      routines: ['loosen-up', 'strong-legs', 'back-reset', 'seat-reset', 'walk-loop', 'brisk-bursts'],
    },
    {
      id: 'eat-well-on-the-road',
      name: 'Eat well on the road',
      summary: 'Better picks at the roadhouse. No calorie counting.',
      days: 21,
      focus: ['eat', 'checkups'],
      plan: [
        ['eat', 'eat', 'move'],
        ['eat', 'sleep', 'mind'],
        ['eat', 'eat', 'checkups'],
        ['eat', 'move', 'mind'],
      ],
      routines: ['walk-loop', 'loosen-up'],
    },
    {
      id: 'know-your-numbers',
      name: 'Know your numbers',
      summary: 'Get ready for your driver medical. No surprises.',
      days: 14,
      focus: ['checkups', 'sleep'],
      plan: [
        ['checkups', 'eat', 'move'],
        ['checkups', 'sleep', 'mind'],
        ['checkups', 'move', 'eat'],
      ],
      routines: ['calm-breathing', 'walk-loop', 'seat-reset'],
    },
    {
      id: 'sleep-first',
      name: 'Sleep first',
      summary: 'Protect your sleep, whatever the roster.',
      days: 21,
      focus: ['sleep', 'mind'],
      plan: [
        ['sleep', 'sleep', 'move'],
        ['sleep', 'eat', 'mind'],
        ['sleep', 'sleep', 'checkups'],
        ['sleep', 'move', 'mind'],
      ],
      routines: ['wind-down', 'calm-breathing', 'wake-up'],
    },
  ],
} as const

export type ProgramId = (typeof programs.items)[number]['id']
