/**
 * "Your one change this week": one small habit at a time, picked for one of the three lights.
 *
 * Why it is here: the three checks tell a driver where they stand. This is what they DO about
 * it between GP visits: one small thing, ticked with one tap a day, for a week at a time.
 * One, not five, because drivers drop tools that ask for a lot (see the notes below).
 *
 *   lights   for each of the three lights (ids from front-door.ts), the habits on offer,
 *            easiest first. "habit" is a key from habits.ts. "why" is the one line shown
 *            under it. "note" is an extra line of care, shown where the driver picks.
 *   weekDays a change runs this many days, then the app asks "keep going, or try another?"
 *
 * Be careful with the "why" lines. Each one must say no more than its source does, and none
 * may promise that a habit will change a light.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'one-change',
  title: 'One change a week: which habit for which light',
  usedFor: 'The "Your one change this week" card on the Today screen, and the screen where a driver picks or swaps it: which habits are offered for each of the three lights, and the one line under each that says why.',
  review: 'needs-clinical-review',
  reviewNote: [
    'The habits themselves are in the Habits section. This section says which ones are offered for which light, and why. A driver has one at a time and ticks it with one tap a day.',
    'Why one at a time: a 2026 review of 6 studies of health apps for truck drivers reports that drivers dropped tools that needed frequent input, and its authors recommend very short tasks (10 to 20 seconds). That is the authors\' advice from six small studies overseas. Nobody has tested "one change a week".',
    'No promise is made: a 2024 review of 19 studies found driver health programs did not shift blood pressure, weight or sleep. So the card never says a habit will change a light. Each "why" line says "can" or "helps".',
    'CHECK WORD FOR WORD: each "why" line against its source. Sleep: the Sleep Health Foundation caffeine page and healthdirect\'s sleep page. Diabetes risk: healthdirect\'s type 2 diabetes page (a healthy weight, regular physical activity and eating healthily can prevent or delay it). Blood pressure: the Heart Foundation\'s blood pressure, salt and alcohol pages and healthdirect\'s salt page.',
    'DECIDE 1 (which habit for which light): Sleep has "No caffeine 6 hours before sleep", "Dark, cool place to sleep" and "Screens off 30 minutes before sleep". Diabetes risk has "No sugary drinks today", "10-minute walk at a stop" and "Fruit or veg with a meal". Blood pressure has "No salt added to my food today", "10-minute walk at a stop" and "No alcohol today". Are these the right three for each light, in the right order (the first one is the one the app suggests)?',
    'DECIDE 2 (salt): "No salt added to my food today" deals with only part of the salt a driver eats. Both salt pages say most salt comes from processed, packaged and takeaway food. Is "no salt added" the right salt habit for drivers, or should it be about takeaway and packaged food?',
    'DECIDE 3 (alcohol): "No alcohol today" is offered for the blood pressure light, with the line "Drink heavily most days? Talk to your GP before you cut right back." That line of care is our own. It is not from a source that was opened. Is the habit safe to offer to every driver, and is the line right? The app gives no number of drinks here.',
    'DECIDE 4 (sugary drinks): the two diabetes pages do not name sugary drinks. "No sugary drinks today" is offered for the diabetes risk light because both pages say healthy eating and a healthy weight lower the risk, and the Heart Foundation\'s drinks page says water is the best drink. Is that fair?',
    'DECIDE 5 (screens): "Time away from the screen helps you wind down before sleep" is our own wording. The 30 minutes is our own number too (see the Habits section).',
    'DECIDE 6 (which light first): the app suggests a change for a red light first, then an amber one. When two lights are the same colour it goes in the order Sleep, Diabetes risk, Blood pressure. The driver can pick any habit, for any light. Is that the right order?',
    'DECIDE 7 (a week at a time): after 7 days the card asks "Keep going, or try another?" and shows how many days were ticked. It never calls a week a failure. Seven days is our own choice. Is a week the right length?',
    'Points: a tick earns the same points a habit always did. Points are for ticking, never for a light changing colour.',
  ].join('\n'),
  sources: [
    S.tadina2026,
    S.virgara2024,
    S.sleepHealthCaffeine,
    S.healthdirectSleep,
    S.healthdirectType2,
    S.healthdirectPreDiabetes,
    S.hfDrinks,
    S.hfBloodPressure,
    S.healthdirectHighBp,
    S.hfSalt,
    S.healthdirectSalt,
    S.hfAlcohol,
    S.healthdirectAlcohol,
    S.placeholder,
  ],
}

export const oneChange = {
  meta,
  title: 'Your one change this week',
  /** Shown before a driver has picked one. */
  intro: 'One small thing, ticked with one tap a day. One at a time is plenty.',
  /** A change runs this many days. Then the app asks: keep going, or try another? */
  weekDays: 7,
  /** The tag on the group the app suggests starting with. */
  startHere: 'A good place to start',
  /** Shown when the week is up. */
  review: {
    title: 'A week on this one',
    text: 'Keep it going for another week, or try a different one. Either is fine.',
  },
  /**
   * The habits on offer for each light, easiest first.
   *   goal   an id from the three lights in front-door.ts
   *   lead   the small line that ties the habit to the light
   */
  lights: [
    {
      goal: 'sleep',
      lead: 'For your sleep',
      options: [
        { habit: 'caffeine-cutoff', why: 'Caffeine can keep you awake for hours after your last cup.' },
        { habit: 'dark-cool-bunk', why: 'A dark, cool, quiet spot makes it easier to sleep.' },
        { habit: 'screens-off', why: 'Time away from the screen helps you wind down before sleep.' },
      ],
    },
    {
      goal: 'diabetes',
      lead: 'For your diabetes risk',
      options: [
        { habit: 'no-sugary-drink', why: 'Water instead of soft drinks and energy drinks is an easy way to cut down on sugar.' },
        { habit: 'walk-at-stop', why: 'Regular activity helps lower the risk of type 2 diabetes.' },
        { habit: 'fruit-or-veg', why: 'Eating well helps lower the risk of type 2 diabetes.' },
      ],
    },
    {
      goal: 'bp',
      lead: 'For your blood pressure',
      options: [
        { habit: 'no-added-salt', why: 'Too much salt can raise blood pressure.' },
        { habit: 'walk-at-stop', why: 'Regular activity is good for your blood pressure.' },
        { habit: 'alcohol-free-day', why: 'Alcohol can raise blood pressure.', note: 'Drink heavily most days? Talk to your GP before you cut right back.' },
      ],
    },
  ],
} as const
