/**
 * Safety messages and support phone numbers.
 *
 * These are the messages shown for red-flag answers and readings:
 * "see your GP", "call 000", and Lifeline 13 11 14 on anything about mental health.
 * The app never diagnoses and never gives medicine advice.
 *
 * Rules kept in this file:
 *  - Lifeline is always the first support line.
 *  - "Call 000" is always tied to symptoms or danger, never to a number on its own.
 *  - "sms" is the number for text messages, where a service takes them (null if it does not).
 *  - "actionCards" says which card goes with each "action" a threshold band can ask for.
 */
import { appSettings } from '../app.settings.ts'
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'safety',
  title: 'Safety messages and support lines',
  usedFor: 'The "call 000", "see your GP" and Lifeline cards, the support phone list, and the standard disclaimer.',
  review: 'needs-clinical-review',
  reviewNote: [
    'Every phone number and opening time here was read on a healthdirect or Lifeline page on 9 December 2026, except Quitline hours (not checked) and whether calls are free (not stated here on purpose). Check them all again before launch.',
    'DECIDE 1: heart attack wording. The Heart Foundation says call 000 straight away. healthdirect says call if symptoms are severe, getting worse or last longer than 10 minutes. The app says call now.',
    'DECIDE 2: the warning-sign list is our own short wording of healthdirect\'s lists for heart attack, stroke and calling an ambulance. Is anything missing?',
    'NOT USED: the aspirin and other medicine advice on the heart attack page. That is on purpose: the app gives no medicine advice.',
    'TIACS is a counselling service for truckies and other blue-collar workers. It is NOT a crisis line, so it must never be the only number on a mental health screen.',
    'Healthy Heads in Trucks & Sheds is an industry wellbeing program. No phone line could be confirmed, so it is not listed.',
    'Remote areas: with no mobile coverage from any provider, 000 and 112 will not connect. Nothing was checked about satellite messaging on newer phones.',
  ].join('\n'),
  sources: [
    S.healthdirectTripleZero,
    S.healthdirectHeartAttack,
    S.healthdirectChestPain,
    S.hfWarningSigns,
    S.healthdirectStroke,
    S.healthdirectHighBp,
    S.healthdirectLowBp,
    S.lifeline,
    S.lifelineText,
    S.lifelineGetHelp,
    S.healthdirectHelplines,
    S.healthdirectHelpline,
    S.healthdirectDepression,
    S.tiacs,
    S.healthdirectQuitting,
    S.sleepHealthDrowsyDriving,
    S.healthyHeads,
  ],
}

