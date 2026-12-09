// @vitest-environment node
/**
 * The server's copies of the AI coach rules must match the originals.
 * If this fails, run: npm run content:sync
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { content } from '../../health-content/index.ts'
import { GENERATED_DIR, outOfDate } from '../../scripts/sync-generated.ts'
import * as appPayload from '../../src/domain/ai-payload.ts'
import * as appScreen from '../../src/domain/screen.ts'
import * as serverPayload from '../../supabase/functions/_shared/generated/ai-payload.ts'
import { coachContent } from '../../supabase/functions/_shared/generated/content.ts'
import * as serverScreen from '../../supabase/functions/_shared/generated/screen.ts'

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

describe('the server copies of the AI coach rules', () => {
  it('are up to date (if not, run: npm run content:sync)', () => {
    expect(outOfDate()).toEqual([])
  })

  it('are the same code as the app uses', () => {
    expect(Object.keys(serverPayload).sort()).toEqual(Object.keys(appPayload).sort())
    expect(Object.keys(serverScreen).sort()).toEqual(Object.keys(appScreen).sort())
    expect(readFileSync(`${GENERATED_DIR}ai-payload.ts`, 'utf8')).toContain(read('src/domain/ai-payload.ts'))
    expect(readFileSync(`${GENERATED_DIR}screen.ts`, 'utf8')).toContain(read('src/domain/screen.ts'))
  })

  it('carry the same wording, word lists and limits as health-content', () => {
    expect(coachContent.systemPrompt).toBe(content.aiCoach.systemPrompt)
    expect(coachContent.version).toBe(content.aiCoach.version)
    expect(coachContent.limits).toEqual(content.aiCoach.limits)
    expect(coachContent.screen.emergency).toEqual(content.redFlags.emergency.phrases)
    expect(coachContent.screen.mentalHealth).toEqual(content.redFlags.mentalHealth.phrases)
    expect(coachContent.screen.medicine).toEqual(content.redFlags.medicine.phrases)
    expect(coachContent.replyMustNotMatch).toEqual(content.redFlags.replyMustNotMatch)
    expect(Object.keys(coachContent.programNames)).toEqual(content.programs.items.map((p) => p.id))
  })

  it('hold nothing but the AI coach rules (no other health content, no keys)', () => {
    expect(Object.keys(coachContent).sort()).toEqual(['limits', 'programNames', 'replyMustNotMatch', 'screen', 'systemPrompt', 'version'])
  })
})

describe('the server function\'s settings', () => {
  const deno = JSON.parse(read('supabase/functions/ai-coach/deno.json')) as { imports: Record<string, string> }
  const pkg = JSON.parse(read('package.json')) as { dependencies: Record<string, string>; devDependencies: Record<string, string> }

  it('uses the same version of the AI company\'s code library that the tests check against', () => {
    expect(deno.imports['@anthropic-ai/sdk']).toBe(`npm:@anthropic-ai/sdk@${pkg.devDependencies['@anthropic-ai/sdk']}`)
  })

  it('uses a version of the database library the app also works with', () => {
    const wanted = pkg.dependencies['@supabase/supabase-js']!.replace(/^[\^~]/, '')
    expect(deno.imports['@supabase/supabase-js']).toBe(`npm:@supabase/supabase-js@${wanted}`)
  })

  it('reads the AI key from a setting, never from the code', () => {
    const entry = read('supabase/functions/ai-coach/index.ts')
    expect(entry).toContain("Deno.env.get('ANTHROPIC_API_KEY')")
    for (const file of ['supabase/functions/ai-coach/index.ts', 'supabase/functions/_shared/ai-coach.ts', 'supabase/functions/_shared/ai-coach-store.ts']) {
      expect(read(file), file).not.toMatch(/sk-ant-|sb_secret_|eyJhbGciOi/)
    }
  })

  it('only signed-in people can reach the function at all', () => {
    expect(read('supabase/config.toml')).toMatch(/\[functions\.ai-coach\]\s*(#[^\n]*\n)*\s*verify_jwt = true/)
  })
})
