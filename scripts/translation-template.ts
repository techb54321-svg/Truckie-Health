/**
 * Prints every piece of health wording that can be translated, with its address.
 * Use it to start a translation of the health content into another language.
 *
 *   npx tsx scripts/translation-template.ts > health-content/translations/vi.json
 *
 * Then replace each English sentence in the new file with its translation, and follow
 * "How to add another language" in health-content/README.md. Short codes, phone numbers,
 * thresholds, the red-flag word lists and the AI coach's standing instructions are left
 * out on purpose: a translation file cannot change them.
 */
import { fileURLToPath } from 'node:url'
import { content } from '../health-content/index.ts'
import { listWording } from '../health-content/localise.ts'

export function translationTemplate(): Record<string, string> {
  const template: Record<string, string> = {}
  for (const file of Object.values(content)) Object.assign(template, listWording(file.meta.id, file))
  return template
}

// Only run when called directly.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(JSON.stringify(translationTemplate(), null, 2))
}