export const safety = {
  meta,
  disclaimer: {
    short: 'General wellbeing only. Not medical advice.',
    // The app's name comes from app.settings.ts, so it is never typed in here.
    long: `${appSettings.name} gives general wellbeing information. It does not diagnose anything and does not give advice about medicines. Always talk to your GP about your own health.`,
  },
  emergency: {
    number: '000',
    tel: '000',
    title: 'Call 000 now',
    text: 'In an emergency, call triple zero (000) and ask for an ambulance.',
    /** Shown as a short list wherever an emergency card appears. */
    warningSigns: [
      'Chest pain, pressure or tightness',
      'Trouble breathing',
      'Face drooping, arm weakness or slurred speech',
      'Sudden severe headache, confusion or loss of vision',
      'Fainting, collapse or a seizure',
      'Bleeding that will not stop',
    ],
    /** Handy to know on the road. */
    tips: [
      'If 000 does not work on your mobile, try 112.',
      'With no mobile coverage from any provider, neither number will connect.',
      'Tell them which way you are heading and the last town or exit you passed.',
    ],
  },
  cards: [
    {
      id: 'call-000',
      tone: 'emergency',
      title: 'Call 000 now',
      text: 'This could be an emergency. Call triple zero (000) and ask for an ambulance. Do not drive yourself.',
      callLabel: 'Call 000',
      tel: '000',
    },
    {
      id: 'urgent-doctor',
      tone: 'emergency',
      title: 'See a doctor today',
      text: 'Get this checked by a doctor today. If you also have chest pain, trouble breathing, a severe headache, vomiting, confusion, a seizure or trouble with your eyesight, call 000 now.',
      callLabel: 'Call 000',
      tel: '000',
    },
    {
      id: 'see-gp-soon',
      tone: 'gp',
      title: 'See your GP soon',
      text: 'Book a visit with your GP in the next few days to get this checked.',
      callLabel: null,
      tel: null,
    },
    {
      id: 'see-gp',
      tone: 'gp',
      title: 'See your GP',
      text: 'Worth a chat with your GP. Take your numbers from this app with you.',
      callLabel: null,
      tel: null,
    },
    {
      id: 'body-not-right',
      tone: 'gp',
      title: 'See your GP',
      text: "If something doesn't feel right, book in with your GP. Not sure? Call healthdirect on 1800 022 222 to talk to a nurse, any time. Chest pain or trouble breathing: call 000.",
      callLabel: 'Call healthdirect 1800 022 222',
      tel: '1800022222',
    },
    {
      id: 'mental-health',
      tone: 'support',
      title: "You don't have to carry it alone",
      text: 'Lifeline is there any time, day or night. Call 13 11 14 or text 0477 13 11 14. If you or someone else is in danger right now, call 000.',
      callLabel: 'Call Lifeline 13 11 14',
      tel: '131114',
    },
    {
      id: 'sleepy',
      tone: 'caution',
      title: 'Sleepy? Stop and rest',
      text: 'If you feel sleepy at the wheel, pull over somewhere safe and rest. Loud music and open windows do not fix it. Only sleep does.',
      callLabel: null,
      tel: null,
    },
  ],
  /**
   * Which card is shown when a reading lands in a band with this "action" (see schema.ts).
   * The actions "mention" and "none" show no card: the band's own message is enough.
   */
  actionCards: { urgent: 'urgent-doctor', 'gp-soon': 'see-gp-soon', gp: 'see-gp' },
  /** Lifeline is always shown first on anything about mental health. */
  supportLines: [
    { id: 'lifeline', name: 'Lifeline', number: '13 11 14', tel: '131114', sms: '0477131114', hours: '24 hours, every day', about: 'Crisis support and suicide prevention. You can also text 0477 13 11 14 or chat online at lifeline.org.au, any time.' },
    { id: 'suicide-call-back', name: 'Suicide Call Back Service', number: '1300 659 467', tel: '1300659467', sms: null, hours: '24 hours, every day', about: 'Support if you or someone you know is feeling suicidal.' },
    { id: 'beyond-blue', name: 'Beyond Blue', number: '1300 22 4636', tel: '1300224636', sms: null, hours: '24 hours, every day', about: 'Support for anxiety and depression.' },
    { id: 'mensline', name: 'MensLine Australia', number: '1300 78 99 78', tel: '1300789978', sms: null, hours: '24 hours, every day', about: 'Phone and online counselling for men.' },
    { id: '13yarn', name: '13YARN', number: '13 92 76', tel: '139276', sms: null, hours: '24 hours, every day', about: 'Crisis support for Aboriginal and Torres Strait Islander people.' },
    { id: 'tiacs', name: 'TIACS', number: '0488 846 988', tel: '0488846988', sms: '0488846988', hours: 'Monday to Friday, 8am to 10pm (AEST)', about: 'Free counselling by call or text for truckies, tradies and other blue-collar workers. Not a crisis line: in a crisis, call Lifeline or 000.' },
    { id: 'healthdirect', name: 'healthdirect helpline', number: '1800 022 222', tel: '1800022222', sms: null, hours: '24 hours, every day', about: 'Talk to a registered nurse about any health worry. In Victoria it is called NURSE-ON-CALL.' },
    { id: 'alcohol-drug', name: 'National Alcohol and Other Drug Hotline', number: '1800 250 015', tel: '1800250015', sms: null, hours: '24 hours, every day', about: 'Puts you through to the alcohol and drug information service in your state.' },
    { id: 'quitline', name: 'Quitline', number: '13 7848', tel: '137848', sms: null, hours: 'Check opening hours', about: 'Help to stop smoking or vaping.' },
  ],
} as const

export type SafetyCardId = (typeof safety.cards)[number]['id']
