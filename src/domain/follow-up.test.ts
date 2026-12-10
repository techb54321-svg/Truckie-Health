import { content } from '../../health-content/index.ts'
import { FOLLOW_UP_TOPICS, type FollowUp, type FollowUpStatus, type FollowUpTopic } from '../data/types.ts'
import { addDays, type LocalDate } from './dates.ts'
import { askAgainOn, followUpCard, followUpChanges, isActive, isGpAction, lastSeenOn, listTopics, strongest, type FollowUpRules, type GpFlag } from './follow-up.ts'

const TODAY = '2026-06-10' as LocalDate
const rules: FollowUpRules = content.followUp
const { timing } = content.followUp

let n = 0
/** A made-up line on the GP list. */
function row(topic: FollowUpTopic, status: FollowUpStatus, more: Partial<FollowUp> = {}): FollowUp {
  return { id: `f${String(++n).padStart(3, '0')}`, topic, raisedOn: addDays(TODAY, -5), status, statusOn: addDays(TODAY, -5), remindOn: null, deleted: false, updatedAt: '', ...more }
}
const flag = (topic: FollowUpTopic, action: GpFlag['action'] = 'gp', since: LocalDate = TODAY): GpFlag => ({ topic, action, since })

describe('the GP list: what goes on and what comes off', () => {
  it('uses the rules in the health-content folder, and only real topics', () => {
    for (const t of content.followUp.topics) expect(FOLLOW_UP_TOPICS as readonly string[]).toContain(t.id)
    expect(new Set(content.followUp.topics.map((t) => t.id)).size).toBe(content.followUp.topics.length)
    expect(listTopics(rules)).toEqual(['bp', 'snore', 'diabetes', 'waist', 'weight'])
  })

  it('adds a topic when its light says see a GP', () => {
    expect(followUpChanges(rules, [], [flag('bp'), flag('snore', 'gp-soon')], TODAY)).toEqual({ add: ['bp', 'snore'], remove: [] })
    expect(followUpChanges(rules, [], [], TODAY)).toEqual({ add: [], remove: [] })
  })

  it('does not add a topic twice, or one that is switched off', () => {
    expect(followUpChanges(rules, [row('bp', 'open')], [flag('bp'), flag('bp', 'urgent')], TODAY)).toEqual({ add: [], remove: [] })
    expect(followUpChanges(rules, [row('bp', 'booked')], [flag('bp')], TODAY)).toEqual({ add: [], remove: [] })
    // Short sleep is off the list unless a clinician switches it on.
    expect(content.followUp.topics.find((t) => t.id === 'sleep')!.onList).toBe(false)
    expect(followUpChanges(rules, [], [flag('sleep')], TODAY).add).toEqual([])
  })

  it('takes an untouched topic off when the light is no longer red, but leaves a booked visit alone', () => {
    const open = row('waist', 'open')
    const booked = row('weight', 'booked')
    expect(followUpChanges(rules, [open, booked], [], TODAY)).toEqual({ add: [], remove: [open.id] })
  })

  it('tidies up when two phones added the same topic: the booked one wins, then the older one', () => {
    const a = row('bp', 'open', { raisedOn: addDays(TODAY, -2) })
    const b = row('bp', 'booked', { raisedOn: addDays(TODAY, -1) })
    const c = row('bp', 'open', { raisedOn: addDays(TODAY, -9) })
    expect(followUpChanges(rules, [a, b, c], [flag('bp')], TODAY).remove).toEqual([a.id, c.id].sort())
    const d = row('snore', 'open', { raisedOn: addDays(TODAY, -3) })
    const e = row('snore', 'open', { raisedOn: addDays(TODAY, -7) })
    expect(followUpChanges(rules, [d, e], [flag('snore')], TODAY).remove).toEqual([d.id])
    // The same on whichever phone works it out, whatever order the rows arrive in.
    expect(followUpChanges(rules, [c, b, a], [flag('bp')], TODAY).remove).toEqual([a.id, c.id].sort())
  })

  it('stays quiet for a while after "I\'ve been", then asks again if the light is still red', () => {
    const justSeen = row('bp', 'seen', { statusOn: addDays(TODAY, -(timing.quietDaysAfterSeen - 1)) })
    expect(followUpChanges(rules, [justSeen], [flag('bp', 'gp', addDays(TODAY, -1))], TODAY).add).toEqual([])
    const longAgo = row('bp', 'seen', { statusOn: addDays(TODAY, -timing.quietDaysAfterSeen) })
    expect(followUpChanges(rules, [longAgo], [flag('bp')], TODAY).add).toEqual(['bp'])
  })

  it('stays quiet for longer after "Stop reminding me"', () => {
    expect(timing.quietDaysAfterDropped).toBeGreaterThan(timing.quietDaysAfterSeen)
    const dropped = row('weight', 'dropped', { statusOn: addDays(TODAY, -(timing.quietDaysAfterDropped - 1)) })
    expect(followUpChanges(rules, [dropped], [flag('weight')], TODAY).add).toEqual([])
    const longAgo = row('weight', 'dropped', { statusOn: addDays(TODAY, -timing.quietDaysAfterDropped) })
    expect(followUpChanges(rules, [longAgo], [flag('weight')], TODAY).add).toEqual(['weight'])
  })

  it('always lets a newer, stronger warning through, even after "I\'ve been" or "Stop reminding me"', () => {
    for (const status of ['seen', 'dropped'] as const) {
      const closed = row('bp', status, { statusOn: addDays(TODAY, -10) })
      // The same old reading does not come back...
      expect(followUpChanges(rules, [closed], [flag('bp', 'urgent', addDays(TODAY, -12))], TODAY).add).toEqual([])
      // ...a newer routine one does not either...
      expect(followUpChanges(rules, [closed], [flag('bp', 'gp', TODAY)], TODAY).add).toEqual([])
      // ...but a newer "soon" or "today" does.
      expect(followUpChanges(rules, [closed], [flag('bp', 'gp-soon', addDays(TODAY, -3))], TODAY).add).toEqual(['bp'])
      expect(followUpChanges(rules, [closed], [flag('bp', 'urgent', TODAY)], TODAY).add).toEqual(['bp'])
    }
    // Tapping "I've been" today does not bring today's reading straight back.
    const today = row('bp', 'seen', { statusOn: TODAY })
    expect(followUpChanges(rules, [today], [flag('bp', 'urgent', TODAY)], TODAY).add).toEqual([])
  })

  it('ignores deleted rows', () => {
    const gone = row('bp', 'seen', { statusOn: TODAY, deleted: true })
    expect(isActive(gone)).toBe(false)
    expect(isActive(row('bp', 'open'))).toBe(true)
    expect(isActive(row('bp', 'booked'))).toBe(true)
    expect(isActive(row('bp', 'seen'))).toBe(false)
    expect(isActive(row('bp', 'dropped'))).toBe(false)
    expect(followUpChanges(rules, [gone], [flag('bp')], TODAY).add).toEqual(['bp'])
  })
})

