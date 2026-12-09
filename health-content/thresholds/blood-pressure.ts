/**
 * Blood pressure: which light to show for a reading.
 *
 * Bands are checked from the top down. A band applies when EITHER number is in its range,
 * so when the two numbers disagree the higher category wins (this is the rule in the
 * 2016 Australian guideline).
 *
 * The app never says "you have high blood pressure". It says where one reading sits
 * and what to do next. No number on its own tells the driver to call 000: the 000
 * message is always tied to symptoms.
 */
import type { BpBand, ContentMeta } from '../schema.ts'
import { S } from '../sources.ts'

const meta: ContentMeta = {
  id: 'blood-pressure',
  title: 'Blood pressure lights',
  usedFor: 'The green, amber or red light and the message shown for each blood pressure reading on the Body check dashboard.',
  review: 'needs-clinical-review',
  reviewNote: [
    'The category boundaries (130/85, 140/90, 180/110) are from the 2016 Australian guideline table, read in the MJA summary. Low (below 90/60) and healthy (below 130/85) follow healthdirect.',
    'DECIDE 1: home readings. The guideline uses 135/85 or more for readings taken at home; healthdirect uses 140/90. The app shows amber from 130/85 and red ("see your GP") from 140/90. Is that right for self-measured readings?',
    'DECIDE 2: the "very high" band (180 or more, or 110 or more) is the top category in the guideline table. The advice to see a doctor the same day is our own cautious choice. No Australian page that could be opened gives a number for urgent care or for calling 000; healthdirect ties 000 to symptoms. One page seen only in a search summary (HealthyWA) calls 180/110 very high.',
    'DECIDE 3: "low" is shown when EITHER number is low (below 90, or below 60). healthdirect says "below 90/60". Should both numbers need to be low?',
    'DECIDE 4: a reading of exactly 140 over less than 90 is shown as high. The guideline writes "isolated systolic" as more than 140.',
    'CONFLICT: the two public pages use "normal" differently. The Heart Foundation means under 120/80. healthdirect means under 130/85, and the 2016 table calls 120 to 129 over 80 to 84 "normal". The app shows green ("in the healthy range") up to 129/84. Is green right for readings between 120/80 and 129/84?',
    'ABOUT TO CHANGE: the Heart Foundation says a new guideline is coming. A draft is reported to add an "elevated" category from 120/80. Re-check these numbers before launch.',
  ].join('\n'),
  sources: [
    S.mjaHypertension2016,
    S.healthdirectHealthyBp,
    S.healthdirectHighBp,
    S.healthdirectLowBp,
    S.healthdirectBpHome,
    S.hfBloodPressure,
    S.hfHypertension,
    S.healthyWaHighBp,
    S.racgpBpDraft,
  ],
}

const bands: BpBand[] = [
  {
    id: 'bp-very-high',
    light: 'red',
    title: 'Very high',
    advice: 'This reading is very high. Sit quietly for 5 minutes and take it again. If it is still this high, see a doctor today.',
    action: 'urgent',
    systolic: { from: 180 },
    diastolic: { from: 110 },
  },
  {
    id: 'bp-high',
    light: 'red',
    title: 'High',
    advice: 'This reading is in the high range. One reading is not the whole story, but it is worth getting checked. See your GP and take your readings with you.',
    action: 'gp',
    systolic: { from: 140 },
    diastolic: { from: 90 },
  },
  {
    id: 'bp-high-normal',
    light: 'amber',
    title: 'A bit high',
    advice: 'A bit above the healthy range. Keep an eye on it and mention it at your next GP visit.',
    action: 'mention',
    systolic: { from: 130 },
    diastolic: { from: 85 },
  },
  {
    id: 'bp-low',
    light: 'amber',
    title: 'Low',
    advice: 'This reading is on the low side. For plenty of people that is normal. If you also feel dizzy, light-headed, weak or faint, see your GP. If you feel very unwell or collapse, call 000.',
    action: 'mention',
    systolic: { below: 90 },
    diastolic: { below: 60 },
  },
  {
    id: 'bp-normal',
    light: 'green',
    title: 'In the healthy range',
    advice: 'This reading is in the healthy range. Keep checking it now and then.',
    action: 'none',
  },
]

export const bloodPressure = {
  meta,
  unit: 'mmHg',
  /** Limits for the number pickers. Anything outside is treated as a typo. */
  input: {
    systolic: { min: 60, max: 260, start: 120 },
    diastolic: { min: 30, max: 160, start: 80 },
  },
  bands,
  howTo: [
    'Use a monitor with a cuff that fits your upper arm. Wrist and finger monitors are not recommended.',
    'No coffee, energy drinks or smokes for 30 minutes before.',
    'Sit quietly for 5 minutes first. Do not measure when you are stressed or in pain.',
    'Sit with your back supported, feet flat and legs uncrossed. Put the cuff on your bare arm and rest the arm at heart level.',
    'Take two readings, one minute apart. You can log both.',
  ],
  /** A short note for the blood pressure screen. */
  about: 'One reading is only a snapshot. Blood pressure goes up and down through the day. Your GP can tell you what is healthy for you. Adults should have their blood pressure checked by a GP at least every 2 years.',
} as const
