// @vitest-environment node
/**
 * Wording tests. They keep the app ready for other languages.
 *
 *  1. Every piece of text a screen asks for exists in the English files.
 *  2. Nothing in the English files is left over and unused.
 *  3. No English is typed straight into a screen. It all comes from src/locales
 *     (screen text) or health-content (health text).
 *  4. The English files are tidy: no empty text, and "one / many" wording comes in pairs.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import enAU from '../src/locales/en-AU/index.ts'

const ROOT = join(import.meta.dirname, '..')
const SRC = join(ROOT, 'src')

// ---- The English files, flattened to "today.title" style keys ----------------

function flatten(value: unknown, prefix: string, out: Map<string, unknown>): Map<string, unknown> {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) flatten(child, prefix ? `${prefix}.${key}` : key, out)
  } else {
    out.set(prefix, value)
  }
  return out
}

const TEXT = flatten(enAU, '', new Map())
const KEYS = [...TEXT.keys()]
const NAMESPACES = new Set(Object.keys(enAU))
const PLURAL = /_(zero|one|two|few|many|other)$/
/** "progress.streakDays_one" and "progress.streakDays_other" are both asked for as "progress.streakDays". */
const BASE_KEYS = new Set(KEYS.map((k) => k.replace(PLURAL, '')))

// ---- Reading the code ------------------------------------------------------------

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'locales' ? [] : sourceFiles(path)
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : []
  })
}

const FILES = sourceFiles(SRC).map((path) => ({
  path: relative(ROOT, path),
  source: ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS),
}))

const looksLikeKey = (text: string) => /^[a-z][A-Za-z]*(\.[A-Za-z0-9_]+)+$/.test(text) && NAMESPACES.has(text.split('.')[0]!)
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

interface Asked {
  where: string
  /** A whole key, such as "today.title". */
  key?: string
  /** A key with gaps, such as "body.measure.<something>", as a pattern. */
  pattern?: RegExp
  shown: string
}

function where(file: { path: string; source: ts.SourceFile }, node: ts.Node): string {
  const { line } = file.source.getLineAndCharacterOfPosition(node.getStart())
  return `${file.path}:${line + 1}`
}

/** Every key the code asks for: t('a.b'), t(`a.${x}`), and keys kept in lists such as { label: 'nav.today' }. */
function askedFor(): Asked[] {
  const asked: Asked[] = []
  for (const file of FILES) {
    const visit = (node: ts.Node) => {
      if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && !ts.isImportDeclaration(node.parent) && looksLikeKey(node.text)) {
        asked.push({ where: where(file, node), key: node.text, shown: node.text })
      } else if (ts.isTemplateExpression(node) && /^[a-z][A-Za-z]*\./.test(node.head.text) && NAMESPACES.has(node.head.text.split('.')[0]!)) {
        const pattern = new RegExp(`^${escape(node.head.text)}${node.templateSpans.map((span) => `.+${escape(span.literal.text)}`).join('')}$`)
        asked.push({ where: where(file, node), pattern, shown: node.getText() })
      }
      ts.forEachChild(node, visit)
    }
    visit(file.source)
  }
  return asked
}

const ASKED = askedFor()

/**
 * Text written ahead of time for privacy switches whose screens arrive later:
 * Phase 2 (coach) and Phase 3 (company totals, social feed, leaderboards).
 * Take a line off this list as soon as a screen uses it.
 */
const WRITTEN_AHEAD = [
  'consent.coach_activity.text',
  'consent.coach_body.text',
  'consent.fleet_link.text',
  'consent.social_feed.text',
  'consent.leaderboard.text',
]

