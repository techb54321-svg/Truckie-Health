/**
 * The app's own wording, read from src/locales/en-AU, for the tests that tap through the screens.
 *
 * The tests use it instead of typing the words in again, so changing the wording on a button
 * (in src/locales) does not break a test. The phone-browser tests have the same thing in
 * tests/e2e/helpers.ts.
 */
import { appSettings } from '../../app.settings.ts'

const FOLDER = '../../src/locales/en-AU/'
const FILES = import.meta.glob<Record<string, unknown>>('../../src/locales/en-AU/*.json', { eager: true, import: 'default' })

function lookUp(key: string): string {
  const [file, ...path] = key.split('.') as [string, ...string[]]
  let at: unknown = FILES[`${FOLDER}${file}.json`]
  for (const part of path) at = (at as Record<string, unknown> | undefined)?.[part]
  if (typeof at !== 'string') throw new Error(`No wording found for "${key}"`)
  return at
}

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** The wording for a key such as "auth.signIn", with any blanks filled in. */
export function words(key: string, values: Record<string, string | number> = {}): string {
  return lookUp(key).replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values[name] ?? (name === 'appName' ? appSettings.name : '')))
}

/** The same wording as a pattern, where each blank (like the number of points) matches anything. */
export function wordsPattern(key: string): RegExp {
  return new RegExp(`^${escaped(lookUp(key)).replace(/\\\{\\\{\w+\\\}\\\}/g, '(.+?)')}$`)
}

/** A pattern for any text that has this wording somewhere in it. */
export function wordsAnywhere(key: string, values: Record<string, string | number> = {}): RegExp {
  return new RegExp(escaped(words(key, values)))
}

/** A pattern for any text that starts with this wording. */
export function wordsAtStart(key: string, values: Record<string, string | number> = {}): RegExp {
  return new RegExp(`^${escaped(words(key, values))}`)
}
