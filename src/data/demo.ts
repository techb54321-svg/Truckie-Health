/**
 * Demo mode: a made-up driver with a few weeks of made-up history.
 *
 * NOTHING HERE IS A REAL PERSON. The numbers are invented to make the screens look lived-in.
 * Demo data stays on the phone and is never sent anywhere.
 * The same demo is built every time (no randomness), so tests and screenshots are stable.
 *
 * With the three lights switched on (app.settings.ts) the driver has done all three checks and
 * has had one small change at a time. With them off Sam has four habits and one check left to do.
 */
import { appSettings } from '../../app.settings.ts'
import { content } from '../../health-content/index.ts'
import { addDays, toLocalDate, type LocalDate } from '../domain/dates.ts'
import { AREA_IDS, awardsForAction, type Award, type PointsAction } from '../domain/points.ts'
import { CONSENT_WORDING_VERSION } from '../domain/consent.ts'
import { scoreAusdrisk } from '../domain/ausdrisk.ts'
import { findProgram, pickTasks, programDayIndex, shiftFor } from '../domain/shift.ts'
import { toStamp } from '../domain/times.ts'
import { ME, type TruckieDb } from './db.ts'
import type { CheckinValue, FollowUpTopic, Roster, TaskSlot } from './types.ts'

export const DEMO_NAME = 'Sam'
const DAYS = 34

/**
 * The two ways to look at the demo:
 *   sam   = the made-up driver, about a month in
 *   fresh = an empty store, so a visitor meets the app the way a new driver does.
 *           Whatever they enter stays on their own phone, like the rest of the demo.
 */
export type DemoKind = 'sam' | 'fresh'

/** Which demo is in this store. A store from before there were two kinds holds the made-up driver. */
export async function demoKindOf(db: TruckieDb): Promise<DemoKind> {
  return (await db.meta.get('demoKind'))?.value === 'fresh' ? 'fresh' : 'sam'
}

/** Empties the demo store and marks it as a new driver's. Nothing is put in it: set-up starts from the consent screen. */
export async function startFreshDemo(db: TruckieDb, now: Date = new Date()): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear()
    await db.meta.put({ key: 'demoSeededOn', value: toLocalDate(now) })
    await db.meta.put({ key: 'demoKind', value: 'fresh' })
  })
}

/** A tiny repeatable "random" number from 0 to 1, so the demo is the same every time. */
function pick(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

function at(date: LocalDate, hour: number, minute = 0): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return toStamp(new Date(y, m - 1, d, hour, minute))
}

