/**
 * Sleep hours: which light to show.
 * The light uses the average of the sleep the driver logged over the last 7 days.
 */
import type { ContentMeta, ValueBand } from '../schema.ts'
import { S } from '../sources.ts'

const meta: ContentMeta = {
  id: 'sleep',
  title: 'Sleep lights',
  usedFor: 'The light and message shown for sleep hours on the Body check dashboard, and the short-sleep safety note.',
  review: 'needs-clinical-review',
  reviewNote: [
    'Sources agree most adults need about 7 to 9 hours. For shift workers this can be one sleep, or a main sleep plus a shorter one.',
    'DECIDE 1: the cut-offs for the lights are a judgement call, not from a source: amber under 7 hours, red under 6 hours (the Sleep Health Foundation says most crashes happen after less than 6 hours of sleep).',
    'DECIDE 2: the "sleepy? stop and rest" card is shown after any single sleep under 5 hours. That number is our own choice.',
    'No separate figure for people aged 65 and over could be confirmed (a 7 to 8 hour figure was seen in a search summary only).',
  ].join('\n'),
  sources: [S.healthdirectSleep, S.sleepHealthHowMuch, S.sleepHealthShiftPractices, S.sleepHealthDrowsyDriving, S.healthdirectSleepApnoea, S.sleepHealthApnoea],
}

const averageBands: ValueBand[] = [
  { id: 'sleep-very-short', light: 'red', title: 'Well short on sleep', advice: 'You are averaging under 6 hours. Short sleep makes driving riskier. If you feel sleepy at the wheel, stop and rest. If poor sleep keeps up for a few weeks, see your GP.', action: 'gp', range: { below: 6 } },
  { id: 'sleep-short', light: 'amber', title: 'A bit short on sleep', advice: 'You are averaging under 7 hours. Most adults need 7 to 9. Try to protect one longer sleep block.', action: 'none', range: { below: 7 } },
  { id: 'sleep-ok', light: 'green', title: 'Enough sleep', advice: 'You are averaging 7 hours or more. Good going.', action: 'none', range: { from: 7 } },
]

export const sleep = {
  meta,
  unit: 'hours',
  input: { min: 0, max: 16, start: 7, step: 0.5 },
  averageOverDays: 7,
  averageBands,
  recommended: 'Most adults need about 7 to 9 hours of sleep in every 24 hours. On shift work it can be one long sleep, or a main sleep plus a shorter one.',
  /** Shown when a single logged sleep is below this many hours. */
  shortNight: { belowHours: 5, card: 'sleepy' },
  apnoeaSigns: {
    title: 'Could it be sleep apnoea?',
    text: 'Loud snoring, pauses in breathing or gasping in your sleep, and still feeling tired after a full sleep can be signs of sleep apnoea. It raises the risk of crashes. If this sounds like you, see your GP. They can refer you for a sleep study.',
  },
} as const
