/**
 * Weight: which light to show.
 * The light uses body mass index (BMI = weight in kg divided by height in metres, squared).
 * BMI is rounded to one decimal place before a light is picked.
 * If the driver has not entered a height, weight is shown as a trend with no light.
 * Reminder: rewards never depend on weight. Only on taking part.
 */
import type { ContentMeta, ValueBand } from '../schema.ts'
import { S } from '../sources.ts'

const meta: ContentMeta = {
  id: 'weight',
  title: 'Weight lights (BMI)',
  usedFor: 'The light and message shown for weight on the Body check dashboard, when the driver has entered a height.',
  review: 'needs-clinical-review',
  reviewNote: [
    'The bands follow healthdirect: under 18.5, 18.5 to 24.9, 25.0 to 29.9, and 30.0 or above.',
    'DECIDE 1: is a red light on weight the right message for drivers? healthdirect\'s own advice is to focus on behaviour change and better health, not weight-loss goals.',
    'DECIDE 2: healthdirect says BMI is less accurate for very muscular people, pregnant women, people under 18, people with a physical disability, and Aboriginal and Torres Strait Islander, Pacific Islander, Maori, South Asian, Chinese and Japanese people. The app shows a general note only.',
    'Two lines are our own wording, not from a source: "worth a mention at your next GP visit" on the amber band, and "if you have lost weight without trying, see your GP" on the lowest band.',
  ].join('\n'),
  sources: [S.healthdirectWaist],
}

const bmiBands: ValueBand[] = [
  { id: 'bmi-obese', light: 'red', title: 'Well above the healthy range', advice: 'Your BMI is well above the healthy range. BMI is only a rough guide, so have a chat with your GP about what it means for you. Even small changes to food and movement are good for your health.', action: 'gp', range: { from: 30 } },
  { id: 'bmi-over', light: 'amber', title: 'Above the healthy range', advice: 'Your BMI is a little above the healthy range. BMI is only a rough guide. Small steady changes to food and movement add up. Worth a mention at your next GP visit.', action: 'mention', range: { from: 25 } },
  { id: 'bmi-healthy', light: 'green', title: 'In the healthy range', advice: 'In the healthy range. Keep doing what you are doing.', action: 'none', range: { from: 18.5 } },
  { id: 'bmi-under', light: 'amber', title: 'Below the healthy range', advice: 'Below the healthy range. If you have lost weight without trying, see your GP.', action: 'mention', range: { below: 18.5 } },
]

export const weight = {
  meta,
  unit: 'kg',
  input: { min: 30, max: 350, start: 95 },
  heightInput: { min: 100, max: 250, start: 175 },
  bmiBands,
  note: 'BMI is a rough guide. It does not tell muscle from fat, and it is less accurate for some people, including very muscular people, pregnant women and people from some backgrounds.',
} as const
