// @vitest-environment node
/**
 * Keeps the clinician review sheet (REVIEW.md) in step with the content.
 *
 * If the first test fails after you changed some content, nothing is broken.
 * The sheet just needs to be made again. Run:
 *
 *   npm run review-doc
 */
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { cell, firstMatchRanges, notePoints, rangeWords, renderReviewDoc, REVIEW_FILE } from '../scripts/build-review-doc.ts'
import { content, type Content } from './index.ts'
import { listText } from './localise.ts'
import { contentFingerprint, type Source } from './schema.ts'
import { S } from './sources.ts'

const PROJECT_ROOT = fileURLToPath(new URL('../', import.meta.url))
const fresh = renderReviewDoc()
const files = Object.values(content)

/** Says where two versions of the sheet first differ, in words a non-developer can act on. */
function firstDifference(onDisk: string, expected: string): string {
  const have = onDisk.split('\n')
  const want = expected.split('\n')
  const found = want.findIndex((line, i) => line !== have[i])
  const at = found === -1 ? want.length : found
  const show = (line: string | undefined) => (line === undefined ? '(nothing)' : line.length > 160 ? `${line.slice(0, 160)}…` : line)
  return `First difference is at line ${at + 1}.\n  REVIEW.md says:  ${show(have[at])}\n  It should say:   ${show(want[at])}`
}