describe('Screen text', () => {
  it('finds plenty of text keys in the code (so this test is really looking)', () => {
    expect(ASKED.length).toBeGreaterThan(300)
    expect(KEYS.length).toBeGreaterThan(300)
  })

  it('exists in the English files for every key the code asks for', () => {
    const missing = ASKED.filter((a) => {
      if (a.pattern) return !KEYS.some((k) => a.pattern!.test(k) || a.pattern!.test(k.replace(PLURAL, '')))
      const key = a.key!
      // A whole key, a "one / many" key, or the start of a group of keys (used to build longer keys).
      return !BASE_KEYS.has(key) && !KEYS.some((k) => k.startsWith(`${key}.`))
    }).map((a) => `${a.where}  ${a.shown}`)
    expect(missing).toEqual([])
  })

  it('has nothing left over that no screen uses', () => {
    const wholeKeys = new Set(ASKED.filter((a) => a.key).map((a) => a.key!))
    const patterns = ASKED.filter((a) => a.pattern).map((a) => a.pattern!)
    const unused = KEYS.filter((k) => {
      const base = k.replace(PLURAL, '')
      if (wholeKeys.has(base) || wholeKeys.has(k)) return false
      if (patterns.some((p) => p.test(base) || p.test(k))) return false
      // Keys under a group that the code names as a whole, such as 'body.short'.
      return ![...wholeKeys].some((w) => base.startsWith(`${w}.`))
    })
    // The only leftovers allowed are the ones written ahead for later phases.
    // If a screen starts using one, this fails until the line is taken off the list above.
    expect(unused.sort()).toEqual([...WRITTEN_AHEAD].sort())
  })
})

// ---- No English typed straight into a screen -----------------------------------

const HAS_LETTERS = /\p{L}/u

/**
 * Attributes that hold settings, never words a driver reads or hears.
 * Every other attribute is treated as wording, so a new one is checked without anyone remembering to list it.
 */
const SETTINGS = new Set([
  'className', 'id', 'key', 'name', 'type', 'role', 'variant', 'size', 'light', 'shift', 'to', 'back', 'path', 'href', 'src', 'rel', 'target', 'htmlFor', 'lang', 'dir',
  'inputMode', 'enterKeyHint', 'autoComplete', 'autoCapitalize', 'autoCorrect',
  'fill', 'stroke', 'strokeLinecap', 'strokeLinejoin', 'textAnchor', 'dominantBaseline', 'viewBox', 'd', 'points', 'transform', 'preserveAspectRatio', 'xmlns',
])
/** aria- attributes that are spoken aloud. The other aria- attributes are settings (ids, on/off, and so on). */
const SPOKEN_ARIA = new Set(['aria-label', 'aria-description', 'aria-roledescription', 'aria-valuetext', 'aria-placeholder'])
const isSetting = (name: string) => SETTINGS.has(name) || name.startsWith('data-') || (name.startsWith('aria-') && !SPOKEN_ARIA.has(name))

/** Names that, inside a list such as { label: … }, hold wording. */
const WORDING_NAMES = new Set(['label', 'title', 'text', 'hint', 'subtitle', 'placeholder', 'message', 'heading', 'description', 'unit'])

/** The plain strings that would end up on screen from an expression such as {open ? 'Yes' : 'No'}. */
function shownStrings(node: ts.Expression): string[] {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text]
  if (ts.isTemplateExpression(node)) return [node.head.text, ...node.templateSpans.flatMap((span) => [span.literal.text, ...shownStrings(span.expression)])]
  if (ts.isParenthesizedExpression(node)) return shownStrings(node.expression)
  if (ts.isConditionalExpression(node)) return [...shownStrings(node.whenTrue), ...shownStrings(node.whenFalse)]
  if (ts.isBinaryExpression(node)) {
    const operator = node.operatorToken.kind
    if (operator === ts.SyntaxKind.AmpersandAmpersandToken) return shownStrings(node.right)
    if (operator === ts.SyntaxKind.PlusToken || operator === ts.SyntaxKind.QuestionQuestionToken || operator === ts.SyntaxKind.BarBarToken) return [...shownStrings(node.left), ...shownStrings(node.right)]
  }
  return []
}

/**
 * Files that hold English on purpose. Each one needs its own translation when a language is added
 * (the README lists them under "Adding another language").
 */
const ENGLISH_ON_PURPOSE: Record<string, string> = {
  'src/data/demo.ts': 'Made-up sample data for the demo driver.',
  'src/data/fake-backend.ts': 'A pretend server used by the tests.',
  'src/domain/ai-payload.ts': 'The exact words sent to the AI service. The driver is shown them word for word.',
}

