/**
 * Habits a driver can pick (up to 5 at a time) and tick off each day.
 * The "key" is used behind the scenes and must not change once drivers are using it.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'habits',
  title: 'Habits',
  usedFor: 'The list of daily habits a driver can choose from.',
  review: 'needs-clinical-review',
  reviewNote: [
    'Placeholder list in our own words. Check each habit is sensible and safe for drivers.',
    'Two numbers are our own choice: "screens off 30 minutes before sleep" is not from a source, and "no caffeine 6 hours before sleep" is one number picked from the 3 to 7 hours the sources give.',
  ].join('\n'),
  sources: [S.placeholder, S.healthdirectSleep, S.sleepHealthCaffeine, S.hfDrinks, S.healthdirectBalancedDiet, S.healthdirectGettingActive],
}

export const habits = {
  meta,
  maxActive: 5,
  items: [
    { key: 'water-bottle', area: 'eat', name: 'Water bottle filled before I roll' },
    { key: 'fruit-or-veg', area: 'eat', name: 'Fruit or veg with a meal' },
    { key: 'no-sugary-drink', area: 'eat', name: 'No sugary drinks today' },
    { key: 'walk-at-stop', area: 'move', name: '10-minute walk at a stop' },
    { key: 'stretch-at-stop', area: 'move', name: 'Stretch at a fuel stop' },
    { key: 'five-min-routine', area: 'move', name: 'One 5-minute routine' },
    { key: 'screens-off', area: 'sleep', name: 'Screens off 30 minutes before sleep' },
    { key: 'dark-cool-bunk', area: 'sleep', name: 'Dark, cool place to sleep' },
    { key: 'caffeine-cutoff', area: 'sleep', name: 'No caffeine 6 hours before sleep' },
    { key: 'call-someone', area: 'mind', name: 'Call or text someone' },
    { key: 'slow-breaths', area: 'mind', name: '5 slow breaths before I start' },
    { key: 'one-good-thing', area: 'mind', name: 'Name one good thing' },
    { key: 'sunscreen', area: 'checkups', name: 'Sunscreen on my window arm' },
    { key: 'seat-set-right', area: 'checkups', name: 'Seat and mirrors set right' },
    { key: 'log-a-number', area: 'checkups', name: 'Log one number in Body check' },
  ],
} as const

export type HabitKey = (typeof habits.items)[number]['key']