export async function seedDemo(db: TruckieDb, now: Date = new Date()): Promise<void> {
  const today = toLocalDate(now)
  const start = addDays(today, -DAYS)
  // The made-up driver uses the app the way it is switched on: three lights and one change, or the day's list and a few habits.
  const threeLights = appSettings.features.threeRisks
  const roster: Roster = { pattern: ['night', 'night', 'night', 'night', 'off', 'off', 'longhaul'] }
  const programStartedOn = addDays(today, -9)
  const program = findProgram(content.programs, 'night-shift-reset')
  const ledger: Award[] = []
  const earn = (action: PointsAction, asOf: LocalDate) => {
    ledger.push(...awardsForAction(action, ledger, asOf))
  }
  const stamp = (iso: string) => ({ updatedAt: iso, dirty: 0 as const })

  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear()

    await db.profile.put({ id: ME, displayName: DEMO_NAME, locale: 'en-AU', ...stamp(at(start, 9)) })
    await db.settings.put({
      id: ME,
      roster,
      programId: program.id,
      programStartedOn,
      heightCm: 180,
      sex: 'male',
      medicalDueOn: addDays(today, 41),
      medicalChecklist: ['book', 'glasses', 'medicines'],
      onboardedAt: at(start, 9),
      ...stamp(at(start, 9)),
    })

    await db.consents.put({ id: 'demo-consent-core', kind: 'core', granted: true, wordingVersion: CONSENT_WORDING_VERSION, createdAt: at(start, 9), dirty: 0 })

    // With the three lights (app.settings.ts): Sam's one change. Sam has had one small habit at a
    // time: two weeks of the first, a bit over two of the second, and a third, started four days
    // ago, for the diabetes risk light. "startedOn" is the first day of the latest week of each.
    // Only the last one is switched on.
    const changes = threeLights
      ? [
          { habitKey: 'screens-off', from: 0, to: 13, startedOn: addDays(start, 7) },
          { habitKey: 'walk-at-stop', from: 14, to: DAYS - 5, startedOn: addDays(start, 28) },
          { habitKey: 'no-sugary-drink', from: DAYS - 4, to: DAYS, startedOn: addDays(today, -4) },
        ]
      : []
    const changeNow = changes.at(-1)
    for (const c of changes) await db.habits.put({ habitKey: c.habitKey, active: c === changeNow, startedOn: c.startedOn, ...stamp(at(c.startedOn, 9)) })
    // Without them: four habits at once, all from the first day.
    const activeHabits = threeLights ? [] : ['water-bottle', 'walk-at-stop', 'screens-off', 'call-someone']
    for (const habitKey of activeHabits) await db.habits.put({ habitKey, active: true, startedOn: start, ...stamp(at(start, 9)) })

    // Day by day, oldest first. Two short gaps so the streak story is realistic.
    const skipped = new Set([addDays(today, -19), addDays(today, -18), addDays(today, -6)])
    for (let i = 0; i <= DAYS; i++) {
      const date = addDays(start, i)
      const isToday = date === today
      if (skipped.has(date)) continue
      const shift = shiftFor(date, roster)

      // Check-ins: most areas on most days. Today only two are done so there is something to tap.
      const areas = isToday ? (['sleep', 'eat'] as const) : AREA_IDS
      for (const [n, area] of areas.entries()) {
        if (!isToday && pick(i * 7 + n) < 0.12) continue
        const r = pick(i * 13 + n * 3)
        const value: CheckinValue = r < 0.18 ? 1 : r < 0.6 ? 2 : 3
        await db.checkins.put({ localDate: date, area, value: area === 'mind' && value === 1 ? 2 : value, ...stamp(at(date, 18, n)) })
        earn({ type: 'checkin', localDate: date, area }, date)
      }

      // Tasks: two or three a day in the past, one so far today.
      const picked = pickTasks(program, content.tasks, shift, programDayIndex(programStartedOn, date))
      const doneCount = isToday ? 1 : pick(i * 3.1) < 0.55 ? 3 : 2
      for (let slot = 1; slot <= doneCount; slot++) {
        await db.taskDone.put({ localDate: date, slot: slot as TaskSlot, taskId: picked[slot - 1]!.id, done: true, ...stamp(at(date, 15, slot)) })
        earn({ type: 'task', localDate: date, slot }, date)
      }

      // The one change: ticked on most days. Today is not ticked yet, so there is something to tap.
      const change = changes.find((c) => i >= c.from && i <= c.to)
      const ticked = change === changeNow ? date !== addDays(today, -2) : pick(i * 5) >= 0.3
      if (change && !isToday && ticked) {
        await db.habitLogs.put({ localDate: date, habitKey: change.habitKey, done: true, ...stamp(at(date, 20)) })
        earn({ type: 'habit', localDate: date, habitKey: change.habitKey }, date)
      }
      // Or the four habits
      for (const [n, habitKey] of activeHabits.entries()) {
        if (isToday ? n > 0 : pick(i * 5 + n * 11) < 0.3) continue
        await db.habitLogs.put({ localDate: date, habitKey, done: true, ...stamp(at(date, 20, n)) })
        earn({ type: 'habit', localDate: date, habitKey }, date)
      }

      // A routine every second or third day
      if (!isToday && i % 3 !== 1) {
        const routineId = program.routines[i % program.routines.length]!
        await db.routineDone.put({ id: `demo-routine-${i}`, localDate: date, routineId, deleted: false, createdAt: at(date, 16), ...stamp(at(date, 16)) })
        earn({ type: 'routine', localDate: date }, date)
      }

      // Sleep most days (night-shift sleep is shorter)
      if (!isToday && pick(i * 17) > 0.2) {
        const base = shift === 'night' ? 5.5 : shift === 'longhaul' ? 6 : 7.5
        const hours = Math.round((base + pick(i * 2.3) * 1.5) * 2) / 2
        await db.bodyEntries.put({ id: `demo-sleep-${i}`, measure: 'sleep', localDate: date, takenAt: at(date, 14), systolic: null, diastolic: null, value: hours, deleted: false, ...stamp(at(date, 14)) })
        earn({ type: 'body', localDate: date, measure: 'sleep' }, date)
      }

      // Blood pressure about twice a week, drifting down a little over the month
      if (i % 4 === 0 && !isToday) {
        const systolic = Math.round(146 - i * 0.35 + (pick(i) - 0.5) * 6)
        const diastolic = Math.round(92 - i * 0.2 + (pick(i + 0.5) - 0.5) * 4)
        await db.bodyEntries.put({ id: `demo-bp-${i}`, measure: 'bp', localDate: date, takenAt: at(date, 13), systolic, diastolic, value: null, deleted: false, ...stamp(at(date, 13)) })
        earn({ type: 'body', localDate: date, measure: 'bp' }, date)
      }

      // Waist and weight once a week
      if (i % 7 === 2) {
        const week = Math.floor(i / 7)
        await db.bodyEntries.put({ id: `demo-waist-${i}`, measure: 'waist', localDate: date, takenAt: at(date, 12), systolic: null, diastolic: null, value: 108 - week * 0.5, deleted: false, ...stamp(at(date, 12)) })
        earn({ type: 'body', localDate: date, measure: 'waist' }, date)
        await db.bodyEntries.put({ id: `demo-weight-${i}`, measure: 'weight', localDate: date, takenAt: at(date, 12, 5), systolic: null, diastolic: null, value: Math.round((104.2 - week * 0.4) * 10) / 10, deleted: false, ...stamp(at(date, 12, 5)) })
        earn({ type: 'body', localDate: date, measure: 'weight' }, date)
      }
    }

    // One diabetes risk check, three weeks ago
    const riskDate = addDays(today, -21)
    const answers = { age: '45to54', sex: 'male', descent: 'no', birthplace: 'australia', family: 'yes', glucose: 'no', bpmeds: 'no', smoking: 'no', fruitveg: 'noteveryday', activity: 'no', waistgroup: 'no', waist: 'b-m-2' }
    const result = scoreAusdrisk(content.ausdrisk, answers)
    // Like a real account, only the score and band are kept. The answers are never stored.
    await db.ausdrisk.put({ id: 'demo-ausdrisk-1', localDate: riskDate, score: result.score, band: result.band ?? 'high', contentVersion: content.ausdrisk.version, deleted: false, ...stamp(at(riskDate, 11)) })
    earn({ type: 'ausdrisk', localDate: riskDate }, riskDate)

    // With the three lights, every light has had its check, so one snore check too, in the first
    // week: some signs, "worth raising with your GP". (Without them the snore check is left
    // undone, so the demo shows its card on the Today screen.)
    const snoreDate = addDays(start, 1)
    if (threeLights) {
      await db.snoreChecks.put({ id: 'demo-snore-1', localDate: snoreDate, outcome: 'signs', contentVersion: content.snoreCheck.version, deleted: false, ...stamp(at(snoreDate, 10)) })
      earn({ type: 'snoreCheck', localDate: snoreDate }, snoreDate)
    }

    for (const a of ledger) {
      await db.ledger.put({ awardKey: a.key, kind: a.kind, points: a.points, localDate: a.localDate, createdAt: at(a.localDate, 21), confirmed: 1 })
    }

    // The GP list: Sam's lights put these things on it, and three days ago Sam booked a visit.
    const bookedOn = addDays(today, -3)
    const askAgain = addDays(bookedOn, content.followUp.timing.askAfterBookedDays)
    const onGpList: [FollowUpTopic, LocalDate][] = [
      ...(threeLights ? ([['snore', snoreDate]] satisfies [FollowUpTopic, LocalDate][]) : []),
      ['diabetes', riskDate],
      ['waist', addDays(start, 2)],
      ['weight', addDays(start, 2)],
    ]
    for (const [topic, raisedOn] of onGpList) {
      await db.followUps.put({ id: `demo-gp-${topic}`, topic, raisedOn, status: 'booked', statusOn: bookedOn, remindOn: askAgain, deleted: false, ...stamp(at(bookedOn, 17)) })
    }

    // A short chat with a made-up coach
    const chat: [number, 'coach' | 'driver', string][] = [
      [-8, 'coach', "G'day Sam, I'm Alex, your coach (this is a demo, I'm not a real person). How are the night shifts treating you?"],
      [-8, 'driver', 'Not bad. Sleep is the hard part.'],
      [-7, 'coach', 'Fair enough. This week, try the wind-down routine before bed and keep the bunk dark. Let me know how you go.'],
      [-2, 'driver', 'Did the wind-down three times. Got an extra hour yesterday.'],
      [-2, 'coach', 'That is a solid win. Keep it going.'],
    ]
    for (const [n, [offset, sender, body]] of chat.entries()) {
      await db.coachMessages.put({ id: `demo-coach-${n}`, sender, body, createdAt: at(addDays(today, offset), 10, n), readAt: at(addDays(today, offset), 11), dirty: 0 })
    }

    await db.meta.put({ key: 'demoSeededOn', value: today })
    await db.meta.put({ key: 'demoKind', value: 'sam' })
  })
}
