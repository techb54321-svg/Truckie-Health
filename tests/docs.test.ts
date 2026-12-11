// @vitest-environment node
/**
 * Keeps the plain-language documents honest.
 *
 * A document that says one thing while the app does another is worse than no document,
 * most of all for AI-DATA.md, which a privacy lawyer will rely on. So:
 *   - the examples in AI-DATA.md are compared with what the code really builds
 *   - the set-up guide must name every setting the two GitHub buttons and the server read
 *   - every link between the documents must lead somewhere
 *   - no key or password may sit in any file (the project's files are public)
 *
 * If one of these fails, the message says which document to update.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { appSettings } from '../app.settings.ts'
import { content } from '../health-content/index.ts'
import { AI_SERVICE, AI_SHIFTS, AI_TIMES, allowedFacts, buildAiRequest, buildDriverContext, type AiConsents } from '../src/domain/ai-payload.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')

const DOCS = ['README.md', 'PLAN.md', 'AI-DATA.md', 'LAUNCH-CHECKLIST.md', 'docs/SETUP.md', 'health-content/README.md']

describe('AI-DATA.md says exactly what the code sends', () => {
  const note = read('AI-DATA.md')
  const limits = content.aiCoach.limits

  /** The example printed under a marker such as <!-- check:context-basic -->. */
  const example = (name: string): string => {
    const found = new RegExp(`<!-- check:${name} -->\\n\`\`\`[a-z]*\\n([\\s\\S]*?)\\n\`\`\``).exec(note)
    if (!found) throw new Error(`AI-DATA.md has lost its "${name}" example. Put it back under the marker <!-- check:${name} -->.`)
    return found[1]!
  }

  // The made-up driver used for the examples. The program name is fixed here, so renaming a
  // real program in health-content does not disturb the note.
  const phone = {
    shift: 'night',
    timeOfDay: 'evening',
    activity: {
      programId: 'kickstart',
      programDay: 5,
      streakDays: 6,
      checkins: { eat: { good: 3, ok: 2, rough: 1 }, sleep: { good: 1, ok: 3, rough: 2 }, mind: { good: 0, ok: 1, rough: 2 } },
      tasksDone: 12,
      habitsTicked: 9,
    },
    body: { bloodPressure: { systolic: 138, diastolic: 86, daysAgo: 3 }, waistCm: { value: 104, daysAgo: 10 }, weightKg: { value: 98.4, daysAgo: 2 }, sleepHoursAverage: { value: 6.2 } },
  }
  const told = (switches: Partial<AiConsents>) => buildDriverContext(allowedFacts(phone, { basic: true, activity: false, body: false, ...switches }, ['kickstart'])!, { kickstart: 'Kickstart' })
  const basic = told({})
  /** The lines a switch adds on top of the basic ones. */
  const added = (switches: Partial<AiConsents>) => told(switches).slice(basic.length + 1)

  it('shows the real "nothing extra switched on" example', () => {
    expect(example('context-basic'), 'AI-DATA.md section 2: the example no longer matches what the code sends. Update the note.').toBe(basic)
  })

  it('shows the real lines added by the "activity" switch', () => {
    expect(example('context-activity'), 'AI-DATA.md section 3: the example no longer matches what the code sends. Update the note.').toBe(added({ activity: true }))
  })

  it('shows the real lines added by the "body check numbers" switch', () => {
    expect(example('context-body'), 'AI-DATA.md section 4: the example no longer matches what the code sends. Update the note.').toBe(added({ body: true }))
  })

  it('shows the whole request, with nothing left out and nothing extra', () => {
    const standingInstructions = '(our standing instructions)'
    const { betas, ...body } = buildAiRequest({
      model: AI_SERVICE.defaultModel,
      maxTokens: AI_SERVICE.maxTokens,
      systemPrompt: standingInstructions,
      context: basic,
      history: [
        { role: 'user', text: "What's a good feed at a roadhouse?" },
        { role: 'assistant', text: 'Go for something grilled with salad.' },
      ],
      message: 'And for breakfast?',
      maxMessageChars: limits.maxMessageChars,
      historyMessages: limits.historyMessages,
    })
    expect(JSON.parse(example('request')), 'AI-DATA.md section 6: the request shown is not the request the code builds. Update the note, and the consent wording if what is sent has changed.').toEqual(body)
    // The one setting that travels as a label on the request, not inside it.
    expect(betas).toEqual([AI_SERVICE.fallbackSwitch])
    expect(note).toContain(`anthropic-beta: ${AI_SERVICE.fallbackSwitch}`)
  })

  it('explains every setting in the request', () => {
    const { betas: _label, ...body } = buildAiRequest({ model: 'm', maxTokens: 1, systemPrompt: '', context: '', history: [], message: 'x', maxMessageChars: 1, historyMessages: 1 })
    for (const setting of Object.keys(body).filter((key) => key !== 'system' && key !== 'messages')) {
      expect(note, `AI-DATA.md section 6 does not explain the setting "${setting}"`).toContain(`| \`${setting}\` |`)
    }
    expect(note).toContain(`| \`model\` | \`${AI_SERVICE.defaultModel}\` |`)
    expect(note).toContain(`| \`max_tokens\` | \`${AI_SERVICE.maxTokens}\` |`)
    expect(note).toContain(`effort \`${AI_SERVICE.effort}\``)
    expect(note).toContain(`| \`fallbacks\` | \`${AI_SERVICE.fallbacks}\` |`)
  })

  it('gives the same limits as the code', () => {
    const hint = 'AI-DATA.md gives a limit that the code no longer uses. Update the numbers in the note.'
    expect(note, hint).toContain(`Cut off at ${limits.maxMessageChars} letters.`)
    expect(note, hint).toContain(`Up to the last ${limits.historyMessages} messages`)
    expect(note, hint).toContain(`fewer than ${limits.maxMessagesPerDay} messages that day`)
    expect(note, hint).toContain(`${limits.maxMessagesPerDay} messages a day`)
    expect(note, hint).toContain(`(${limits.maxMessageChars} letters, ${limits.historyMessages} messages, ${limits.maxMessagesPerDay} a day)`)
  })

  it('lists every shift type and time of day the AI can be told', () => {
    const line = (text: string, start: string) => text.split('\n').find((l) => l.startsWith(start))!.slice(start.length)
    for (const shift of AI_SHIFTS) {
      const words = line(buildDriverContext({ shift, timeOfDay: 'morning' }), '- Shift today: ')
      expect(note, `AI-DATA.md section 2 does not list the shift type "${words}"`).toContain(words)
    }
    for (const timeOfDay of AI_TIMES) {
      const words = line(buildDriverContext({ shift: 'day', timeOfDay }), '- Time of day for the driver: ')
      expect(note, `AI-DATA.md section 2 does not list the time of day "${words}"`).toContain(words)
    }
  })

  it('quotes the two extra switches by the names the driver sees', () => {
    expect(note).toContain(`"${read('src/locales/en-AU/consent.json').match(/"ai_activity": \{\s*"label": "([^"]+)"/)![1]}"`)
    expect(note).toContain(`"${read('src/locales/en-AU/consent.json').match(/"ai_body": \{\s*"label": "([^"]+)"/)![1]}"`)
  })
})