describe('The clinician review sheet (REVIEW.md)', () => {
  it('is up to date with the content (if this fails, run: npm run review-doc)', () => {
    if (!existsSync(REVIEW_FILE)) throw new Error('health-content/REVIEW.md is missing. Run: npm run review-doc')
    const onDisk = readFileSync(REVIEW_FILE, 'utf8').replace(/\r\n/g, '\n')
    if (onDisk !== fresh) {
      throw new Error(`health-content/REVIEW.md is out of date. Run: npm run review-doc\n${firstDifference(onDisk, fresh)}`)
    }
  })

  it('comes out the same every time, with no "made on" date', () => {
    expect(renderReviewDoc()).toBe(fresh)
  })

  it('has a section for every content file, naming the real file and its status', () => {
    const sectionHeadings = fresh.split('\n').filter((line) => /^## \d+\. /.test(line))
    expect(sectionHeadings).toHaveLength(files.length)
    for (const file of files) {
      expect(sectionHeadings.filter((h) => h.endsWith(`. ${file.meta.title}`)), file.meta.id).toHaveLength(1)
      expect(fresh, file.meta.id).toContain(`**Used for:** ${file.meta.usedFor}`)
      expect(fresh, file.meta.id).toContain(`**Fingerprint:** \`${contentFingerprint(file)}\``)
    }
    const paths = [...fresh.matchAll(/^- \*\*File:\*\* `([^`]+)`$/gm)].map((m) => m[1]!)
    expect(paths).toHaveLength(files.length)
    expect(new Set(paths).size).toBe(files.length)
    for (const path of paths) expect(existsSync(PROJECT_ROOT + path), path).toBe(true)
    const reviewed = files.filter((file) => (file.meta.review as string) === 'clinically-reviewed').length
    expect(fresh).toContain(`${reviewed} of ${files.length} sections are marked "Clinically reviewed". ${files.length - reviewed} still need clinical review.`)
  })

  it('shows every piece of wording a driver can see', () => {
    // Every sentence or name in the content must be on the sheet. Short codes used behind
    // the scenes (ids, phone numbers to dial, picture names) start in lower case or with a
    // digit and are skipped here.
    const missing: string[] = []
    for (const file of files) {
      for (const [address, text] of Object.entries(listText(file.meta.id, file))) {
        const isWording = text.includes(' ') || /^[A-Z]/.test(text)
        if (isWording && !fresh.includes(text) && !fresh.includes(cell(text))) missing.push(address)
      }
    }
    expect(missing).toEqual([])
  })

  it('shows every review note, and gathers the labelled ones into one list of questions', () => {
    let questions = 0
    for (const file of files) {
      for (const point of notePoints(file.meta.reviewNote)) {
        expect(fresh, file.meta.id).toContain(point.text)
        if (point.label && /^(PERMISSION|CHECK WORD FOR WORD|DECIDE|CONFLICT|ABOUT TO CHANGE)/.test(point.label)) questions += 1
      }
    }
    expect(questions).toBeGreaterThan(0)
    expect(fresh).toContain(`${questions} points need a decision or a check.`)
    const start = fresh.indexOf('## Questions for the reviewer')
    const end = fresh.indexOf('### Sources that need a second look')
    const rows = fresh.slice(start, end).split('\n').filter((line) => /^\| \d+ \| /.test(line))
    expect(rows).toHaveLength(questions)
  })

  it('lists every source with its link, how it was checked, and the right totals', () => {
    const sources: readonly Source[] = Object.values(S)
    for (const source of sources) {
      expect(fresh, source.title).toContain(source.title)
      if (source.url) expect(fresh, source.title).toContain(`(${source.url})`)
      if (source.note) expect(fresh, source.title).toContain(source.note)
    }
    const count = (check: Source['checked']) => sources.filter((s) => s.checked === check).length
    expect(fresh).toContain(
      `Counting each source once, ${sources.length} sources are used. Opened and read: ${count('opened')}. Search summary only: ${count('search-only')}. Not opened: ${count('not-opened')}. Placeholder: ${count('placeholder')}.`,
    )
    // Anything that was not read in full is in the "second look" list.
    const secondLook = fresh.slice(fresh.indexOf('### Sources that need a second look'), fresh.indexOf('\n## 1. '))
    for (const source of sources) {
      if (source.checked === 'search-only' || source.checked === 'not-opened') expect(secondLook, source.title).toContain(source.title)
    }
  })

  it('still prints something new in a file that has no layout for it yet', () => {
    const withExtra = { ...content, areas: { ...content.areas, brandNewThing: { message: 'A sentence nobody wrote a layout for.', limit: 42 } } } as unknown as Content
    const sheet = renderReviewDoc(withExtra)
    expect(sheet).toContain('#### Other items in this file')
    expect(sheet).toContain('A sentence nobody wrote a layout for.')
    expect(sheet).toContain('**limit:** 42')
    expect(fresh).not.toContain('#### Other items in this file')
  })

  it('changes when the content changes', () => {
    const edited = { ...content, sleep: { ...content.sleep, recommended: 'A changed sentence.' } } as unknown as Content
    expect(renderReviewDoc(edited)).not.toBe(fresh)
    expect(renderReviewDoc(edited)).toContain('> A changed sentence.')
  })
})

describe('Review sheet helpers', () => {
  it('writes number ranges in plain words', () => {
    expect(rangeWords({ from: 180 })).toBe('180 or more')
    expect(rangeWords({ below: 90 })).toBe('under 90')
    expect(rangeWords({ from: 94, below: 102 })).toBe('94 to under 102')
    expect(rangeWords({ from: 140, below: 180 }, { step: 1 })).toBe('140 to 179')
    expect(rangeWords({ from: 25, below: 30 }, { step: 0.1 })).toBe('25 to 29.9')
    expect(rangeWords({ below: 6 }, { step: 1, lowest: 0 })).toBe('0 to 5')
    expect(rangeWords({ from: 5, below: 6 }, { step: 1 })).toBe('5')
    expect(rangeWords({})).toBe('any number')
  })

  it('works out what each band really covers when bands are checked from the top down', () => {
    const { covered, notCovered } = firstMatchRanges([{ from: 180 }, { from: 140 }, { from: 130 }, { below: 90 }, undefined])
    expect(covered).toEqual([[{ from: 180 }], [{ from: 140, below: 180 }], [{ from: 130, below: 140 }], [{ below: 90 }], []])
    expect(notCovered).toEqual([{ from: 90, below: 130 }])
    // A band hidden behind an earlier one is never used.
    expect(firstMatchRanges([{ from: 10 }, { from: 20 }]).covered).toEqual([[{ from: 10 }], []])
    expect(firstMatchRanges([{ from: 10 }, { from: 20 }]).notCovered).toEqual([{ below: 10 }])
  })

  it('reads a review note as one point per line, with an optional label in capitals', () => {
    expect(notePoints('Plain point.\nDECIDE 2 (naps): how long?\n\nABOUT TO CHANGE: a new guideline is coming.\nTIACS is not a crisis line: say so.')).toEqual([
      { label: null, text: 'Plain point.' },
      { label: 'DECIDE 2 (naps)', text: 'how long?' },
      { label: 'ABOUT TO CHANGE', text: 'a new guideline is coming.' },
      { label: null, text: 'TIACS is not a crisis line: say so.' },
    ])
    expect(notePoints(undefined)).toEqual([])
  })

  it('keeps table cells in one piece', () => {
    expect(cell('a|b')).toBe('a\\|b')
    expect(cell('one\ntwo')).toBe('one<br>two')
    expect(cell(12)).toBe('12')
  })
})
