/**
 * Makes the server's copies of the AI coach rules.
 *
 * The AI coach runs in a small server program (supabase/functions/ai-coach). That program
 * can only use files inside the supabase/functions folder. So the few things it shares with
 * the app are copied into supabase/functions/_shared/generated/ by this script:
 *
 *   ai-payload.ts   a copy of src/domain/ai-payload.ts  (decides exactly what is sent to the AI)
 *   screen.ts       a copy of src/domain/screen.ts      (the red-flag word check)
 *   content.ts      the wording and word lists the server needs, taken from health-content/
 *
 *   npm run content:sync              write the copies
 *   npm run content:sync -- --check   only check; fail if a copy is out of date
 *
 * A test (tests/server/generated.test.ts) fails if you change one of the originals and
 * forget to run this, so the phone and the server can never quietly disagree.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { content } from '../health-content/index.ts'

export const GENERATED_DIR = fileURLToPath(new URL('../supabase/functions/_shared/generated/', import.meta.url))
const DOMAIN_DIR = fileURLToPath(new URL('../src/domain/', import.meta.url))

/** Files copied as they are. Each must stand alone: it may not import anything. */
const COPIED = ['ai-payload.ts', 'screen.ts'] as const

function banner(from: string): string {
  return [
    '// GENERATED FILE. Do not edit by hand: your change would be overwritten.',
    `// Made by scripts/sync-generated.ts from ${from}.`,
    '// To change it, edit the original and run: npm run content:sync',
    '',
    '',
  ].join('\n')
}

function copyOf(file: string): string {
  const source = readFileSync(DOMAIN_DIR + file, 'utf8')
  if (/^\s*import\s/m.test(source) || /\bfrom\s+['"]/.test(source) || /\bimport\(/.test(source)) {
    throw new Error(`src/domain/${file} must not import anything, because a copy of it runs on the server`)
  }
  return banner(`src/domain/${file}`) + source
}

/** The health wording and word lists the server function needs. Nothing else from health-content goes to the server. */
export function serverContent() {
  return {
    /** Which draft of the AI coach rules this is. */
    version: content.aiCoach.version,
    /** The standing instructions sent to the AI with every chat. */
    systemPrompt: content.aiCoach.systemPrompt,
    limits: { ...content.aiCoach.limits },
    /** Words that set off a safety card. A message containing one is never sent to the AI. */
    screen: {
      emergency: [...content.redFlags.emergency.phrases],
      mentalHealth: [...content.redFlags.mentalHealth.phrases],
      medicine: [...content.redFlags.medicine.phrases],
    },
    /** If the AI's reply matches one of these, it is not shown. */
    replyMustNotMatch: [...content.redFlags.replyMustNotMatch],
    /** Program names, so the phone only ever sends a program's id, never free text. */
    programNames: Object.fromEntries(content.programs.items.map((p) => [p.id, p.name])),
  }
}

/** Every generated file: name -> contents. */
export function generatedFiles(): Record<string, string> {
  const files: Record<string, string> = {}
  for (const file of COPIED) files[file] = copyOf(file)
  files['content.ts'] =
    banner('health-content/ (ai-coach.ts, red-flags.ts and programs.ts)') +
    '/** The AI coach wording and word lists, as the server uses them. Still marked "needs clinical review" in health-content. */\n' +
    `export const coachContent = ${JSON.stringify(serverContent(), null, 2)} as const\n`
  return files
}

/** Names of generated files that are missing, different, or should not be there. Empty means all good. */
export function outOfDate(dir: string = GENERATED_DIR): string[] {
  const wanted = generatedFiles()
  const stale = Object.entries(wanted)
    .filter(([name, text]) => !existsSync(dir + name) || readFileSync(dir + name, 'utf8') !== text)
    .map(([name]) => name)
  const extra = existsSync(dir) ? readdirSync(dir).filter((name) => !(name in wanted)) : []
  return [...stale, ...extra]
}

function main() {
  const check = process.argv.includes('--check')
  const stale = outOfDate()
  if (check) {
    if (stale.length > 0) {
      console.error(`Out of date in supabase/functions/_shared/generated/: ${stale.join(', ')}\nRun: npm run content:sync`)
      process.exit(1)
    }
    console.log('The server copies of the AI coach rules are up to date.')
    return
  }
  mkdirSync(GENERATED_DIR, { recursive: true })
  const files = generatedFiles()
  for (const [name, text] of Object.entries(files)) writeFileSync(GENERATED_DIR + name, text)
  const extra = readdirSync(GENERATED_DIR).filter((name) => !(name in files))
  if (extra.length > 0) console.warn(`Not made by this script, please delete: ${extra.join(', ')}`)
  console.log(`Wrote ${Object.keys(files).length} files to supabase/functions/_shared/generated/`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
