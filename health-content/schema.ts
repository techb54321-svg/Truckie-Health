/**
 * The rules every file in this folder must follow.
 *
 * Every file has a "meta" block that says:
 *   - where the information came from (sources)
 *   - whether a clinician has checked it (review)
 * A test fails if any file is missing these.
 */
import { z } from 'zod'

export const REVIEW_STATUSES = ['needs-clinical-review', 'clinically-reviewed'] as const
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]

/**
 * How well the source was checked when this was written:
 *   opened       - the page itself was read
 *   search-only  - only a search-result summary was seen (the site blocked automated reading)
 *   not-opened   - written from general knowledge; the page was not read
 *   placeholder  - made-up demo content, not from a source
 */
export const SOURCE_CHECKS = ['opened', 'search-only', 'not-opened', 'placeholder'] as const

export const sourceSchema = z.object({
  title: z.string().min(3),
  publisher: z.string().min(2),
  url: z.url().nullable(),
  accessed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  checked: z.enum(SOURCE_CHECKS),
  /** The page's own "last reviewed" or "updated" date, where it shows one. */
  pageDate: z.string().optional(),
  /** Anything the reviewer should know: a conflict, a guideline about to change, or what was not confirmed. */
  note: z.string().optional(),
})
export type Source = z.infer<typeof sourceSchema>

/** Filled in when a clinician has checked a file. See README.md, "How to mark a file as clinically reviewed". */
export const reviewedSchema = z.object({
  /** Who checked it: name and role. */
  by: z.string().min(3),
  /** The date it was checked, written as YYYY-MM-DD. */
  on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** The fingerprint shown for this file in REVIEW.md on the day it was checked. */
  fingerprint: z.string().regex(/^[0-9a-f]{8}$/),
})

export const metaSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  title: z.string().min(3),
  /** What this file is used for in the app, in plain words. */
  usedFor: z.string().min(10),
  review: z.enum(REVIEW_STATUSES),
  /**
   * Notes for the clinician, one point per line. A point can start with a label in capitals
   * and a colon. The review sheet gathers points labelled DECIDE, CONFLICT, ABOUT TO CHANGE,
   * PERMISSION or CHECK WORD FOR WORD into one list of questions. A label may carry a number
   * or a few words in brackets, like "DECIDE 2 (naps):".
   */
  reviewNote: z.string().optional(),
  /** Only for a file marked 'clinically-reviewed': who checked it, when, and the fingerprint they checked. */
  reviewed: reviewedSchema.optional(),
  sources: z.array(sourceSchema).min(1),
})
export type ContentMeta = z.infer<typeof metaSchema>

/**
 * A short code that changes whenever anything in a content file changes (everything except
 * its "meta" block). A test uses it to notice when a file was changed AFTER a clinician
 * checked it, so "clinically reviewed" always means "this exact content was reviewed".
 */
export function contentFingerprint(file: object): string {
  const text = JSON.stringify(file, (key, value: unknown) => (key === 'meta' ? undefined : value))
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export const LIGHTS = ['green', 'amber', 'red'] as const
export type Light = (typeof LIGHTS)[number]

/**
 * What the app suggests when a reading lands in a band:
 *   none      - nothing
 *   mention   - worth mentioning at your next GP visit
 *   gp        - see your GP
 *   gp-soon   - see your GP soon (within days)
 *   urgent    - see a doctor today, and call 000 if you have warning signs
 */
export const ACTIONS = ['none', 'mention', 'gp', 'gp-soon', 'urgent'] as const
export type Action = (typeof ACTIONS)[number]

/** "from" is included, "below" is not: { from: 140, below: 180 } means 140 up to 179.9. */
export const numberRuleSchema = z.object({ from: z.number().optional(), below: z.number().optional() })
export type NumberRule = z.infer<typeof numberRuleSchema>

export const bandSchema = z.object({
  id: z.string(),
  light: z.enum(LIGHTS),
  title: z.string().min(2),
  advice: z.string().min(5),
  action: z.enum(ACTIONS),
})

export const valueBandSchema = bandSchema.extend({ range: numberRuleSchema })
export type ValueBand = z.infer<typeof valueBandSchema>

export const bpBandSchema = bandSchema.extend({
  /** The band applies when EITHER number is in its range. Bands are checked top to bottom. */
  systolic: numberRuleSchema.optional(),
  diastolic: numberRuleSchema.optional(),
})
export type BpBand = z.infer<typeof bpBandSchema>

export function matchesRule(value: number, rule: NumberRule | undefined): boolean {
  if (!rule) return false
  if (rule.from !== undefined && value < rule.from) return false
  if (rule.below !== undefined && value >= rule.below) return false
  return rule.from !== undefined || rule.below !== undefined
}
