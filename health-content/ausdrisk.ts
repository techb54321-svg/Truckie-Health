/**
 * AUSDRISK: the Australian Type 2 Diabetes Risk Assessment Tool.
 *
 * READ THIS FIRST
 *  - Copyright. The tool belongs to the Australian Government (Commonwealth copyright). The
 *    department is reported to prefer that people link to its website, and to ask anyone who
 *    wants to reproduce the tool to contact it first. Written permission is needed before the
 *    in-app questions are shown to anyone. See LAUNCH-CHECKLIST.md.
 *  - Off switch. The in-app questions can be turned off in app.settings.ts (ausdriskInApp: false).
 *    The app then links to the official tool and the driver types in their score.
 *  - Which version. This file follows the PUBLIC QUESTIONNAIRE: two background questions
 *    (descent, and where you were born), parents OR brothers and sisters, and a fruit and
 *    vegetable question. Top score 38. The research paper behind the tool is a little
 *    different (one background question, parents only, no fruit and vegetable question, top score 35).
 *  - What was checked. The POINTS for every answer were checked against the research paper
 *    (opened and read). The exact WORDING of the questions, the three result bands and the
 *    waist wording come from memory and search summaries only, because the department's
 *    website could not be opened. Check every line against the official form before launch.
 *  - Waist boundaries. The official form is reported to say "90-100 cm" then "More than 100 cm".
 *    The research paper puts exactly 100 cm in the TOP band. This file follows the form: exactly
 *    100 cm scores 4 and anything over 100 cm scores 7 (same for 90, 110 and 100 cm in the other lists).
 *  - The score is a risk estimate, not a diagnosis. Most people with a high score do not get
 *    diabetes in the next 5 years, and a low score is not an all-clear.
 *
 * Each option carries the points it adds. The app adds them up.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'ausdrisk',
  title: 'AUSDRISK diabetes risk questions and scoring',
  usedFor: 'The diabetes risk check on the Body check screen: the questions, the points for each answer, and the low / medium / high result.',
  review: 'needs-clinical-review',
  reviewNote: [
    'PERMISSION: do not show these questions to anyone until the department has agreed in writing (or switch them off in app.settings.ts).',
    'CHECK WORD FOR WORD: the points match the research paper, but the question wording, the result bands (5 or less, 6 to 11, 12 or more) and the waist wording could not be read on the department\'s site. healthdirect confirms that 12 or more is high.',
    'DECIDE 1 (waist boundary): the form is reported to put exactly 100 cm (or 90, 110, 100 in the other lists) in the middle band; the paper puts it in the top band. That is a 3-point difference at four exact waist sizes. The app follows the form.',
    'DECIDE 2 (which waist list): the form gives lower waist ranges for people of Asian, Aboriginal or Torres Strait Islander descent. The app asks this directly, as a separate question that adds no points. If that question is not answered, it falls back to the descent and birthplace answers, which is only a rough match.',
    'DECIDE 3 (age): the paper says the tool probably overstates risk for people under 25. The app shows a note. Should under-25s be offered the check at all?',
    'DECIDE 4 (wording of results): a low score must not read as an all-clear, and a high score is not a diagnosis (in the paper, about 1 in 8 people who scored 12 or more developed diabetes within 5 years). Are the three messages right?',
    'The "check again in 12 months" reminder is our own choice. healthdirect says a GP should check diabetes risk every 3 years from age 40, and every year for Aboriginal and Torres Strait Islander adults.',
  ].join('\n'),
  sources: [S.ausdrisk, S.ausdriskPdf, S.ausdriskPaper, S.healthdirectDiabetesScreening, S.healthdirectPreDiabetes],
}

export const ausdrisk = {
  meta,
  /** Change this whenever a question, option or point value changes. It is saved with each result. */
  version: '2026-12-draft-2',
  intro: '11 quick questions. About 3 minutes. You will need a tape measure for your waist. It looks at your chance of getting type 2 diabetes in the next 5 years.',
  /** Short notes shown before the questions. */
  notes: [
    'This is a risk score, not a test. It cannot tell you whether you have diabetes.',
    'It was not designed for people under 25, and probably overstates their risk.',
    'A low score is not an all-clear. If you are worried, talk to your GP.',
  ],
  questions: [
    {
      id: 'age',
      text: 'Your age group',
      options: [
        { id: 'under35', label: 'Under 35 years', points: 0 },
        { id: '35to44', label: '35 to 44 years', points: 2 },
        { id: '45to54', label: '45 to 54 years', points: 4 },
        { id: '55to64', label: '55 to 64 years', points: 6 },
        { id: '65plus', label: '65 years or over', points: 8 },
      ],
    },
    {
      id: 'sex',
      text: 'Your gender',
      options: [
        { id: 'female', label: 'Female', points: 0 },
        { id: 'male', label: 'Male', points: 3 },
      ],
    },
    {
      id: 'descent',
      text: 'Are you of Aboriginal, Torres Strait Islander, Pacific Islander or Maori descent?',
      options: [
        { id: 'no', label: 'No', points: 0 },
        { id: 'yes', label: 'Yes', points: 2 },
      ],
    },
    {
      id: 'birthplace',
      text: 'Where were you born?',
      options: [
        { id: 'australia', label: 'Australia', points: 0 },
        { id: 'asia', label: 'Asia (including the Indian sub-continent), Middle East, North Africa or Southern Europe', points: 2 },
        { id: 'other', label: 'Somewhere else', points: 0 },
      ],
    },
    {
      id: 'family',
      text: 'Have either of your parents, or any of your brothers or sisters, been diagnosed with diabetes (type 1 or type 2)?',
      options: [
        { id: 'no', label: 'No', points: 0 },
        { id: 'yes', label: 'Yes', points: 3 },
      ],
    },
    {
      id: 'glucose',
      text: 'Have you ever been found to have high blood glucose (sugar)? For example in a health check, during an illness, or during pregnancy.',
      options: [
        { id: 'no', label: 'No', points: 0 },
        { id: 'yes', label: 'Yes', points: 6 },
      ],
    },
    {
      id: 'bpmeds',
      text: 'Are you currently taking medication for high blood pressure?',
      options: [
        { id: 'no', label: 'No', points: 0 },
        { id: 'yes', label: 'Yes', points: 2 },
      ],
    },
    {
      id: 'smoking',
      text: 'Do you currently smoke cigarettes or any other tobacco products on a daily basis?',
      options: [
        { id: 'no', label: 'No', points: 0 },
        { id: 'yes', label: 'Yes', points: 2 },
      ],
    },
    {
      id: 'fruitveg',
      text: 'How often do you eat vegetables or fruit?',
      options: [
        { id: 'everyday', label: 'Every day', points: 0 },
        { id: 'noteveryday', label: 'Not every day', points: 1 },
      ],
    },
    {
      id: 'activity',
      text: 'On average, would you say you do at least 2.5 hours of physical activity per week (for example, 30 minutes a day on 5 or more days a week)?',
      options: [
        { id: 'yes', label: 'Yes', points: 0 },
        { id: 'no', label: 'No', points: 2 },
      ],
    },
  ],
  /**
   * The waist question.
   *
   * The official form has two lists of waist ranges: lower ranges ("group A") for people of
   * Asian, Aboriginal or Torres Strait Islander descent, and higher ranges ("group B") for
   * everyone else. "groupQuestion" asks the driver which list fits. It adds no points.
   *
   * If the group question has not been answered, "groupAWhen" is used instead as a rough
   * stand-in: group A when the driver answered yes to the descent question or was born in the
   * Asia / Middle East / North Africa / Southern Europe group. That is NOT the same as the
   * form (see the review note), so screens should always ask the group question.
   *
   * Ranges: "from" is included, "below" is not. { from: 90, below: 100.1 } means 90 up to and
   * including 100.0, which is how the form's "90-100 cm" then "More than 100 cm" is read.
   */
  waist: {
    id: 'waist',
    text: 'Your waist measurement, taken below the ribs (usually at the level of the navel, and while standing).',
    groupQuestion: {
      id: 'waistgroup',
      text: 'Are you of Asian, Aboriginal or Torres Strait Islander descent?',
      help: 'This only picks which waist ranges to use. It adds no points.',
      options: [
        { id: 'yes', label: 'Yes', group: 'groupA' },
        { id: 'no', label: 'No', group: 'groupB' },
      ],
    },
    groupAWhen: [
      { question: 'descent', option: 'yes' },
      { question: 'birthplace', option: 'asia' },
    ],
    ranges: {
      groupA: {
        male: [
          { id: 'a-m-1', label: 'Less than 90 cm', range: { below: 90 }, points: 0 },
          { id: 'a-m-2', label: '90 to 100 cm', range: { from: 90, below: 100.1 }, points: 4 },
          { id: 'a-m-3', label: 'More than 100 cm', range: { from: 100.1 }, points: 7 },
        ],
        female: [
          { id: 'a-f-1', label: 'Less than 80 cm', range: { below: 80 }, points: 0 },
          { id: 'a-f-2', label: '80 to 90 cm', range: { from: 80, below: 90.1 }, points: 4 },
          { id: 'a-f-3', label: 'More than 90 cm', range: { from: 90.1 }, points: 7 },
        ],
      },
      groupB: {
        male: [
          { id: 'b-m-1', label: 'Less than 102 cm', range: { below: 102 }, points: 0 },
          { id: 'b-m-2', label: '102 to 110 cm', range: { from: 102, below: 110.1 }, points: 4 },
          { id: 'b-m-3', label: 'More than 110 cm', range: { from: 110.1 }, points: 7 },
        ],
        female: [
          { id: 'b-f-1', label: 'Less than 88 cm', range: { below: 88 }, points: 0 },
          { id: 'b-f-2', label: '88 to 100 cm', range: { from: 88, below: 100.1 }, points: 4 },
          { id: 'b-f-3', label: 'More than 100 cm', range: { from: 100.1 }, points: 7 },
        ],
      },
    },
  },
  /** Checked from the top down. */
  bands: [
    {
      id: 'high',
      light: 'red',
      range: { from: 12 },
      title: 'High risk',
      advice: 'Your score is in the high range. This is a risk score, not a diagnosis, but it is worth getting checked. See your GP and take your score with you.',
      action: 'gp',
    },
    {
      id: 'intermediate',
      light: 'amber',
      range: { from: 6 },
      title: 'Medium risk',
      advice: 'Your score is in the middle range. Talk to your GP about it at your next visit. Healthy eating and moving more can lower your risk.',
      action: 'mention',
    },
    {
      id: 'low',
      light: 'green',
      range: { below: 6 },
      title: 'Low risk',
      advice: 'Your score is in the low range. That is not an all-clear, so keep up the healthy habits and still have your regular check-ups.',
      action: 'none',
    },
  ],
  /** Used when the in-app questions are turned off and the driver types in a score from the official tool. */
  scoreInput: { min: 0, max: 40 },
  repeatAfterMonths: 12,
} as const
