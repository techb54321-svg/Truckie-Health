/**
 * Waist measurement: which light to show.
 * The ranges differ for men and women. If the driver has not said which range to use, no light is shown.
 */
import type { ContentMeta, ValueBand } from '../schema.ts'
import { S } from '../sources.ts'

const meta: ContentMeta = {
  id: 'waist',
  title: 'Waist lights',
  usedFor: 'The light and message shown for each waist measurement on the Body check dashboard.',
  review: 'needs-clinical-review',
  reviewNote: [
    'The numbers follow healthdirect: risk is increased from 80 cm (women) and 94 cm (men), and greatly increased from 88 cm and 102 cm.',
    'CONFLICT: the Heart Foundation says "over" 94 cm and 80 cm, so a waist of exactly 94 or 80 cm is amber here but would not be flagged there.',
    'DECIDE: both sources say these numbers fit some people less well (pregnancy, a swollen abdomen, and Aboriginal and Torres Strait Islander, South Asian, Chinese and Japanese adults). Neither gives other numbers. The app shows a general note. Is that enough for a diverse workforce?',
    'The amber message ends with "worth a mention at your next GP visit". That line is our own wording.',
    'The diabetes risk check uses its own, different waist bands (see ausdrisk.ts). The two sets must not be mixed.',
  ].join('\n'),
  sources: [S.healthdirectWaist, S.hfWaist],
}

const male: ValueBand[] = [
  { id: 'waist-m-high', light: 'red', title: 'Well above the healthy range', advice: 'A waist this size is linked with a much higher risk of heart disease and type 2 diabetes. Worth a chat with your GP.', action: 'gp', range: { from: 102 } },
  { id: 'waist-m-raised', light: 'amber', title: 'Above the healthy range', advice: 'A little above the healthy range. Small steady changes to food and movement help. Worth a mention at your next GP visit.', action: 'mention', range: { from: 94 } },
  { id: 'waist-m-ok', light: 'green', title: 'In the healthy range', advice: 'In the healthy range. Nice work. Check it again in a month or so.', action: 'none', range: { below: 94 } },
]

const female: ValueBand[] = [
  { id: 'waist-f-high', light: 'red', title: 'Well above the healthy range', advice: 'A waist this size is linked with a much higher risk of heart disease and type 2 diabetes. Worth a chat with your GP.', action: 'gp', range: { from: 88 } },
  { id: 'waist-f-raised', light: 'amber', title: 'Above the healthy range', advice: 'A little above the healthy range. Small steady changes to food and movement help. Worth a mention at your next GP visit.', action: 'mention', range: { from: 80 } },
  { id: 'waist-f-ok', light: 'green', title: 'In the healthy range', advice: 'In the healthy range. Nice work. Check it again in a month or so.', action: 'none', range: { below: 80 } },
]

export const waist = {
  meta,
  unit: 'cm',
  input: { min: 40, max: 250, start: 100 },
  bands: { male, female },
  howTo: [
    'Stand up. Measure against your skin, or over one thin layer at most.',
    'Find the top of your hip bone and the bottom of your ribs.',
    'Wrap the tape around your middle, halfway between the two (about level with your belly button).',
    'Breathe out normally, then read the tape. Keep it snug, but do not squeeze.',
  ],
  /** A short note for the waist screen. */
  note: 'These ranges are a rough guide for adults. They fit some people less well, for example during pregnancy and for people from some backgrounds. Your GP can tell you what is right for you.',
} as const
