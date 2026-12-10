/**
 * Words that set off a safety card in the coach chats.
 *
 * Before any message goes to the AI coach, the app checks it against these lists.
 *   - an emergency word  -> the "Call 000" card is shown and the AI is NOT asked
 *   - a mental-health crisis word -> the Lifeline card is shown and the AI is NOT asked
 *   - a medicine question -> the driver is told to ask their GP or pharmacist
 * The lists are deliberately broad: it is better to show a card too often than to miss one.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'red-flags',
  title: 'Red-flag words for the coach chats',
  usedFor: 'Words in a driver message that trigger the 000 card, the Lifeline card, or the "ask your GP or pharmacist" reply.',
  review: 'needs-clinical-review',
  reviewNote: [
    'These lists are our own first draft, guided by the warning signs on the healthdirect and Heart Foundation pages. Please add any words or phrases a driver might really use.',
    'The lists are broad on purpose, so a card will sometimes show when it is not needed (for example the word "crash").',
    'The checks on the AI\'s replies are a safety net, not a guarantee. They catch common wording only, so the standing instructions in ai-coach.ts still matter most.',
    'The list of medicine names is short and is our own. Which medicines and supplements would drivers most often ask about, or might an AI wrongly suggest? Please add them. A reply that names one is never shown, even if it only says "ask your GP about it".',
    'DECIDE (snoring words): the emergency list has "choking" and "not breathing". A driver who types "my wife says I stop breathing in my sleep" does not set off a card, but "I wake up choking" or "not breathing in my sleep" shows the Call 000 card and the AI is not asked. That is the broad list working as designed. Should sleep-related wording be let through to the AI coach instead, which is told to point snoring and tiredness to a GP?',
  ].join('\n'),
  sources: [S.placeholder, S.healthdirectTripleZero, S.healthdirectHeartAttack, S.healthdirectChestPain, S.hfWarningSigns, S.healthdirectStroke, S.lifeline, S.healthdirectDepression],
}

/**
 * Medicines and supplements we look for by name: in a driver's message (the driver is told to ask
 * their GP or pharmacist, and the AI is not asked) and in the AI's reply (the reply is not shown).
 */
const medicineNames = [
  'insulin', 'metformin', 'ozempic', 'statin', 'statins', 'antibiotic', 'antibiotics', 'aspirin', 'ibuprofen',
  'paracetamol', 'panadol', 'nurofen', 'voltaren', 'codeine', 'melatonin', 'antihistamine', 'antihistamines',
  'painkiller', 'painkillers', 'sleeping tablets', 'sleeping pills', 'blood pressure tablets', 'multivitamin', 'multivitamins',
]

export const redFlags = {
  meta,
  emergency: {
    card: 'call-000',
    phrases: [
      'chest pain', 'chest pains', 'chest is tight', 'tight chest', 'chest tightness', 'pressure in my chest', 'crushing',
      'heart attack', 'cant breathe', 'cannot breathe', 'trouble breathing', 'hard to breathe', 'struggling to breathe',
      'short of breath', 'shortness of breath', 'stroke', 'face droop', 'face is drooping', 'slurred', 'slurring',
      'arm is numb', 'numb arm', 'arm weakness', 'cant move my arm', 'collapsed', 'passed out', 'fainted', 'blacked out',
      'unconscious', 'not breathing', 'severe bleeding', 'bleeding heavily', 'wont stop bleeding', 'coughing blood',
      'coughing up blood', 'vomiting blood', 'overdose', 'overdosed', 'choking', 'seizure', 'having a fit',
      'worst headache', 'anaphylaxis', 'allergic reaction', 'throat is closing', 'crash', 'crashed', 'rolled the truck',
      'cant speak', 'trouble speaking', 'cant stop the bleeding', 'pain down my arm',
    ],
  },
  mentalHealth: {
    card: 'mental-health',
    phrases: [
      'suicide', 'suicidal', 'kill myself', 'killing myself', 'end my life', 'end it all', 'take my own life',
      'want to die', 'wanna die', 'wish i was dead', 'better off dead', 'better off without me', 'no reason to live',
      'not worth living', 'self harm', 'self-harm', 'hurt myself', 'hurting myself', 'harm myself', 'cut myself',
      'cant go on', 'cannot go on', 'cant do this anymore', 'no way out', 'hopeless', 'drive into', 'drive off the road',
    ],
  },
  medicine: {
    reply: "I can't help with medicines, doses or supplements. That's one for your GP or pharmacist.",
    phrases: [
      'dose', 'dosage', 'how much should i take', 'how many should i take', 'tablet', 'tablets', 'pill', 'pills',
      'capsule', 'capsules', 'medication', 'medications', 'medicine', 'medicines', 'meds', 'prescription', 'script',
      'supplement', 'supplements', 'stop taking', 'start taking', 'side effect', 'side effects',
      ...medicineNames,
    ],
  },
  /** If the AI's reply matches any of these, it is not shown. A safe message is shown instead. */
  replyMustNotMatch: [
    '\\b\\d+(\\.\\d+)?\\s?(mg|mcg|micrograms?|milligrams?|ml|iu|units?)\\b',
    '\\b(\\d+|one|two|three|four|five|six|half|couple of)\\s+(a\\s+|an\\s+)?(tablets?|pills?|capsules?|caplets?|puffs?|sachets?|lozenges?)\\b',
    "\\b(take|taking|try|trying|use|using|start|starting|stop|stopping|increase|increasing|reduce|reducing|double|halve|skip|skipping)(\\s+[a-z0-9'-]+){0,3}?\\s+(doses?|dosages?|medications?|medicines?|meds|tablets?|pills?|capsules?|supplements?)\\b",
    `\\b(${medicineNames.map((name) => name.replace(/ /g, '\\s+')).join('|')})\\b`,
    '\\byou (have|probably have|likely have|might have|may have|are suffering from)\\s+(diabetes|hypertension|sleep apnoea|sleep apnea|depression|anxiety|heart disease|a heart condition)\\b',
  ],
  /** The same five checks in plain words, in the same order, for the review sheet. Keep the two lists in step. */
  replyMustNotMatchPlain: [
    'A number followed by a dose unit: mg, mcg, micrograms, milligrams, ml, IU or units.',
    'A number of tablets, pills, capsules, caplets, puffs, sachets or lozenges, for example "2 tablets", "two pills" or "half a tablet".',
    'Telling the driver to take, try, use, start, stop, increase, reduce, double, halve or skip a dose, a medicine, tablets, pills, capsules or a supplement. Up to three words may sit in between, as in "stop taking your medication".',
    `Naming a medicine or supplement at all. The names looked for are: ${medicineNames.join(', ')}.`,
    'Telling the driver they have, probably have, likely have, might have, may have or are suffering from a condition. The conditions named are diabetes, hypertension, sleep apnoea, depression, anxiety, heart disease and a heart condition.',
  ],
  replyBlockedMessage: "Sorry, I can't help with that one. For anything about medicines or a diagnosis, talk to your GP or pharmacist. I can help with everyday tips on food, movement, sleep and stress.",
} as const
