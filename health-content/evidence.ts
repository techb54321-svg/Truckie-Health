/**
 * Why the app is built this way: what studies of truck driver health programs found, and
 * what the app does about each finding.
 *
 * This comes from the rapid evidence review done for this project (December 2026). Each
 * study was then checked against its own published summary, and where the review and the
 * paper differed, the paper's wording is used here.
 *
 * Be careful with this file. It must never claim more than the studies show:
 *   - say who was studied and how many, in plain words
 *   - say "one study" when it is one study
 *   - never say this app is proven to work. It is not.
 *
 *   found: what the study found, in the study's own terms
 *   app:   what the app does about it
 *   from:  a short label for the study. The full details are in sources.ts.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'evidence',
  title: 'Why it is built this way: what the studies found',
  usedFor: 'The "Why it is built this way" page under Settings. It tells drivers, fleets and coaches what the research says and how the app uses it.',
  review: 'needs-clinical-review',
  reviewNote: [
    'Each "found" line was checked against the paper\'s own summary on PubMed. Nine of the seventeen papers were read in full; for the other eight only the summary was read. The list of sources says which.',
    'ADDED with the three lights: the finding "Drivers keep apps that are quick and fit the shift" (a 2026 review of 6 studies). The paper mixes what the six studies reported with the authors\' own recommendations. The "found" line keeps to what the studies reported.',
    'CHECK WORD FOR WORD: every "found" line against the paper it names. Nothing here should claim more than the paper does.',
    'The 2024 pooled review (Virgara and others): its own summary says fruit and vegetables was the only change that reached significance. Its results also show physical activity rising from before to after a program, and say neither change showed up against comparison groups. The page follows the results, not the summary.',
    'DECIDE 1 (how sure to sound): several findings rest on one small study, or on studies of people who were not truck drivers. The wording says so each time ("one study", "small", "not truck drivers"). Is it careful enough?',
    'DECIDE 2 (crash figure): the "five times" figure comes from one United States trucking company where treatment was mandated by the employer, and drivers who did not use it left or were let go. It is a look back at records, not a trial. Is it fair to show drivers?',
    'DECIDE 3 (the gaps list): "What nobody knows yet" is our own reading of the studies. Please correct it.',
    'DECIDE 4 (who sees this page): it sits under Settings where any driver can read it. Should it be there, or only in material for fleets and coaches?',
    'The page says plainly that no app like this one has been proven to work. Keep that line.',
  ].join('\n'),
  sources: [
    S.vanVreden2022,
    S.sharwood2012,
    S.howard2004,
    S.burks2016,
    S.virgara2024,
    S.gilson2016,
    S.gilson2017,
    S.gilson2023,
    S.olson2016,
    S.olson2025,
    S.clemes2022,
    S.guest2022,
    S.gupta2017,
    S.gupta2019Performance,
    S.gupta2019Hunger,
    S.gupta2021,
    S.tadina2026,
    S.sleepHealthShiftPractices,
  ],
}

export const evidence = {
  meta,
  title: 'Why it is built this way',
  intro: 'Before building this app, we looked at what has been tried to help truck drivers with their health, in Australia and overseas. This page says what those studies found, and what the app does about it.',
  why: {
    title: 'Why drivers',
    text: 'In a survey of 1,390 Australian truck drivers in 2019 and 2020, more than half were in the obese range, about 1 in 4 had been told they have high blood pressure, and about 3 in 10 had three or more long-term health conditions.',
    from: 'van Vreden and others, 2022',
  },
  honest: {
    title: 'The honest bit',
    text: 'No app like this one has been proven to work. The studies on this page tested other programs, mostly for a few months. Whether this app helps still has to be measured.',
  },
  findingsTitle: 'What the studies found',
  foundLabel: 'What was found',
  appLabel: 'What the app does',
  findings: [
    {
      id: 'sleep-apnoea',
      title: 'Sleep apnoea is common in drivers, and mostly missed',
      found: 'In one Australian study of 517 long-distance drivers, a home sleep test found about 4 in 10 were likely to have sleep apnoea. Fewer than 1 in 20 had been told. What drivers said about their own sleepiness did not pick it up well.',
      app: 'The snore check asks five quick questions, and any "yes" points to a GP. Because questions miss a lot, a clear result is never shown as an all-clear.',
      from: 'Sharwood and others, 2012',
    },
    {
      id: 'treatment',
      title: 'Getting it treated seems to matter for safety',
      found: 'At one large United States trucking company, drivers with sleep apnoea who used their treatment had about the same rate of serious crashes as other drivers. Drivers who did not use it had about five times the rate. This was a look back at records, not a trial.',
      app: 'The app keeps a GP list, so "see your GP" does not get forgotten. What you do about it is between you and your GP.',
      from: 'Burks and others, 2016',
    },
    {
      id: 'fruit-veg',
      title: 'A bit more fruit, veg and movement, but the proof is thin',
      found: 'A 2024 review pooled 19 studies of health programs for truck drivers. From before a program to after it, drivers ate a little more fruit and vegetables and were more active. Weight, blood pressure and sleep did not change. Where a program was compared with drivers who did not get it, no clear difference was found. The authors say the evidence is very uncertain.',
      app: 'Changes stay small and come one at a time: water instead of a sugary drink, fruit or veg with a meal, a short walk at a stop. There is no calorie counting and no weight target. Because habits alone did not shift the numbers in these studies, a worrying light also goes on your GP list.',
      from: 'Virgara and others, 2024',
    },
    {
      id: 'fade',
      title: 'Programs work for a while, then fade',
      found: 'In a United Kingdom trial, after 6 months drivers in the program were walking about 1,000 more steps a day than drivers who were not in it. The difference was gone by 16 to 18 months. In a United States trial, a weight difference at 6 months was no longer clear a year after the program ended.',
      app: 'The app is built for the long haul: a no-guilt welcome back, a monthly service for your numbers, and trophies that count weeks, not perfect streaks.',
      from: 'Clemes and others, 2022. Olson and others, 2016 and 2025',
    },
    {
      id: 'early',
      title: 'A good first few weeks matters',
      found: 'In the United States trial, drivers who took part a lot early on had lost more weight 18 months later than drivers who took part less. Drivers with a supportive supervisor also did better.',
      app: 'The first week has one small goal: show up on 5 days out of 7. One tap counts.',
      from: 'Olson and others, 2025',
    },
    {
      id: 'numbers',
      title: 'Seeing your own numbers is a push',
      found: 'In the United Kingdom trial, about 9 in 10 drivers in the program said the feedback from their health checks pushed them to change something. The checks were not even meant to be part of the program.',
      app: 'The app starts with three quick checks and shows each one as a dashboard light: sleep, diabetes risk and blood pressure. Your latest numbers are ready to take to a GP.',
      from: 'Guest and others, 2022',
    },
    {
      id: 'simple',
      title: 'If logging is a hassle, drivers stop',
      found: 'In a small Australian study, 4 in 10 drivers never started, mainly because the phone technology was a hassle. Those who did kept counting steps, but logging food dropped away to almost nothing.',
      app: 'Check-ins are one tap. There is no food diary. The app works with poor signal, and nothing needs typing while the truck is moving.',
      from: 'Gilson and others, 2016',
    },
    {
      id: 'short',
      title: 'Drivers keep apps that are quick and fit the shift',
      found: 'A 2026 review looked at 6 studies of health apps and online programs for truck drivers in the United States, Canada and the United Kingdom. Drivers kept using tools they found useful and that fitted their driving day. They dropped tools that clashed with their shifts, needed a lot of input or did not work without signal. The studies were small and short, and none was Australian.',
      app: 'The main screen asks for very little: three checks, done once, then one tap a day on one small change. The daily check-in and the stretch are still there for drivers who want them. Nothing nags.',
      from: 'Tadina and others, 2026',
    },
    {
      id: 'rewards',
      title: 'Money rewards were not the main thing',
      found: 'In a small Australian study, drivers found the money rewards less useful than the activity tracker and the app.',
      app: 'Points and trophies are for taking part. They are never for a result such as weight.',
      from: 'Gilson and others, 2017',
    },
    {
      id: 'night-meals',
      title: 'A big meal in the middle of a night shift may not help',
      found: 'In small Australian sleep laboratory studies, healthy young adults drove worse on a simulator, and felt sleepier, after a large meal in the middle of a night shift. A snack did not do that. They were not truck drivers.',
      app: 'Night shift tips say: main meal before the shift, light snacks overnight. The app gives no clock times.',
      from: 'Gupta and others, 2017 to 2021',
    },
    {
      id: 'short-exercise',
      title: 'Short exercise sessions can fit a driver\'s day',
      found: 'In a pilot study of 44 delivery drivers in Brisbane, one short, hard exercise session three times a week improved fitness over 12 weeks. It started with supervision at the depot.',
      app: 'Routines take 5 minutes beside the truck. They are gentler than the study on purpose, because nobody is supervising: you should still be able to talk.',
      from: 'Gilson and others, 2023',
    },
  ],
  gaps: {
    title: 'What nobody knows yet',
    points: [
      { id: 'no-trial', text: 'We found no trial that tested an app like this one with Australian truck drivers.' },
      { id: 'who', text: 'Almost all the drivers studied were men, and most worked for larger companies. The studies say little about women, owner-drivers, or drivers who speak a language other than English.' },
      { id: 'follow-through', text: 'Whether spotting signs of sleep apnoea in an app leads to more drivers getting tested and treated.' },
      { id: 'lasting', text: 'Whether changes last beyond a year. In the trials we read, most had faded by then.' },
      { id: 'contact', text: 'Whether reminders help or annoy. Drivers in one study wanted more contact. This app sends no notifications yet.' },
    ],
  },
  about: 'These notes come from a review of the research done for this project in December 2026. Each study was checked against its published summary. They are not medical advice.',
} as const
