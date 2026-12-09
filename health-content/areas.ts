/**
 * The five health areas. Change a name here and it changes everywhere in the app.
 * The "id" is used behind the scenes and must not change.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'areas',
  title: 'The five health areas',
  usedFor: 'Names and one-line descriptions of the five areas shown across the driver app.',
  review: 'needs-clinical-review',
  sources: [S.placeholder],
}

export const areas = {
  meta,
  items: [
    { id: 'eat', name: 'Eat', blurb: 'Food and drink that keep you going.' },
    { id: 'move', name: 'Move', blurb: 'Small moves, in or beside the truck.' },
    { id: 'sleep', name: 'Sleep', blurb: 'Better rest, whatever the roster.' },
    { id: 'mind', name: 'Mind', blurb: 'Looking after your head.' },
    { id: 'checkups', name: 'Check-ups', blurb: 'Know your numbers. Stay ahead.' },
  ],
} as const
