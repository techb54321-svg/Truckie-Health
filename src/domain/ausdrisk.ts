/**
 * Adds up the AUSDRISK diabetes risk score.
 * Questions, options and points all live in health-content/ausdrisk.ts.
 */
import type { Content } from '../../health-content/index.ts'
import type { RiskBand } from '../data/types.ts'
import { classifyAusdriskScore } from './body.ts'

type Ausdrisk = Content['ausdrisk']
export type AusdriskAnswers = Record<string, string>
export type WaistGroup = 'groupA' | 'groupB'

export interface WaistOption {
  id: string
  label: string
  points: number
}

/**
 * Which list of waist ranges applies.
 * The driver's own answer to the waist group question wins. If they have not been asked,
 * the answers to the descent and birthplace questions are used as a rough stand-in.
 */
export function waistGroup(c: Ausdrisk, answers: AusdriskAnswers): WaistGroup {
  const asked = c.waist.groupQuestion
  const chosen = asked.options.find((o) => o.id === answers[asked.id])
  if (chosen) return chosen.group
  return c.waist.groupAWhen.some((rule) => answers[rule.question] === rule.option) ? 'groupA' : 'groupB'
}

/** The waist options to show. null until the driver has answered the sex question. */
export function waistOptions(c: Ausdrisk, answers: AusdriskAnswers): readonly WaistOption[] | null {
  const sex = answers.sex
  if (sex !== 'male' && sex !== 'female') return null
  return c.waist.ranges[waistGroup(c, answers)][sex]
}

export interface AusdriskScore {
  complete: boolean
  score: number
  band: RiskBand | null
  /** Ids of questions still to answer (including "waist"). */
  missing: string[]
}

export function scoreAusdrisk(c: Ausdrisk, answers: AusdriskAnswers): AusdriskScore {
  let score = 0
  const missing: string[] = []
  for (const q of c.questions) {
    const chosen = q.options.find((o) => o.id === answers[q.id])
    if (chosen) score += chosen.points
    else missing.push(q.id)
  }
  const waist = waistOptions(c, answers)?.find((o) => o.id === answers[c.waist.id])
  if (waist) score += waist.points
  else missing.push(c.waist.id)
  const complete = missing.length === 0
  return { complete, score, band: complete ? (classifyAusdriskScore(c, score).id as RiskBand) : null, missing }
}

/** Drops a waist answer that no longer fits (for example after changing the sex or waist group answer). */
export function cleanAnswers(c: Ausdrisk, answers: AusdriskAnswers): AusdriskAnswers {
  const options = waistOptions(c, answers)
  const waistAnswer = answers[c.waist.id]
  if (waistAnswer && !options?.some((o) => o.id === waistAnswer)) {
    const { [c.waist.id]: _dropped, ...rest } = answers
    return rest
  }
  return answers
}
