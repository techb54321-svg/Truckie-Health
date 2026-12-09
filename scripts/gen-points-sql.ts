/**
 * Keeps the database's copy of the points rules in step with the app's copy.
 *
 * The rules live in ONE file: src/domain/points-rules.json. The phone reads that file
 * directly. The database needs the same numbers, so this script writes them into a
 * migration (a numbered database change) as the function private.points_rules().
 *
 *   npx tsx scripts/gen-points-sql.ts            write a new migration if the rules changed
 *   npx tsx scripts/gen-points-sql.ts --check    only check; fail if the database copy is out of date
 *
 * A migration that has already been applied must never be edited. So when you change the
 * rules you must also raise "version" in the JSON file; this script then writes a NEW
 * migration next to the old ones. A test (tests/db/points-rules-sync.test.ts) fails if you forget.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

export const RULES_FILE = fileURLToPath(new URL('../src/domain/points-rules.json', import.meta.url))
export const MIGRATIONS_DIR = fileURLToPath(new URL('../supabase/migrations/', import.meta.url))

const FILE_PATTERN = /^(\d{14})_points_rules_v(\d+)\.sql$/
const JSON_MARKER = '$points_rules_json$'

export interface RulesMigration {
  file: string
  version: number
  rules: unknown
}

export function readRules(): { version: number } & Record<string, unknown> {
  const rules = JSON.parse(readFileSync(RULES_FILE, 'utf8')) as Record<string, unknown>
  if (!Number.isInteger(rules.version) || (rules.version as number) < 1) {
    throw new Error('points-rules.json needs a whole-number "version" of 1 or more')
  }
  return rules as { version: number } & Record<string, unknown>
}

/** Every points-rules migration, oldest first, with the rules written inside it. */
export function readRulesMigrations(dir: string = MIGRATIONS_DIR): RulesMigration[] {
  return readdirSync(dir)
    .filter((f) => FILE_PATTERN.test(f))
    .sort()
    .map((file) => {
      const sql = readFileSync(dir + file, 'utf8')
      const parts = sql.split(JSON_MARKER)
      if (parts.length !== 3) throw new Error(`${file}: expected the rules between two ${JSON_MARKER} markers`)
      const version = Number(FILE_PATTERN.exec(file)![2])
      return { file, version, rules: JSON.parse(parts[1]!) as unknown }
    })
}

export function renderMigration(rules: { version: number }): string {
  const json = JSON.stringify(rules, null, 2)
  if (json.includes(JSON_MARKER)) throw new Error('The rules must not contain the marker text')
  return `-- ============================================================================
-- Points rules, version ${rules.version}
-- ============================================================================
-- GENERATED FILE. Do not edit by hand.
-- Made by scripts/gen-points-sql.ts from src/domain/points-rules.json.
--
-- In plain words: this gives the database its own copy of the points rules
-- (how many points each action earns, the daily caps and the streak bonuses),
-- so the database and the phone always use the same numbers. To change the rules,
-- edit the JSON file, raise its "version", and run the script again. It will
-- write a new file like this one. Never change this file after it has been applied.

create or replace function private.points_rules()
returns jsonb
language sql
stable
set search_path = ''
as $points_rules_fn$
  select ${JSON_MARKER}${json}${JSON_MARKER}::jsonb
$points_rules_fn$;

revoke all on function private.points_rules() from public;
`
}

function timestampNow(): string {
  return new Date().toISOString().replace(/\D/g, '').slice(0, 14)
}

function main(argv: string[]): number {
  const checkOnly = argv.includes('--check')
  const tsFlag = argv.indexOf('--timestamp')
  const timestamp = tsFlag >= 0 ? argv[tsFlag + 1] : undefined
  if (timestamp !== undefined && !/^\d{14}$/.test(timestamp)) {
    console.error('--timestamp needs 14 digits, like 20261209000300')
    return 1
  }

  const rules = readRules()
  const migrations = readRulesMigrations()
  const latest = migrations[migrations.length - 1]

  if (latest && isDeepStrictEqual(latest.rules, rules)) {
    console.log(`Points rules are up to date (${latest.file}).`)
    return 0
  }
  if (checkOnly) {
    console.error('The database copy of the points rules is out of date. Run: npx tsx scripts/gen-points-sql.ts')
    return 1
  }
  if (latest && rules.version <= latest.version) {
    console.error(
      `The rules changed but "version" is still ${rules.version}. ` +
        `Raise it to ${latest.version + 1} in src/domain/points-rules.json, then run this again. ` +
        `(Applied migrations are never edited, so a change needs a new version.)`,
    )
    return 1
  }
  const stamp = timestamp ?? timestampNow()
  const lastFile = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort().pop()
  if (latest && lastFile && `${stamp}_` <= lastFile.slice(0, 15)) {
    console.error(`The new file must sort after ${lastFile}. Check the clock, or pass a later --timestamp.`)
    return 1
  }
  const file = `${stamp}_points_rules_v${rules.version}.sql`
  writeFileSync(MIGRATIONS_DIR + file, renderMigration(rules))
  console.log(`Wrote supabase/migrations/${file}`)
  return 0
}

// Only run when called directly (the tests import the helpers above).
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exit(main(process.argv.slice(2)))
}
