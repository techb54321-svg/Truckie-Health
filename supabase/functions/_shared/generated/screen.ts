// GENERATED FILE. Do not edit by hand: your change would be overwritten.
// Made by scripts/sync-generated.ts from src/domain/screen.ts.
// To change it, edit the original and run: npm run content:sync

/**
 * Safety screen for chat messages.
 *
 * This file is used in two places: in the app, and in the server function that talks to
 * the AI. A copy is generated for the server, so THIS FILE MUST NOT IMPORT ANYTHING.
 * The word lists themselves live in health-content/red-flags.ts.
 */

export interface ScreenLists {
  emergency: readonly string[]
  mentalHealth: readonly string[]
  medicine: readonly string[]
}

export type ScreenResult = 'emergency' | 'mental_health' | 'medicine' | null

/** Lower case, no accents, no apostrophes, punctuation to spaces. "Can't breathe!" -> "cant breathe". */
export function normaliseForScreen(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019'`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function containsAny(normalisedText: string, phrases: readonly string[]): boolean {
  const padded = ` ${normalisedText} `
  return phrases.some((phrase) => {
    const p = normaliseForScreen(phrase)
    return p.length > 0 && padded.includes(` ${p} `)
  })
}

/**
 * Checks a driver's message before anything is sent to the AI.
 * Emergencies win over everything, then mental health, then medicine questions.
 */
export function screenMessage(text: string, lists: ScreenLists): ScreenResult {
  const n = normaliseForScreen(text)
  if (containsAny(n, lists.emergency)) return 'emergency'
  if (containsAny(n, lists.mentalHealth)) return 'mental_health'
  if (containsAny(n, lists.medicine)) return 'medicine'
  return null
}

/** Checks the AI's reply before it is shown. False means: do not show it. */
export function replyIsSafe(reply: string, mustNotMatch: readonly string[]): boolean {
  return !mustNotMatch.some((pattern) => new RegExp(pattern, 'i').test(reply))
}
