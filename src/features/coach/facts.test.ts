/**
 * What the phone gathers for the AI coach.
 * The rule being tested: nothing is gathered unless the driver has switched it on.
 */
import { content } from '../../../health-content/index.ts'
import { TruckieDb } from '../../data/db.ts'
import { Repo } from '../../data/repo.ts'
import { allowedFacts } from '../../domain/ai-payload.ts'
import type { ConsentState } from '../../domain/consent.ts'
import type { LocalDate } from '../../domain/dates.ts'
import { aiConsents, gatherFacts } from './facts.ts'

const TODAY = '2026-03-12' as LocalDate

const NOTHING_ON: ConsentState = {
  core: true,
  coach_activity: false,
  coach_body: false,
  ai_basic: true,
  ai_activity: false,
  ai_body: false,
  fleet_link: false,
  social_feed: false,
  leaderboard: false,
}

let n = 0
/** A phone with a week of made-up activity and body numbers on it. */
async function busyPhone() {
  let now = new Date('2026-03-10T07:30:00')
  const repo = new Repo(new TruckieDb(`facts-${++n}-${Math.random()}`), { now: () => now })
  await repo.saveProfile({ displayName: 'Testy McTestface' })
  await repo.checkIn('eat', 3)
  await repo.checkIn('sleep', 1)
  await repo.setTaskDone(1, 'eat-water-bottle', true)
  await repo.addBodyEntry({ measure: 'waist', value: 104 })
  now = new Date('2026-03-12T21:15:00')
  await repo.checkIn('eat', 2)
  await repo.setTaskDone(2, 'move-walk-lap', true)
  await repo.addBodyEntry({ measure: 'bp', systolic: 138, diastolic: 86 })
  await repo.addBodyEntry({ measure: 'weight', value: 112.4 })
  await repo.addBodyEntry({ measure: 'sleep', value: 6 })
  return repo
}

describe('what the phone gathers for the AI coach', () => {
  it('gathers only the shift and the time of day when the extra switches are off', async () => {
    const repo = await busyPhone()
    const facts = await gatherFacts(repo, content, NOTHING_ON, TODAY)
    expect(Object.keys(facts).sort()).toEqual(['shift', 'timeOfDay'])
    expect(facts.timeOfDay).toBe('night')
  })

  it('adds activity only when the activity switch is on', async () => {
    const repo = await busyPhone()
    const facts = await gatherFacts(repo, content, { ...NOTHING_ON, ai_activity: true }, TODAY)
    expect(facts.body).toBeUndefined()
    expect(facts.activity).toMatchObject({
      tasksDone: 2,
      habitsTicked: 0,
      checkins: { eat: { good: 1, ok: 1, rough: 0 }, sleep: { good: 0, ok: 0, rough: 1 } },
    })
    expect(facts.activity?.streakDays).toBeGreaterThanOrEqual(1)
  })

  it('adds body numbers only when the body switch is on', async () => {
    const repo = await busyPhone()
    const facts = await gatherFacts(repo, content, { ...NOTHING_ON, ai_body: true }, TODAY)
    expect(facts.activity).toBeUndefined()
    expect(facts.body).toMatchObject({
      bloodPressure: { systolic: 138, diastolic: 86, daysAgo: 0 },
      waistCm: { value: 104, daysAgo: 2 },
      weightKg: { value: 112.4, daysAgo: 0 },
    })
  })

  it('leaves out body numbers the driver has deleted', async () => {
    const repo = await busyPhone()
    for (const entry of await repo.db.bodyEntries.toArray()) await repo.deleteBodyEntry(entry.id)
    const facts = await gatherFacts(repo, content, { ...NOTHING_ON, ai_body: true }, TODAY)
    expect(facts.body).toBeUndefined()
  })

  it('never gathers the name, the email, or anything typed', async () => {
    const repo = await busyPhone()
    await repo.sendCoachMessage('Private note to my human coach')
    const facts = await gatherFacts(repo, content, { ...NOTHING_ON, ai_activity: true, ai_body: true }, TODAY)
    const sent = JSON.stringify(facts)
    expect(sent).not.toContain('Testy')
    expect(sent).not.toContain('Private note')
    // Every value is a number, a known word or a program id: no free text.
    const words: string[] = []
    JSON.stringify(facts, (_key, value) => {
      if (typeof value === 'string') words.push(value)
      return value
    })
    const programIds = content.programs.items.map((p) => p.id)
    for (const word of words) expect([facts.shift, facts.timeOfDay, ...programIds]).toContain(word)
  })

  it('gathers facts that pass the gatekeeper unchanged', async () => {
    // The server runs the same gatekeeper. If the two ever disagree, facts would be dropped without a word.
    const repo = await busyPhone()
    const consents = { ...NOTHING_ON, ai_activity: true, ai_body: true }
    const facts = await gatherFacts(repo, content, consents, TODAY)
    const programIds = content.programs.items.map((p) => p.id)
    expect(allowedFacts(facts, aiConsents(consents), programIds)).toEqual(facts)
  })

  it('turns the privacy switches into the three AI switches', () => {
    expect(aiConsents({ ...NOTHING_ON, ai_body: true })).toEqual({ basic: true, activity: false, body: true })
  })
})
