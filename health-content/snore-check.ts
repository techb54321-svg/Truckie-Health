/**
 * The snore check: a few yes-or-no questions about snoring and tiredness.
 *
 * Why it is here: studies find sleep apnoea is common in truck drivers and that most drivers
 * who have it have never been told. In one large United States study, drivers who used their
 * treatment had no more serious crashes than other drivers, while drivers who did not had
 * about five times as many. This check is the app's "front door" to a GP visit and a sleep study.
 *
 * What it is NOT: it is not a test and not a validated screening questionnaire. It gives no
 * score. Any "yes" simply suggests raising it with a GP. Only the result is saved
 * (none / signs / drowsy). The answers themselves are never stored.
 *
 *   flag:   what a "yes" to the question means
 *             signs  = a common sign of sleep apnoea
 *             drowsy = sleepiness at the wheel (the strongest warning)
 *   outcomes: checked top to bottom. The first one that fits is shown.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'snore-check',
  title: 'Snore check: signs of sleep apnoea',
  usedFor: 'The snore check in Body check: its questions, the three results, and the "what happens next" notes.',
  review: 'needs-clinical-review',
  reviewNote: [
    'The questions are our own wording of the signs listed on the healthdirect and Sleep Health Foundation pages. They are NOT a validated questionnaire and they give no score.',
    'DECIDE 1 (which questions): should the app use a validated, licensed questionnaire instead (for example STOP-Bang, the Epworth Sleepiness Scale or OSA50)? Those are other people\'s work and need permission. Medicare rules for a GP referral to a sleep study use them.',
    'Medicare (item 12250) lets a GP refer straight to a home sleep study only when an Epworth Sleepiness Scale score is 8 or more AND a STOP-Bang, OSA50 or Berlin score is high. Below that, a specialist visit comes first. In the Australian study only 12% of drivers reported daytime sleepiness, so many drivers may not meet the direct pathway. That last point is our own reading, for you to judge.',
    'DECIDE 2 (how sensitive): any one "yes" puts "snoring and tiredness" on the driver\'s GP list. That is sensitive on purpose, because questions miss most cases in drivers. Should it need two?',
    'DECIDE 3 (everyone): in the Australian study, about 4 in 10 long-distance drivers were likely to have sleep apnoea on a home test, and what drivers said about themselves predicted it poorly. Should every driver be told to ask their GP about a sleep study, whatever they answer?',
    'DECIDE 4 (lights): "signs" shows an amber light with the "See your GP" card. "Sleepy at the wheel" shows a red light with the "See your GP soon" card and the "Sleepy? Stop and rest" card. "No signs" shows no light at all, so it is never read as an all-clear.',
    'CHECK WORD FOR WORD: the two lines about licences under "What happens if I get checked?" against the current Assessing Fitness to Drive standard for commercial drivers, and with a GP who does driver medicals. They follow a Victorian Government page and a New South Wales Government page that were opened. The national standard could not be opened, and no other state was checked. They must be honest: no promise that a driver keeps their licence.',
    'DECIDE 6 (how blunt about licences): the New South Wales page also says a licence may be varied, suspended or cancelled in some cases. The app does not say that. Should it?',
    'DECIDE 5 (CPAP): the notes mention a CPAP machine as the usual treatment. It is a device, not a medicine, but is naming it inside "general wellbeing only"?',
    'The "how common" line uses one Australian study from 2012 of 517 long-distance drivers: 4.4% said they had been diagnosed, and a one-night home recording found a further 41% likely to have sleep apnoea. Only the summary of that paper was read. Say if a newer or better figure should be used.',
    'The lines about the sleep study and the treatment follow healthdirect and the Sleep Health Foundation: a home sleep study is an option for some people, and CPAP is a common treatment.',
    'The check is offered again after 12 months. That number is our own choice.',
  ].join('\n'),
  sources: [
    S.healthdirectSleepApnoea,
    S.sleepHealthApnoea,
    S.sleepHealthDrowsyDriving,
    S.betterHealthSleepApnoea,
    S.nswFitnessToDrive,
    S.aftd,
    S.mbsSleepStudy,
    S.sharwood2012,
    S.howard2004,
    S.burks2016,
    S.placeholder,
  ],
}

export const snoreCheck = {
  meta,
  /** Change this when a question or a result rule changes. It is saved with each result. */
  version: '2026-12-draft-1',
  name: 'Snore check',
  intro: 'Five quick questions about snoring and tiredness. They are common signs of sleep apnoea: pauses in breathing while you sleep. It can be treated.',
  howCommon: 'In one Australian study of long-distance truck drivers, a home sleep test found about 4 in 10 were likely to have sleep apnoea. Fewer than 1 in 20 had been told.',
  notes: ['This is not a test. Only a sleep study can tell if it is sleep apnoea.', 'Answer for a normal week, not your worst night.'],
  questions: [
    { id: 'snore', flag: 'signs', text: 'Do you snore loudly?', help: 'Or has anyone told you that you do?' },
    { id: 'pauses', flag: 'signs', text: 'Has anyone seen you stop breathing, gasp or choke in your sleep?', help: 'A partner, a mate, or another driver.' },
    { id: 'unrefreshed', flag: 'signs', text: 'Do you often wake up tired, even after a full sleep?', help: '' },
    { id: 'daytime', flag: 'signs', text: 'Do you often feel sleepy during the day?', help: 'Sleepy enough to doze off when you sit still.' },
    { id: 'wheel', flag: 'drowsy', text: 'In the last month, have you nodded off or fought to stay awake while driving?', help: 'Even for a moment.' },
  ],
  answers: { yes: 'Yes', no: 'No' },
  outcomes: [
    {
      id: 'drowsy',
      light: 'red',
      action: 'gp-soon',
      title: 'Sleepy at the wheel: get this checked',
      advice: 'Nodding off or fighting sleep while driving is a warning sign. See your GP in the next few days and tell them about it. If you feel sleepy at the wheel, stop and rest.',
      alsoCard: 'sleepy',
    },
    {
      id: 'signs',
      light: 'amber',
      action: 'gp',
      title: 'Worth raising with your GP',
      advice: 'These can be signs of sleep apnoea. It is common in drivers and it can be treated. Ask your GP about a sleep study.',
      alsoCard: null,
    },
    {
      id: 'none',
      light: null,
      action: 'none',
      title: 'No signs that you know of',
      advice: 'Good to hear. But questions like these miss a lot of sleep apnoea, because most people do not know what they do in their sleep. If you are often tired, or someone notices you snoring or gasping, ask your GP.',
      alsoCard: null,
    },
  ],
  notDiagnosis: 'This is not a diagnosis. Only a sleep study can tell if it is sleep apnoea.',
  next: {
    title: 'What happens if I get checked?',
    points: [
      { id: 'gp', text: 'Your GP asks a few questions and may refer you for a sleep study. Some are done at home, in your own bed.' },
      { id: 'treat', text: 'Sleep apnoea can be treated. One common treatment is a small air pump with a mask, worn in bed (CPAP). Your doctor will say what suits you.' },
      { id: 'licence', text: 'Licensing authorities look at each driver case by case and may ask for medical reports. A conditional licence is one option while sleep apnoea is being treated.' },
      { id: 'duty', text: 'A long-term condition that may affect safe driving has to be reported to your state licensing authority. The rules differ by state. Your GP can explain what applies to you.' },
    ],
  },
  /** How long before the app suggests doing the check again. */
  repeatAfterMonths: 12,
} as const

export type SnoreQuestionId = (typeof snoreCheck.questions)[number]['id']