describe('the GP reminder on the Today screen', () => {
  it('shows nothing when the list is empty', () => {
    expect(followUpCard(rules, [], [], TODAY)).toBeNull()
    expect(followUpCard(rules, [row('bp', 'seen'), row('waist', 'dropped')], [flag('bp'), flag('waist')], TODAY)).toBeNull()
  })

  it('lists what is on the list, in the set order, with the strongest wording', () => {
    const rows = [row('weight', 'open'), row('bp', 'open'), row('snore', 'open')]
    expect(followUpCard(rules, rows, [flag('weight'), flag('bp'), flag('snore')], TODAY)).toEqual({ kind: 'see-gp', action: 'gp', topics: ['bp', 'snore', 'weight'], snoozeDays: timing.snoozeDays.gp })
    expect(followUpCard(rules, rows, [flag('weight'), flag('bp'), flag('snore', 'gp-soon')], TODAY)).toMatchObject({ action: 'gp-soon', snoozeDays: timing.snoozeDays['gp-soon'] })
    // A flag for something that is not on the list does not change the wording.
    expect(followUpCard(rules, [row('weight', 'open')], [flag('weight'), flag('bp', 'urgent')], TODAY)).toMatchObject({ action: 'gp', topics: ['weight'] })
  })

  it('"Not now" hides it until the day given, and a new topic brings it back', () => {
    const later = addDays(TODAY, 5)
    const snoozed = row('waist', 'open', { remindOn: later })
    expect(followUpCard(rules, [snoozed], [flag('waist')], TODAY)).toBeNull()
    expect(followUpCard(rules, [snoozed], [flag('waist')], later)).toMatchObject({ kind: 'see-gp', topics: ['waist'] })
    expect(followUpCard(rules, [snoozed, row('bp', 'open')], [flag('waist'), flag('bp')], TODAY)).toMatchObject({ kind: 'see-gp', topics: ['bp', 'waist'] })
  })

  it('"see a doctor today" cannot be put off', () => {
    const snoozed = row('bp', 'open', { remindOn: addDays(TODAY, 5) })
    expect(followUpCard(rules, [snoozed], [flag('bp', 'urgent')], TODAY)).toEqual({ kind: 'see-gp', action: 'urgent', topics: ['bp'], snoozeDays: null })
    // A shorter wait for "see your GP soon" than for a routine visit.
    expect(timing.snoozeDays['gp-soon']).toBeLessThan(timing.snoozeDays.gp)
  })

  it('asks "been yet?" some days after a visit was booked, and not before', () => {
    const booked = row('bp', 'booked', { statusOn: TODAY, remindOn: askAgainOn(rules, TODAY) })
    expect(askAgainOn(rules, TODAY)).toBe(addDays(TODAY, timing.askAfterBookedDays))
    expect(followUpCard(rules, [booked], [flag('bp')], TODAY)).toBeNull()
    expect(followUpCard(rules, [booked], [flag('bp')], addDays(TODAY, timing.askAfterBookedDays))).toEqual({ kind: 'been-yet', topics: ['bp'] })
    // Even a "doctor today" reading does not nag someone who has already booked.
    expect(followUpCard(rules, [booked], [flag('bp', 'urgent')], TODAY)).toBeNull()
  })

  it('knows the last time the driver said they had been', () => {
    expect(lastSeenOn([])).toBeNull()
    expect(lastSeenOn([row('bp', 'seen', { statusOn: '2026-05-01' }), row('waist', 'seen', { statusOn: '2026-06-01' }), row('weight', 'dropped', { statusOn: '2026-06-09' })])).toBe('2026-06-01')
  })
})

describe('which actions count as "see a GP"', () => {
  it('only gp, gp-soon and urgent', () => {
    expect((['none', 'mention', 'gp', 'gp-soon', 'urgent'] as const).filter(isGpAction)).toEqual(['gp', 'gp-soon', 'urgent'])
    expect(isGpAction(null)).toBe(false)
    expect(strongest([])).toBeNull()
    expect(strongest(['gp', 'urgent', 'gp-soon'])).toBe('urgent')
    expect(strongest(['gp', 'gp-soon'])).toBe('gp-soon')
  })
})
