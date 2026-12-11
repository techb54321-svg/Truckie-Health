import { addDays } from '../domain/dates.ts'
import { AREA_IDS, activeDatesFromLedger, streakNow, totalPoints } from '../domain/points.ts'
import { DATA_TABLES, TruckieDb } from './db.ts'
import { seedDemo } from './demo.ts'
import { Repo } from './repo.ts'

let n = 0
function freshRepo(start = '2026-03-12T08:00:00') {
  let now = new Date(start)
  const db = new TruckieDb(`test-${++n}-${Math.random()}`)
  const repo = new Repo(db, { now: () => now })
  return {
    db,
    repo,
    setNow: (iso: string) => {
      now = new Date(iso)
    },
  }
}

async function points(repo: Repo) {
  return totalPoints(await repo.db.ledger.toArray())
}

describe('saving on the phone: points', () => {
  it('gives points for a check-in once, and lets the answer change without more points', async () => {
    const { repo } = freshRepo()
    expect((await repo.checkIn('eat', 3)).map((a) => a.points)).toEqual([5])
    expect(await repo.checkIn('eat', 1)).toEqual([])
    expect(await points(repo)).toBe(5)
    expect((await repo.db.checkins.toArray())[0]).toMatchObject({ area: 'eat', value: 1, dirty: 1 })
  })

  it('gives the all-five bonus on the fifth area', async () => {
    const { repo } = freshRepo()
    let last: { kind: string }[] = []
    for (const area of AREA_IDS) last = await repo.checkIn(area, 2)
    expect(last.map((a) => a.kind)).toEqual(['checkin', 'checkin_all'])
    expect(await points(repo)).toBe(35)
  })

  it('keeps points when a task is un-ticked, and does not pay twice when it is ticked again', async () => {
    const { repo } = freshRepo()
    expect(await repo.setTaskDone(1, 'eat-water-bottle', true)).toHaveLength(1)
    expect(await repo.setTaskDone(1, 'eat-water-bottle', false)).toEqual([])
    expect(await repo.setTaskDone(1, 'eat-water-bottle', true)).toEqual([])
    expect(await points(repo)).toBe(10)
  })

  it('caps routine points at two a day but still records every routine', async () => {
    const { repo } = freshRepo()
    for (let i = 0; i < 3; i++) await repo.completeRoutine('loosen-up')
    expect(await repo.db.routineDone.count()).toBe(3)
    expect(await points(repo)).toBe(30)
  })

  it('gives the same points for any blood pressure or weight (taking part, never results)', async () => {
    const a = freshRepo()
    const b = freshRepo()
    await a.repo.addBodyEntry({ measure: 'bp', systolic: 118, diastolic: 76 })
    await a.repo.addBodyEntry({ measure: 'weight', value: 80 })
    await b.repo.addBodyEntry({ measure: 'bp', systolic: 190, diastolic: 115 })
    await b.repo.addBodyEntry({ measure: 'weight', value: 140 })
    const strip = async (repo: Repo) => (await repo.db.ledger.toArray()).map((l) => [l.awardKey, l.points]).sort()
    expect(await strip(a.repo)).toEqual(await strip(b.repo))
    expect(await points(a.repo)).toBe(20)
  })

  it('builds a streak over days and awards the 3-day bonus', async () => {
    const { repo, setNow } = freshRepo('2026-03-10T08:00:00')
    await repo.checkIn('mind', 2)
    setNow('2026-03-11T08:00:00')
    await repo.checkIn('mind', 2)
    setNow('2026-03-12T08:00:00')
    const earned = await repo.checkIn('mind', 3)
    expect(earned.map((a) => a.key)).toEqual(['checkin:2026-03-12:mind', 'streak:2026-03-10:3'])
    const ledger = await repo.db.ledger.toArray()
    const dates = activeDatesFromLedger(ledger.map((l) => ({ key: l.awardKey, kind: l.kind, points: l.points, localDate: l.localDate })))
    expect(streakNow(dates, '2026-03-12')).toMatchObject({ length: 3, doneToday: true })
  })
})

describe('saving on the phone: body check', () => {
  it('wipes the numbers when a reading is deleted', async () => {
    const { repo } = freshRepo()
    const { entry } = await repo.addBodyEntry({ measure: 'bp', systolic: 150, diastolic: 95 })
    await repo.deleteBodyEntry(entry.id)
    expect(await repo.db.bodyEntries.get(entry.id)).toMatchObject({ deleted: true, systolic: null, diastolic: null, value: null, dirty: 1 })
  })

  it('stores blood pressure and single-number readings in the right fields', async () => {
    const { repo } = freshRepo()
    const bp = await repo.addBodyEntry({ measure: 'bp', systolic: 130, diastolic: 85, value: 99 })
    const waist = await repo.addBodyEntry({ measure: 'waist', value: 104, systolic: 1 })
    expect(bp.entry).toMatchObject({ systolic: 130, diastolic: 85, value: null })
    expect(waist.entry).toMatchObject({ systolic: null, diastolic: null, value: 104 })
  })
})