/** A capital-letter word followed by another word: "File saved", "Call your GP". */
const SENTENCE = /(?<!\p{L})\p{Lu}[\p{Ll}'’]+[ ,:]+\p{L}{2,}/u

/** Messages only a programmer sees (errors and the console) do not need translating. */
function forProgrammersOnly(node: ts.Node): boolean {
  for (let up: ts.Node | undefined = node.parent; up; up = up.parent) {
    if (ts.isNewExpression(up) && /Error$/.test(up.expression.getText())) return true
    if (ts.isCallExpression(up) && /^console\./.test(up.expression.getText())) return true
  }
  return false
}

describe('Other languages', () => {
  it('can be added, because no English is typed straight into a screen', () => {
    const found: string[] = []
    for (const file of FILES.filter((f) => f.path.endsWith('.tsx'))) {
      const visit = (node: ts.Node) => {
        if (ts.isJsxText(node)) {
          if (HAS_LETTERS.test(node.text)) found.push(`${where(file, node)}  "${node.text.trim()}"`)
        } else if (ts.isJsxAttribute(node)) {
          const name = node.name.getText()
          if (!isSetting(name) && node.initializer) {
            const strings = ts.isStringLiteral(node.initializer) ? [node.initializer.text] : ts.isJsxExpression(node.initializer) && node.initializer.expression ? shownStrings(node.initializer.expression) : []
            for (const text of strings) if (HAS_LETTERS.test(text) && !looksLikeKey(text)) found.push(`${where(file, node)}  ${name}="${text}"`)
          }
        } else if (ts.isJsxExpression(node) && node.expression && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) {
          for (const text of shownStrings(node.expression)) if (HAS_LETTERS.test(text)) found.push(`${where(file, node)}  {"${text}"}`)
        }
        ts.forEachChild(node, visit)
      }
      visit(file.source)
    }
    expect(found).toEqual([])
  })

  it('can be added, because no sentences are typed into the code behind the screens', () => {
    const found: string[] = []
    for (const file of FILES.filter((f) => !(f.path in ENGLISH_ON_PURPOSE))) {
      const visit = (node: ts.Node) => {
        // Sentences anywhere in the code.
        const chunks = ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) ? [node.text] : ts.isTemplateExpression(node) ? [node.head.text, ...node.templateSpans.map((span) => span.literal.text)] : []
        for (const text of chunks) if (SENTENCE.test(text) && !forProgrammersOnly(node)) found.push(`${where(file, node)}  "${text}"`)
        // Single words in lists, such as { label: 'Today' } instead of { label: 'nav.today' }.
        if (ts.isPropertyAssignment(node) && WORDING_NAMES.has(node.name.getText()) && (ts.isStringLiteral(node.initializer) || ts.isNoSubstitutionTemplateLiteral(node.initializer))) {
          const text = node.initializer.text
          if (HAS_LETTERS.test(text) && !looksLikeKey(text) && !SENTENCE.test(text)) found.push(`${where(file, node)}  ${node.name.getText()}: "${text}"`)
        }
        ts.forEachChild(node, visit)
      }
      visit(file.source)
    }
    expect(found).toEqual([])
  })

  it('keeps its list of English-on-purpose files up to date', () => {
    const paths = new Set(FILES.map((f) => f.path))
    expect(Object.keys(ENGLISH_ON_PURPOSE).filter((path) => !paths.has(path))).toEqual([])
  })
})

// ---- Tidy English files -----------------------------------------------------------

describe('The English files', () => {
  it('have real text for every key', () => {
    const bad = KEYS.filter((k) => typeof TEXT.get(k) !== 'string' || (TEXT.get(k) as string).trim() === '')
    expect(bad).toEqual([])
  })

  it('give both the "one" and the "many" wording wherever a number is shown', () => {
    const lonely = KEYS.filter((k) => PLURAL.test(k)).filter((k) => {
      const base = k.replace(PLURAL, '')
      return !TEXT.has(`${base}_one`) || !TEXT.has(`${base}_other`)
    })
    expect(lonely).toEqual([])
  })

  it('only use the fill-in words the app knows about', () => {
    // {{name}} style gaps must be plain words: a typo such as {{ name }} or {name} would show on screen.
    const odd = KEYS.filter((k) => {
      const text = String(TEXT.get(k))
      const withoutGaps = text.replace(/\{\{[A-Za-z]+\}\}/g, '')
      return withoutGaps.includes('{') || withoutGaps.includes('}')
    })
    expect(odd).toEqual([])
  })
})
