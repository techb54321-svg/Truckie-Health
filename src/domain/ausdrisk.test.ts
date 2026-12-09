import { content } from '../../health-content/index.ts'
import { cleanAnswers, scoreAusdrisk, waistGroup, waistOptions } from './ausdrisk.ts'

const c = content.ausdrisk

const lowest = { age: 'under35', sex: 'female', descent: 'no', birthplace: 'australia', family: 'no', glucose: 'no', bpmeds: 'no', smoking: 'no', fruitveg: 'everyday', activity: 'yes', waist: 'b-f-1' }
const highest = { age: '65plus', sex: 'male', descent: 'yes', birthplace: 'asia', family: 'yes', glucose: 'yes', bpmeds: 'yes', smoking: 'yes', fruitveg: 'noteveryday', activity: 'no', waist: 'a-m-3' }

describe('AUSDRISK scoring', () => {
  it('scores 0 for the lowest-risk answers and the maximum for the highest', () => {
    expect(scoreAusdrisk(c, lowest)).toMatchObject({ complete: true, score: 0, band: 'low' })
    expect(scoreAusdrisk(c, highest)).toMatchObject({ complete: true, score: 8 + 3 + 2 + 2 + 3 + 6 + 2 + 2 + 1 + 2 + 7, band: 'high' })
  })

  it('adds up a typical driver', () => {
    // Male, 45 to 54, born in Australia, on blood pressure tablets, waist 102 to 110, not active.
    const answers = { ...lowest, sex: 'male', age: '45to54', bpmeds: 'yes', activity: 'no', waist: 'b-m-2' }
    expect(scoreAusdrisk(c, answers)).toMatchObject({ score: 3 + 4 + 2 + 2 + 4, band: 'high' })
  })

  it('lands in the middle band between 6 and 11', () => {
    const answers = { ...lowest, sex: 'male', age: '35to44', smoking: 'yes' } // 3 + 2 + 2 = 7
    expect(scoreAusdrisk(c, { ...answers, waist: 'b-m-1' })).toMatchObject({ score: 7, band: 'intermediate' })
  })

  it('is not complete until every question is answered', () => {
    const { waist: _w, family: _f, ...partial } = lowest
    const result = scoreAusdrisk(c, partial)
    expect(result.complete).toBe(false)
    expect(result.band).toBeNull()
    expect(result.missing).toEqual(['family', 'waist'])
  })

  it('picks the waist ranges from the earlier answers', () => {
    expect(waistGroup(c, lowest)).toBe('groupB')
    expect(waistGroup(c, { ...lowest, descent: 'yes' })).toBe('groupA')
    expect(waistGroup(c, { ...lowest, birthplace: 'asia' })).toBe('groupA')
    expect(waistOptions(c, { sex: 'male' })?.map((o) => o.label)).toEqual(['Less than 102 cm', '102 to 110 cm', 'More than 110 cm'])
    expect(waistOptions(c, { sex: 'female', descent: 'yes' })?.[0]?.label).toBe('Less than 80 cm')
    expect(waistOptions(c, {})).toBeNull()
  })

  it("lets the driver's own answer to the waist group question win over the stand-in rule", () => {
    // Born in Australia, of Asian descent: the form's lower waist ranges apply.
    expect(waistGroup(c, { ...lowest, waistgroup: 'yes' })).toBe('groupA')
    // Pacific Islander descent (2 points on the descent question) but not Asian, Aboriginal or Torres Strait Islander.
    expect(waistGroup(c, { ...lowest, descent: 'yes', waistgroup: 'no' })).toBe('groupB')
    // An answer that is not a real option is ignored.
    expect(waistGroup(c, { ...lowest, waistgroup: 'maybe' })).toBe('groupB')
    expect(waistOptions(c, { sex: 'male', waistgroup: 'yes' })?.map((o) => o.label)).toEqual(['Less than 90 cm', '90 to 100 cm', 'More than 100 cm'])
  })

  it('does not count the waist group question in the score or in what is still to answer', () => {
    expect(scoreAusdrisk(c, { ...lowest, waistgroup: 'no' })).toMatchObject({ complete: true, score: 0 })
    expect(scoreAusdrisk(c, lowest).missing).toEqual([])
    // Changing the group drops a waist answer from the other list.
    expect(cleanAnswers(c, { ...lowest, waistgroup: 'yes' })).not.toHaveProperty('waist')
    expect(scoreAusdrisk(c, { ...lowest, waistgroup: 'yes', waist: 'a-f-2' })).toMatchObject({ complete: true, score: 4 })
  })

  it('drops a waist answer that no longer fits after an earlier answer changes', () => {
    expect(cleanAnswers(c, { ...lowest, sex: 'male' })).not.toHaveProperty('waist')
    expect(cleanAnswers(c, lowest)).toHaveProperty('waist', 'b-f-1')
  })

  it('ignores answers that are not real options', () => {
    expect(scoreAusdrisk(c, { ...lowest, age: 'made-up' }).missing).toEqual(['age'])
  })
})