describe('saving on the phone: consent', () => {
  it('keeps a history and uses the newest answer', async () => {
    const { repo, setNow } = freshRepo()
    await repo.recordConsent('core', true)
    setNow('2026-03-12T09:00:00')
    await repo.recordConsent('ai_basic', true)
    await repo.recordConsent('ai_body', true)
    expect(await repo.getConsents()).toMatchObject({ core: true, ai_basic: true, ai_body: true, ai_activity: false })
    setNow('2026-03-12T10:00:00')
    await repo.recordConsent('ai_basic', false)
    expect(await repo.getConsents()).toMatchObject({ core: true, ai_basic: false, ai_body: false })
    expect(await repo.db.consents.count()).toBe(5) // nothing is overwritten
  })
})

describe("the driver's own data", () => {
  it('downloads everything on the phone, without the sync bookkeeping', async () => {
    const { repo } = freshRepo()
    await repo.saveProfile({ displayName: 'Test Driver' })
    await repo.checkIn('eat', 3)
    await repo.addBodyEntry({ measure: 'waist', value: 101 })
    const file = await repo.exportAll()
    expect(Object.keys(file.data).sort()).toEqual([...DATA_TABLES].sort())
    expect(file.data.checkins).toHaveLength(1)
    expect(file.data.bodyEntries?.[0]).toMatchObject({ measure: 'waist', value: 101 })
    expect(JSON.stringify(file)).not.toContain('"dirty"')
  })

  it('wipes everything from the phone', async () => {
    const { repo, db } = freshRepo()
    await repo.checkIn('eat', 3)
    await repo.recordConsent('core', true)
    await repo.wipeLocal()
    for (const table of db.tables) expect(await table.count(), table.name).toBe(0)
  })

  it('picks one change at a time: the others are switched off, and picking it again starts a new week', async () => {
    const { repo, setNow } = freshRepo('2026-03-12T08:00:00')
    await repo.setHabitActive('water-bottle', true)
    await repo.setHabitActive('screens-off', true)
    await repo.chooseChange('no-sugary-drink')
    const active = async () => (await repo.db.habits.toArray()).filter((h) => h.active).map((h) => [h.habitKey, h.startedOn])
    expect(await active()).toEqual([['no-sugary-drink', '2026-03-12']])
    // The habits that were switched off are kept, not deleted, and are queued for sending.
    expect(await repo.db.habits.count()).toBe(3)
    expect((await repo.db.habits.toArray()).every((h) => h.dirty === 1)).toBe(true)

    // A tick, then "keep going" a week later: a new week starts, and the tick is still there.
    await repo.setHabitDone('no-sugary-drink', true)
    setNow('2026-03-19T08:00:00')
    await repo.chooseChange('no-sugary-drink')
    expect(await active()).toEqual([['no-sugary-drink', '2026-03-19']])
    expect(await repo.db.habitLogs.count()).toBe(1)

    // Swapping to another one switches the first off.
    await repo.chooseChange('walk-at-stop')
    expect(await active()).toEqual([['walk-at-stop', '2026-03-19']])
  })

  it('counts what has not reached the server yet', async () => {
    const { repo } = freshRepo()
    expect(await repo.countUnsynced()).toBe(0)
    await repo.checkIn('eat', 3)
    await repo.setHabitActive('water-bottle', true)
    expect(await repo.countUnsynced()).toBe(2)
  })
})

describe('demo mode', () => {
  it('builds the same made-up driver every time, with weeks of history', async () => {
    const now = new Date('2026-03-12T10:00:00')
    const a = freshRepo()
    const b = freshRepo()
    await seedDemo(a.db, now)
    await seedDemo(b.db, now)
    const dump = async (repo: Repo) => JSON.stringify((await repo.exportAll()).data)
    expect(await dump(a.repo)).toBe(await dump(b.repo))
    expect(await a.db.checkins.count()).toBeGreaterThan(100)
    expect(await points(a.repo)).toBeGreaterThan(1500)
    expect(await a.repo.countUnsynced()).toBe(0) // demo data is never queued for sending
  })

  it('leaves something to do today and has a live streak', async () => {
    const now = new Date('2026-03-12T10:00:00')
    const { db, repo } = freshRepo('2026-03-12T10:00:00')
    await seedDemo(db, now)
    const todayCheckins = await db.checkins.where('localDate').equals('2026-03-12').toArray()
    expect(todayCheckins.map((c) => c.area).sort()).toEqual(['eat', 'sleep'])
    const ledger = (await db.ledger.toArray()).map((l) => ({ key: l.awardKey, kind: l.kind, points: l.points, localDate: l.localDate }))
    const streak = streakNow(activeDatesFromLedger(ledger), '2026-03-12')
    expect(streak.length).toBeGreaterThanOrEqual(5)
    expect(streak.doneToday).toBe(true)
    // Tapping a new area still earns points on top of the demo history.
    expect((await repo.checkIn('move', 3)).map((a) => a.points)).toEqual([5])
    expect(addDays('2026-03-12', 41)).toBe((await repo.getSettings()).medicalDueOn)
  })

  it('uses a made-up first name only and agrees to nothing beyond the basics', async () => {
    const { db, repo } = freshRepo()
    await seedDemo(db, new Date('2026-03-12T10:00:00'))
    expect((await repo.getProfile())?.displayName).toBe('Sam')
    expect(await repo.getConsents()).toMatchObject({ core: true, ai_basic: false, ai_activity: false, ai_body: false, coach_body: false })
  })
})
