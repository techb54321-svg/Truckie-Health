/**
 * Habits a driver can tick off each day.
 *
 * With the three lights switched on (threeRisks in app.settings.ts) a driver has ONE habit at
 * a time, called "your one change this week". Which habits are offered for which light, and
 * the one line that says why, are in one-change.ts. With the three lights switched off a
 * driver can pick up to 5 habits at a time from this whole list.
 *
 * The "key" is used behind the scenes and must not change once drivers are using it.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'habits',
  title: 'Habits',
  usedFor: 'The list of daily habits a driver can choose from. With the three lights switched on, the driver has one at a time ("your one change this week"), ticked with one tap on the Today screen.',
  review: 'needs-clinical-review',
  reviewNote: [
    'Placeholder list in our own words. Check each habit is sensible and safe for drivers.',
    'Two numbers are our own choice: "screens off 30 minutes before sleep" is not from a source, and "no caffeine 6 hours before sleep" is one number picked from the 3 to 7 hours the sources give.',
    'ADDED with the three lights: "No salt added to my food today" and "No alcohol today". Both are there for the blood pressure light. The Heart Foundation and healthdirect both say too much salt can raise blood pressure and both suggest not adding salt at the table. The Heart Foundation says drinking alcohol can raise blood pressure. The questions about them are in the "one change" section.',
  ].join('\n'),
  sources: [S.placeholder, S.healthdirectSleep, S.sleepHealthCaffeine, S.hfDrinks, S.healthdirectBalancedDiet, S.healthdirectGettingActive, S.hfSalt, S.healthdirectSalt, S.hfBloodPressure, S.hfAlcohol, S.healthdirectAlcohol],
}

export const habits = {
  meta,
  maxActive: 5,
  items: [
    { key: 'water-bottle', area: 'eat', name: 'Water bottle filled before I roll' },
    { key: 'fruit-or-veg', area: 'eat', name: 'Fruit or veg with a meal' },
    { key: 'no-sugary-drink', area: 'eat', name: 'No sugary drinks today' },
    { key: 'no-added-salt', area: 'eat', name: 'No salt added to my food today' },
    { key: 'alcohol-free-day', area: 'eat', name: 'No alcohol today' },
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