describe('The app tells the driver the same thing', () => {
  const words = (file: string) => JSON.parse(read(`src/locales/en-AU/${file}.json`)) as Record<string, unknown>
  const at = (tree: unknown, path: string) => path.split('.').reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], tree) as string

  it('says "outside Australia" everywhere the AI coach can be switched on', () => {
    // The switch itself (shown under Privacy and under "What the AI is told"), and the two fuller explanations.
    expect(at(words('consent'), 'ai_basic.text')).toContain('outside Australia')
    expect(at(words('coach'), 'ai.whereText')).toContain('outside Australia')
    expect(at(words('aiData'), 'whereText')).toContain('outside Australia')
  })

  it('names the AI company wherever it explains where a message goes', () => {
    expect(at(words('coach'), 'ai.whereText')).toContain('Anthropic')
    expect(at(words('aiData'), 'whereText')).toContain('Anthropic')
  })
})

describe('The set-up guide matches the two GitHub buttons', () => {
  const guide = read('docs/SETUP.md')
  const publish = read('.github/workflows/ci.yml')
  const setUp = read('.github/workflows/server-setup.yml')
  const named = (text: string, pattern: RegExp) => [...new Set([...text.matchAll(pattern)].map((m) => m[1]!))].sort()

  it('calls the buttons by the names GitHub shows', () => {
    for (const workflow of [publish, setUp]) {
      const name = /^name: (.+)$/m.exec(workflow)![1]!
      expect(guide, `docs/SETUP.md never mentions the "${name}" button`).toContain(`**${name}**`)
    }
  })

  it('names every secret and variable they read', () => {
    // An optional override that only a developer needs. The address is normally worked out from PROJECT_REF.
    const optional = ['VITE_SUPABASE_URL']
    const secrets = named(publish + setUp, /secrets\.([A-Z_]+)/g)
    const variables = named(publish + setUp, /vars\.([A-Z_]+)/g).filter((name) => !optional.includes(name))
    expect(secrets).toEqual(['ANTHROPIC_API_KEY', 'DEMO_ACCESS_CODE', 'SUPABASE_ACCESS_TOKEN', 'SUPABASE_DB_PASSWORD'])
    expect(variables).toEqual(['PROJECT_REF', 'VITE_SUPABASE_PUBLISHABLE_KEY'])
    for (const name of [...secrets, ...variables]) expect(guide, `docs/SETUP.md does not say how to add ${name}`).toContain(`| \`${name}\` |`)
  })

  it('names every setting the AI coach function reads on the server', () => {
    const settings = named(read('supabase/functions/ai-coach/index.ts'), /Deno\.env\.get\('([A-Z_]+)'\)/g).filter((name) => !name.startsWith('SUPABASE_'))
    expect(settings).toEqual(['AI_COACH_MODEL', 'ALLOWED_ORIGINS', 'ANTHROPIC_API_KEY'])
    for (const name of settings) expect(guide, `docs/SETUP.md does not mention the server setting ${name}`).toContain(`\`${name}\``)
  })

  it('never asks for a secret key to be put where the public can read it', () => {
    // Only these two ever go on the public "Variables" tab.
    const variablesTab = guide.slice(guide.indexOf('**On the Variables tab,**'), guide.indexOf('**On the Secrets tab,**'))
    expect(variablesTab).toContain('PROJECT_REF')
    for (const secret of ['SUPABASE_ACCESS_TOKEN', 'SUPABASE_DB_PASSWORD', 'ANTHROPIC_API_KEY', 'DEMO_ACCESS_CODE']) expect(variablesTab).not.toContain(secret)
  })
})

