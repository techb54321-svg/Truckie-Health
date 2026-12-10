/**
 * Free phone coaching: health coaching services that state governments already pay for.
 *
 * Why it is here: coaching by a real person was part of the programs that did best in the
 * studies, and most states already pay for a free phone coaching service. The app points
 * drivers to them. It does not refer anyone, it has no arrangement with any service, and it
 * tells them nothing about the driver.
 *
 *   services: shown in this order. "tel" is the number the Call button dials.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'phone-coaching',
  title: 'Free phone coaching services',
  usedFor: 'The "Free phone coaching" screen, reached from the GP list and the More screen: free health coaching by phone that state governments already pay for.',
  review: 'needs-clinical-review',
  reviewNote: [
    'Every service, phone number and "who it is for" line was read on the service\'s own website on 10 December 2026.',
    'CHECK WORD FOR WORD: every phone number and every "who it is for" line against the service\'s own website again before launch, and at every content review. Services change.',
    'DECIDE 1 (who it is for): each service has its own rules on who can join (age, weight, a risk score, health conditions). The app keeps each to one short line and says "Ring and ask". Is that enough?',
    'DECIDE 2 (Tasmania, ACT and Northern Territory): their programs could not be confirmed, so drivers there are pointed to the national 1800PREVENT line. Should their own programs be listed?',
    'CONFLICT (Western Australia): the Western Australian page says the service is free for adults over 18 who live in WA. The questions page on the same website carries the South Australian rules (aged 18 to 74 with a BMI of 27 or more).',
    'DECIDE 3 (does it suit drivers): none of these services is designed for truck drivers, and calls are booked for set times. Is there a service that fits drivers better?',
    'DECIDE 4 (people living with diabetes): the Victorian and Queensland programs are for prevention and do not take people who already have diabetes. The app does not say so. Should it?',
  ].join('\n'),
  sources: [S.getHealthyNsw, S.lifeVictoria, S.myHealthForLife, S.betterHealthCoachingSa, S.betterHealthCoachingWa, S.prevent1800],
}

export const phoneCoaching = {
  meta,
  intro: 'Most states have a free health coaching service by phone, paid for by the state government. A trained coach rings you at times that suit you, and helps with eating well and moving more.',
  rules: 'Each service has its own rules on who can join. Ring and ask.',
  services: [
    { id: 'nsw', place: 'New South Wales', name: 'Get Healthy Service', who: 'For people aged 16 and over.', phone: '1300 806 258', tel: '1300806258' },
    { id: 'vic', place: 'Victoria', name: 'Life! program', who: 'For adults at higher risk of type 2 diabetes, heart disease or stroke.', phone: '13 74 75', tel: '137475' },
    { id: 'qld', place: 'Queensland', name: 'My health for life', who: 'For adults. A short health check decides who can join.', phone: '1800 006 445', tel: '1800006445' },
    { id: 'sa', place: 'South Australia', name: 'Better Health Coaching Service', who: 'For some adults aged 18 to 74.', phone: '1300 822 953', tel: '1300822953' },
    { id: 'wa', place: 'Western Australia', name: 'Better Health Coaching Service', who: 'For adults who live in Western Australia.', phone: '1300 822 953', tel: '1300822953' },
    {
      id: 'other',
      place: 'Tasmania, ACT and Northern Territory',
      name: '1800PREVENT (Diabetes Australia)',
      who: 'A free information line about preventing type 2 diabetes. It can point you to a program where you live.',
      phone: '1800 773 8368',
      tel: '18007738368',
    },
  ],
  notes: ['These services are not part of this app. The app tells them nothing about you.', 'A coach does not replace your GP.'],
} as const
