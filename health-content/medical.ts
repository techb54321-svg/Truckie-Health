/**
 * Driver medical reminder: the get-ready checklist and the countdown colours.
 * The driver types in their own due date. The app does not work it out, because
 * how often a medical is needed depends on the state, licence, age and employer.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'medical',
  title: 'Driver medical reminder and checklist',
  usedFor: 'The countdown to the next commercial driver medical and the get-ready checklist.',
  review: 'needs-clinical-review',
  reviewNote: [
    'DECIDE: the national standard could not be opened, so the checklist was written from memory. Is every item right, and is anything missing? Check it against the current Assessing Fitness to Drive book and with a GP who does commercial driver medicals.',
    'The app never says how often a medical is due, because that depends on the state, licence, age and accreditation scheme: the driver types in their own date.',
    'The countdown colours (amber at 60 days, red at 14 days) are our own choice.',
    'Once the countdown is amber, red or overdue it shows as one row on the Today screen, under the day\'s steps, every day until the driver puts in a new date. It cannot be put off, and no other reminder hides it.',
  ].join('\n'),
  sources: [S.aftd, S.nhvasMedicals, S.healthdirectBpHome, S.placeholder],
}

export const medical = {
  meta,
  about:
    'A commercial driver medical checks you are fit to drive under the national standards (Assessing Fitness to Drive). How often you need one depends on your state, licence, age and any accreditation scheme your employer is in. Ask your employer or licensing authority for your due date.',
  /** Countdown colours: days until the due date. */
  countdown: { amberWithinDays: 60, redWithinDays: 14 },
  messages: {
    notSet: 'Add your due date so you are never caught short.',
    green: 'All good. Nothing to do yet.',
    amber: 'Time to book your appointment.',
    red: 'Due soon. Book now if you have not already.',
    overdue: 'Your medical is overdue. Book now and tell your employer.',
  },
  checklist: [
    { id: 'book', text: 'Book with a GP who does driver medicals', detail: 'Ask for a long appointment.' },
    { id: 'forms', text: 'Get the right form', detail: 'From your employer or your state licensing authority.' },
    { id: 'glasses', text: 'Pack your glasses, contacts or hearing aids', detail: 'Bring whatever you use when you drive.' },
    { id: 'medicines', text: 'List your medicines', detail: 'Write down everything you take, or bring the boxes.' },
    { id: 'reports', text: 'Bring recent specialist reports', detail: 'For example heart, diabetes or sleep.' },
    { id: 'cpap', text: 'Use a CPAP machine? Bring your usage report', detail: 'Your sleep clinic or supplier can print it.' },
    { id: 'numbers', text: 'Bring your numbers from this app', detail: 'Blood pressure, waist and sleep from Body check.' },
    { id: 'questions', text: 'Write down any questions or worries', detail: 'It is easy to forget on the day.' },
    { id: 'sleep', text: 'Get a good sleep the night before', detail: 'And skip coffee and smokes for 30 minutes before your blood pressure is taken.' },
    { id: 'id', text: 'Bring your licence and Medicare card', detail: '' },
  ],
} as const
