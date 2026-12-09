/**
 * Gathers the few facts the AI coach may be told about the driver.
 *
 * Only what the driver has switched on is gathered, and the server checks it all again
 * (see src/domain/ai-payload.ts, which is the single place that decides what is sent).
 */
import type { Content } from '../../../health-content/index.ts'
import type { Repo } from '../../data/repo.ts'
import type { AiActivityFacts, AiArea, AiBodyFacts, AiCheckinCounts, AiConsents, AiFacts } from '../../domain/ai-payload.ts'
import { latestEntry, sleepAverage } from '../../domain/body.ts'
import type { ConsentState } from '../../domain/consent.ts'
import { daysBetween, lastDays, timeOfDay, type LocalDate } from '../../domain/dates.ts'
import { activeDatesFromLedger, streakNow } from '../../domain/points.ts'
import { programDayIndex, shiftFor } from '../../domain/shift.ts'

export function aiConsents(consents: ConsentState): AiConsents {
  return { basic: consents.ai_basic, activity: consents.ai_activity, body: consents.ai_body }
}

export async function gatherFacts(repo: Repo, content: Content, consents: ConsentState, today: LocalDate): Promise<AiFacts> {
  const settings = await repo.getSettings()
  const change = await repo.db.shiftDays.get(today)
  const facts: AiFacts = {
    shift: shiftFor(today, settings.roster, change ? [change] : []),
    timeOfDay: timeOfDay(repo.now()),
  }
  const week = lastDays(today, 7)

  if (consents.ai_activity) {
    const ledger = (await repo.db.ledger.toArray()).map((l) => ({ key: l.awardKey, kind: l.kind, points: l.points, localDate: l.localDate }))
    const checkinRows = (await repo.db.checkins.toArray()).filter((c) => week.includes(c.localDate))
    const checkins: Partial<Record<AiArea, AiCheckinCounts>> = {}
    for (const row of checkinRows) {
      const counts = (checkins[row.area] ??= { good: 0, ok: 0, rough: 0 })
      if (row.value === 3) counts.good += 1
      else if (row.value === 2) counts.ok += 1
      else counts.rough += 1
    }
    const programId = settings.programId
    const activity: AiActivityFacts = {
      programId,
      programDay: programId ? programDayIndex(settings.programStartedOn, today) + 1 : null,
      streakDays: streakNow(activeDatesFromLedger(ledger), today).length,
      checkins,
      tasksDone: (await repo.db.taskDone.toArray()).filter((r) => r.done && week.includes(r.localDate)).length,
      habitsTicked: (await repo.db.habitLogs.toArray()).filter((r) => r.done && week.includes(r.localDate)).length,
    }
    facts.activity = activity
  }

  if (consents.ai_body) {
    const entries = (await repo.db.bodyEntries.toArray()).filter((e) => !e.deleted)
    const body: AiBodyFacts = {}
    const bp = latestEntry(entries, 'bp')
    if (bp && bp.systolic !== null && bp.diastolic !== null) body.bloodPressure = { systolic: bp.systolic, diastolic: bp.diastolic, daysAgo: Math.max(0, daysBetween(bp.localDate, today)) }
    const waist = latestEntry(entries, 'waist')
    if (waist && waist.value !== null) body.waistCm = { value: waist.value, daysAgo: Math.max(0, daysBetween(waist.localDate, today)) }
    const weight = latestEntry(entries, 'weight')
    if (weight && weight.value !== null) body.weightKg = { value: weight.value, daysAgo: Math.max(0, daysBetween(weight.localDate, today)) }
    const average = sleepAverage(entries, today, content.sleep.averageOverDays)
    if (average !== null) body.sleepHoursAverage = { value: average }
    if (Object.keys(body).length > 0) facts.body = body
  }
  return facts
}