describe('The documents', () => {
  /** The address GitHub gives a heading, so a link such as (#part-2-security) can be checked. */
  const anchor = (heading: string) =>
    heading
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '')
      .replace(/\s/g, '-')

  it.each(DOCS)('%s: every link leads somewhere', (doc) => {
    const text = read(doc)
    const headings = new Set([...text.matchAll(/^#{1,6} (.+)$/gm)].map((m) => anchor(m[1]!)))
    const broken: string[] = []
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|mailto:)/.test(target!)) continue
      const [file, hash] = target!.split('#') as [string, string | undefined]
      if (file === '') {
        if (!headings.has(hash ?? '')) broken.push(target!)
        continue
      }
      const path = join(dirname(join(ROOT, doc)), file)
      if (!existsSync(path)) broken.push(target!)
      else if (hash && path.endsWith('.md')) {
        const there = new Set([...readFileSync(path, 'utf8').matchAll(/^#{1,6} (.+)$/gm)].map((m) => anchor(m[1]!)))
        if (!there.has(hash)) broken.push(target!)
      }
    }
    expect(broken, `${doc} has links that lead nowhere`).toEqual([])
  })

  it('the README lists what is left for later, as asked', () => {
    const later = read('README.md').split('## Later, not built')[1] ?? ''
    for (const item of ['wearables', 'voice mode', 'health check stations', 'app store versions']) expect(later).toContain(item)
  })

  it('the README tells a translator about the files that hold English on purpose', () => {
    // The same files that tests/wording.test.ts lets through (leaving out the pretend server used only by tests).
    const section = read('README.md').split('## Adding another language')[1]!.split('\n## ')[0]!
    for (const file of ['src/data/demo.ts', 'src/domain/ai-payload.ts']) expect(section).toContain(file)
  })

  it('point to the settings that really exist', () => {
    const everything = DOCS.map(read).join('\n')
    // Switches the documents tell the reader to change.
    expect(everything).toContain('`ausdriskInApp`')
    expect(appSettings.features).toHaveProperty('ausdriskInApp')
    expect(everything).toContain('`demoBuild`')
    expect(appSettings).toHaveProperty('demoBuild')
    expect(everything).toContain('`askAgainAfterMinutes`')
    expect(appSettings.parkedCheck).toHaveProperty('askAgainAfterMinutes')
    expect(read('supabase/config.toml')).toMatch(/^enable_confirmations = (true|false)$/m)
    // The checklist quotes the number of minutes. Keep it true.
    expect(read('LAUNCH-CHECKLIST.md')).toContain(`again after ${appSettings.parkedCheck.askAgainAfterMinutes} minutes away`)
    expect(read('README.md')).toContain(`again after ${appSettings.parkedCheck.askAgainAfterMinutes} minutes away`)
  })
})

describe('The launch checklist keeps up with the review sheet and the map', () => {
  const checklist = read('LAUNCH-CHECKLIST.md')
  const sheet = read('health-content/REVIEW.md')

  it('counts the sections and the questions the way the review sheet does', () => {
    const files = Object.values(content)
    const reviewed = files.filter((file) => (file.meta.review as string) === 'clinically-reviewed').length
    const questions = /(\d+) points need a decision or a check\./.exec(sheet)![1]!
    const hint = 'LAUNCH-CHECKLIST.md gives an old count of review sections or questions. Update the short list at the top and item 5.'
    expect(checklist, hint).toContain(`review all ${files.length} sections and answer the ${questions} questions`)
    expect(checklist, hint).toContain(`${reviewed} of ${files.length} sections are marked "clinically reviewed"`)
  })

  it('points at review sheet sections by their real numbers', () => {
    const heading = (number: string | number, title: string) => `\n## ${number}. ${title}\n`
    // The table in item 6 names each section in its last column, as "14. 5-minute routines".
    const table = checklist.split('### 6. Placeholder content')[1]!.split('\n### ')[0]!
    const named = table
      .split('\n')
      .filter((line) => line.startsWith('| '))
      .flatMap((line) => line.split('|').at(-2)!.split('<br>'))
      .map((cellText) => /^(\d+)\. (.+)$/.exec(cellText.trim()))
      .filter((found) => found !== null)
    expect(named.length).toBeGreaterThan(8)
    for (const [, number, title] of named) {
      expect(sheet, `LAUNCH-CHECKLIST.md item 6 points at review sheet section "${number}. ${title}", which is not there. Section numbers move when a section is added.`).toContain(heading(number!, title!))
    }
    // Elsewhere the documents say "section 7 of the review sheet" and the like. These are the sections they mean.
    // If one has moved, fix the numbers in LAUNCH-CHECKLIST.md and AI-DATA.md, then this list.
    const meant: Record<number, string> = {
      1: 'Safety messages and support lines',
      2: 'Red-flag words for the coach chats',
      3: 'Blood pressure lights',
      7: 'AUSDRISK diabetes risk questions and scoring',
      8: 'AI coach rules',
      11: 'Shift tips: meal timing and sleep',
      14: '5-minute routines',
      15: 'Drawings for the 5-minute routines',
      16: 'Guided stretch (pit stop)',
    }
    for (const [number, title] of Object.entries(meant)) expect(sheet, `The review sheet's section ${number} is no longer "${title}".`).toContain(heading(number, title))
  })

  it('gives the real size of the map and the lap', () => {
    const stops = (JSON.parse(read('public/map/stops.json')) as { built: string; stops: { kind: string }[] })
    const lap = JSON.parse(read('public/map/lap.json')) as { km: number; towns: unknown[] }
    const count = (kind: string) => stops.stops.filter((stop) => stop.kind === kind).length.toLocaleString('en-AU')
    const [year, month, day] = stops.built.split('-').map(Number) as [number, number, number]
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    const made = `${day} ${months[month - 1]} ${year}`
    const hint = 'The map has been made again, so LAUNCH-CHECKLIST.md (items 27 and 29) gives its old size. Update the numbers there.'
    expect(checklist, hint).toContain(
      `the map made on ${made} has ${stops.stops.length.toLocaleString('en-AU')} places to pull over: ${count('rest')} rest areas, ${count('services')} service centres and ${count('fuel')} fuel stops`,
    )
    expect(checklist, hint).toContain(`The lap is ${lap.km.toLocaleString('en-AU')} km of real highway, worked out from the road data, through ${lap.towns.length} real towns`)
    expect(checklist).toContain(`lists all ${Object.keys(content.routinePictures.items).length}, what each is meant to show`)
  })

  it('names the switches for the new parts, and they exist', () => {
    const switches = [
      'stopsMap',
      'nearMe',
      'onlineStreetDetail',
      'pitStop',
      'lapOfAustralia',
      'animatedRoutines',
      // Added after the evidence review.
      'snoreCheck',
      'gpList',
      'longHaul',
      'evidencePage',
      'phoneCoaching',
      // Added with the new front door.
      'startingCheck',
      'whereYouStand',
      'tiredNow',
      'demoFreshStart',
      // Added with the three lights and the one change.
      'threeRisks',
    ]
    for (const name of switches) {
      expect(appSettings.features, name).toHaveProperty(name)
      expect(checklist, name).toContain(`\`${name}\``)
      expect(read('PLAN.md'), name).toContain(`\`${name}\``)
    }
    expect(appSettings.parkedCheck).toHaveProperty('movingKmh')
    expect(checklist).toContain(`faster than ${appSettings.parkedCheck.movingKmh} km/h`)
    expect(read('PLAN.md')).toContain(`faster than ${appSettings.parkedCheck.movingKmh} km/h`)
    expect(appSettings.lap.kmPerPoint).toBe(1)
    expect(checklist).toContain('1 point is 1 km')
  })
})

describe('Secrets', () => {
  it('no key or password sits in any file (the project is public)', () => {
    const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' })
      .split('\0')
      .filter((file) => file && !/\.(png|ico|woff2?|jpg|jpeg|webp|gif)$/.test(file) && file !== 'package-lock.json')
    const looksLikeAKey = [
      /sk-ant-[A-Za-z0-9_-]{20,}/, // an Anthropic key
      /sb_secret_[A-Za-z0-9_-]{12,}/, // a Supabase secret key
      /sbp_[a-f0-9]{30,}/, // a Supabase access token
      /eyJhbGciOi[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{30,}\.[A-Za-z0-9_-]{20,}/, // a signed token, such as an old-style Supabase key
      /gh[pousr]_[A-Za-z0-9]{30,}/, // a GitHub token
      /postgres(ql)?:\/\/[^\s:@/]+:[^\s@/$<{]{6,}@(?!127\.0\.0\.1|localhost)/, // a database address with its password
    ]
    const found: string[] = []
    for (const file of files) {
      if (!existsSync(join(ROOT, file))) continue
      const text = read(file)
      for (const pattern of looksLikeAKey) if (pattern.test(text)) found.push(`${file}: ${pattern.source.slice(0, 12)}…`)
    }
    expect(found, 'Something that looks like a key is in a file. Remove it, and replace the key at its source, because the files are public.').toEqual([])
  })
})
