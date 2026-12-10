/**
 * The GP list: what goes on it, what the driver could ask, and how often the app reminds.
 *
 * Why it is here: a red light that says "see your GP" only helps if the driver gets there.
 * So the app keeps one short list of the things it has suggested a GP visit about. The driver
 * can say "booked" and "been", and take their latest numbers along. Nothing on the list is
 * sent to anyone, and nothing on it earns points.
 *
 *   topics:  what can go on the list, in the order shown. "onList: false" switches one off.
 *            A topic goes on when its light asks for a GP visit (the actions "gp", "gp-soon"
 *            and "urgent" in the threshold files), and comes off when the light no longer does.
 *   timing:  how long reminders stay quiet. All of these numbers are our own choices.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'follow-up',
  title: 'GP list: follow-up after a red light',
  usedFor: 'The "My GP list" screen and its reminder on the Today screen: what goes on the list, the questions a driver could ask, and how often the app reminds.',
  review: 'needs-clinical-review',
  reviewNote: [
    'The list adds nothing new about health. It repeats what the lights already said ("see your GP") and helps the driver keep track of it.',
    'DECIDE 1 (the list follows the lights): a topic comes off the list as soon as its newest reading is no longer red. One good blood pressure reading after a high one takes it off. Should it stay on for a while instead?',
    'DECIDE 2 (short sleep): a red sleep light (a week averaging very little sleep) does NOT go on the GP list, because one bad week on the road is common. Switch it on by setting "onList" to true.',
    'DECIDE 3 (timing): every number under "timing" is our own choice. "Not now" hides a "see your GP" reminder for 14 days, or 3 days for "see your GP soon". "See a doctor today" cannot be put off. After "I\'ve booked" the app asks "been yet?" 14 days later.',
    'DECIDE 4 (after a visit): after "I\'ve been", the same thing stays off the list for 90 days even if its light is still red. After "Stop reminding me" it stays off for 180 days. A newer reading that asks for more than a routine visit ("soon" or "today") always gets through. Are these right?',
    'DECIDE 5 (questions to ask): the suggested questions are our own wording. They ask the GP. They do not tell the driver what the answer is.',
    'DECIDE 6 (finding a GP): the notes point drivers to healthdirect to find a clinic and to the nurse helpline. Is there a better service for drivers who are a long way from home?',
    'DECIDE 7 (Heart Health Check): when anything is on the list, the suggested questions now include "Am I due for a Heart Health Check?". The Heart Foundation says the check is covered by Medicare for people aged 45 and over (35 for people living with diabetes, 30 for First Nations peoples) who do not already have heart disease. The app does not say who is eligible. It only suggests asking. Is that right?',
    'ADDED (step by step): when something is on the list, the screen now lays the visit out as four numbered steps: book a visit, take your numbers, questions you could ask, and tell the app when you have been. The step names are our own wording. They add no new advice.',
    'The safety cards still show with every red reading, whatever is on this list or put off.',
  ].join('\n'),
  sources: [S.healthdirectHelpline, S.healthdirectServiceFinder, S.hfHeartHealthCheck, S.placeholder],
}

export const followUp = {
  meta,
  topics: [
    { id: 'bp', onList: true, name: 'Blood pressure', ask: 'Is my blood pressure OK? Should I be checking it at home?' },
    { id: 'snore', onList: true, name: 'Snoring and tiredness', ask: 'Could this be sleep apnoea? Do I need a sleep study?' },
    { id: 'diabetes', onList: true, name: 'Diabetes risk', ask: 'My diabetes risk score was high. Do I need a blood test?' },
    { id: 'waist', onList: true, name: 'Waist size', ask: 'What would help me most with my waist size?' },
    { id: 'weight', onList: true, name: 'Weight', ask: 'What would help me most with my weight?' },
    { id: 'sleep', onList: false, name: 'Short sleep', ask: 'I am not getting much sleep. What could help?' },
  ],
  timing: {
    snoozeDays: { gp: 14, 'gp-soon': 3 },
    askAfterBookedDays: 14,
    quietDaysAfterSeen: 90,
    quietDaysAfterDropped: 180,
  },
  reminder: {
    listLead: 'On your GP list:',
    beenYetTitle: 'Been to the GP yet?',
    beenYetLead: 'You booked a visit about:',
    thanks: 'Good on you for going.',
  },
  screen: {
    intro: 'Things worth raising with your GP, and your latest numbers to take along.',
    empty: 'Nothing on your list right now. Your latest numbers are below if you want to take them to a check-up.',
    booked: 'Visit booked. Take your numbers along.',
    afterSeen: 'Good on you for going. What you and your GP decide is between the two of you.',
    /** The visit laid out as four numbered steps. Step 3 uses "askTitle" below as its name. */
    steps: {
      title: 'Your visit, step by step',
      book: 'Book a visit',
      numbers: 'Take your numbers',
      been: 'Tell the app when you have been',
    },
    askTitle: 'Questions you could ask',
    heartAsk: 'Am I due for a Heart Health Check?',
    alwaysAsk: 'Is there anything else I should get checked?',
    privacy: 'Only you can see this. The app never sends it to a GP, your employer or anyone else. Show this screen at your visit if you want to.',
  },
  findGp: {
    title: 'No regular GP, or a long way from home?',
    points: [
      { id: 'any', text: 'Any GP can help. It does not have to be your usual one.' },
      { id: 'find', text: 'healthdirect can help you find a clinic near where you are parked.' },
      { id: 'nurse', text: 'Not sure if it can wait? Call healthdirect on 1800 022 222 to talk to a nurse, any time.' },
    ],
    callLabel: 'Call healthdirect 1800 022 222',
    tel: '1800022222',
  },
} as const
