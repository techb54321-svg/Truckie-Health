/**
 * Makes the clinician review sheet: health-content/REVIEW.md.
 *
 * The sheet lays out every health number, message, question and tip in the app on one
 * page, with where each came from and how well that source was checked. A clinician can
 * check the content there without reading any code.
 *
 *   npm run review-doc              write REVIEW.md again (do this after ANY change in health-content)
 *   npm run review-doc -- --check   only check; fail if REVIEW.md is out of date
 *
 * The sheet has no "made on" date, so making it twice from the same content gives exactly
 * the same page. A test (health-content/review-doc.test.ts) fails if the content changes
 * and this script has not been run.
 *
 * How it is built: each content file has its own layout below (tables for bands, lists for
 * tips, and so on). Anything in a file that has no layout yet is still printed, plainly, at
 * the end of that file's section, so nothing can be left off the sheet by accident.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { content, type Content, type ContentFileName } from '../health-content/index.ts'
import { ACTIONS, contentFingerprint, matchesRule, type Action, type ContentMeta, type Light, type NumberRule, type Source } from '../health-content/schema.ts'
import { S } from '../health-content/sources.ts'
import { bmi, classifyBp } from '../src/domain/body.ts'

export const REVIEW_FILE = fileURLToPath(new URL('../health-content/REVIEW.md', import.meta.url))

// ---------------------------------------------------------------------------
// Small helpers for writing Markdown (the plain-text format of REVIEW.md)
// ---------------------------------------------------------------------------

type Row = readonly (string | number)[]

/** Makes text safe to put inside a table. */
export function cell(value: string | number): string {
  return String(value).replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>')
}

function table(head: readonly string[], rows: readonly Row[]): string[] {
  return [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`), '']
}

const bullets = (items: readonly string[]): string[] => [...items.map((item) => `- ${item}`), '']
const numbered = (items: readonly string[]): string[] => [...items.map((item, i) => `${i + 1}. ${item}`), '']
const para = (text: string): string[] => [text, '']
/** Words exactly as the driver sees them. */
const shown = (text: string): string[] => [`> ${text.replace(/\n/g, '\n> ')}`, '']

/** Text that must be shown exactly as written (it is boxed, and nothing in it is treated as formatting). */
function boxed(text: string): string[] {
  const fence = text.includes('```') ? '````' : '```'
  return [`${fence}text`, text, fence, '']
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "2026-12-09" becomes "9 December 2026". */
function plainDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  return `${day} ${MONTHS[(month ?? 1) - 1]} ${year}`
}

/** Shows a number without computer rounding noise: 24.900000000000002 becomes 24.9. */
const num = (n: number): string => String(Math.round(n * 100) / 100)

/** The link a heading gets on GitHub and in most Markdown viewers. */
function linkTo(heading: string): string {
  return `#${heading.toLowerCase().replace(/[^a-z0-9 _-]/g, '').replace(/ /g, '-')}`
}

// ---------------------------------------------------------------------------
// Number ranges in plain words
// ---------------------------------------------------------------------------

interface RangeWords {
  /** The smallest step the number can move in. With a step of 1, "140 to under 180" is written "140 to 179". */
  step?: number
  /** The lowest value possible. With a lowest value of 0, "under 6" is written "0 to 5". */
  lowest?: number
}

/** One rule in plain words. "from" is included, "below" is not. */
export function rangeWords(rule: NumberRule, words: RangeWords = {}): string {
  const from = rule.from ?? (rule.below !== undefined ? words.lowest : undefined)
  const { below } = rule
  if (from === undefined && below === undefined) return 'any number'
  if (from === undefined) return `under ${num(below!)}`
  if (below === undefined) return `${num(from)} or more`
  if (words.step === undefined) return `${num(from)} to under ${num(below)}`
  const last = below - words.step
  return last <= from ? num(from) : `${num(from)} to ${num(last)}`
}

/**
 * Bands are checked from the top down and the first one that fits is used. So a band
 * written as "140 or more" really covers 140 to 179 when the band above it starts at 180.
 * This works out the numbers each band really covers, and the numbers no band covers.
 */
export function firstMatchRanges(rules: readonly (NumberRule | undefined)[]): { covered: NumberRule[][]; notCovered: NumberRule[] } {
  const cuts = [...new Set(rules.flatMap((rule) => [rule?.from, rule?.below]).filter((n): n is number => n !== undefined))].sort((a, b) => a - b)
  // Cut the number line into pieces at every boundary.
  const pieces: NumberRule[] = cuts.length === 0 ? [{}] : [{ below: cuts[0] }]
  cuts.forEach((cut, i) => pieces.push(i + 1 < cuts.length ? { from: cut, below: cuts[i + 1] } : { from: cut }))

  const covered = rules.map((): NumberRule[] => [])
  const notCovered: NumberRule[] = []
  for (const piece of pieces) {
    const sample = piece.from ?? (piece.below !== undefined ? piece.below - 1 : 0)
    const winner = rules.findIndex((rule) => matchesRule(sample, rule))
    const list = winner >= 0 ? covered[winner]! : notCovered
    const previous = list[list.length - 1]
    // Join this piece to the one before it when they touch.
    if (previous && previous.below !== undefined && previous.below === piece.from) {
      if (piece.below === undefined) delete previous.below
      else previous.below = piece.below
    } else list.push({ ...piece })
  }
  return { covered, notCovered }
}

function rangesWords(ranges: readonly NumberRule[], words: RangeWords = {}): string {
  return ranges.length === 0 ? 'never used' : ranges.map((r) => rangeWords(r, words)).join(', or ')
}

// ---------------------------------------------------------------------------
// Plain words for the short codes used in the content files
// ---------------------------------------------------------------------------

const LIGHT_WORDS: Record<Light, string> = { green: 'Green', amber: 'Amber', red: 'Red' }

const ACTION_WORDS: Record<Action, string> = {
  none: 'Nothing more',
  mention: 'Mention it at the next GP visit',
  gp: 'See your GP',
  'gp-soon': 'See your GP soon (within days)',
  urgent: 'See a doctor today',
}

const CHECK_WORDS: Record<Source['checked'], string> = {
  opened: 'Opened and read',
  'search-only': 'Search summary only',
  'not-opened': 'Not opened',
  placeholder: 'Placeholder',
}

const CHECK_MEANING: Record<Source['checked'], string> = {
  opened: 'The page itself was read on the date shown.',
  'search-only': 'The website blocked automated reading, so only a search-result summary was seen. Treat it as unconfirmed and open the page yourself.',
  'not-opened': 'Written from general knowledge. The page was not read. Treat it as unconfirmed.',
  placeholder: 'Made up for the demo. Not from a source.',
}

const STATUS_WORDS: Record<ContentMeta['review'], string> = {
  'needs-clinical-review': 'Needs clinical review',
  'clinically-reviewed': 'Clinically reviewed',
}

const WHEN_WORDS: Record<string, string> = { start: 'Start of the shift', break: 'At a stop', end: 'After the shift', any: 'Any time' }
const WHERE_WORDS: Record<string, string> = { seat: "In the driver's seat, parked with the engine off", beside: 'Standing beside the truck', bunk: 'In the sleeper' }
const TONE_WORDS: Record<string, string> = { emergency: 'Emergency', gp: 'See a GP', support: 'Support', caution: 'Caution' }

const areaName = (c: Content, id: string): string => c.areas.items.find((a) => a.id === id)?.name ?? id
const shiftName = (c: Content, id: string): string => c.shiftTips.shifts.find((s) => s.shift === id)?.name ?? id
const momentName = (c: Content, id: string): string => c.pitStop.moments.find((m) => m.id === id)?.name ?? id
const cardTitle = (c: Content, id: string): string => c.safety.cards.find((card) => card.id === id)?.title ?? id

/** What the driver sees when a reading lands in a band that asks for this action. */
function actionWords(c: Content, action: Action): string {
  const cards: Partial<Record<Action, string>> = c.safety.actionCards
  const cardId = cards[action]
  if (cardId) return `Shows the "${cardTitle(c, cardId)}" card`
  return action === 'mention' ? 'No card. The message points the driver to their GP' : 'No card'
}

interface BandLike {
  light: Light
  title: string
  advice: string
  action: Action
}

/** A table for bands that depend on one number (waist, BMI, sleep hours, a risk score). */
function valueBandTable(c: Content, numberHeading: string, bands: readonly (BandLike & { range: NumberRule })[], words: RangeWords = {}): string[] {
  const { covered } = firstMatchRanges(bands.map((b) => b.range))
  return table(
    ['Light', 'Heading', numberHeading, 'Message to the driver', 'Then'],
    bands.map((b, i) => [LIGHT_WORDS[b.light], b.title, rangesWords(covered[i] ?? [], words), b.advice, actionWords(c, b.action)]),
  )
}

// ---------------------------------------------------------------------------
// Review notes and sources
// ---------------------------------------------------------------------------

export interface NotePoint {
  /** A label in capitals at the start of the point, such as "DECIDE 2" or "CONFLICT". null when there is none. */
  label: string | null
  text: string
}

/**
 * A review note has one point per line. A point may start with a label and a colon. A label
 * is all in capitals, and may end with a number or a few words in brackets: "DECIDE 2 (naps):".
 */
export function notePoints(note: string | undefined): NotePoint[] {
  return (note ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const labelled = /^([A-Z]{2,}(?: [A-Z]{2,})*(?: \d+)?(?: \([^)]*\))?):\s*(.+)$/.exec(line)
      return labelled ? { label: labelled[1]!, text: labelled[2]! } : { label: null, text: line }
    })
}

/** Points with these labels are gathered into the "Questions for the reviewer" list. */
const QUESTION_KINDS: readonly (readonly [RegExp, string])[] = [
  [/^PERMISSION/, 'Permission needed'],
  [/^CHECK WORD FOR WORD/, 'Check word for word'],
  [/^DECIDE/, 'Decision needed'],
  [/^CONFLICT/, 'Sources disagree'],
  [/^ABOUT TO CHANGE/, 'About to change'],
]

const questionKind = (point: NotePoint): string | null => QUESTION_KINDS.find(([pattern]) => point.label !== null && pattern.test(point.label))?.[1] ?? null

/** Source notes that start with one of these words are flagged in the "second look" list. */
const SOURCE_FLAG = /^(ABOUT TO CHANGE|CONFLICTS?|PERMISSION NEEDED|NEW)\b/

function sourceLink(s: Source): string {
  return s.url ? `[${s.title}](${s.url.replace(/\(/g, '%28').replace(/\)/g, '%29')})` : s.title
}

function howChecked(s: Source): string {
  if (s.checked === 'opened') return `Opened and read${s.accessed ? ` on ${plainDate(s.accessed)}` : ''}.`
  if (s.checked === 'search-only') return `Search summary only${s.accessed ? `, seen on ${plainDate(s.accessed)}` : ''}. The page itself was not opened.`
  if (s.checked === 'not-opened') return 'Not opened. Written from memory.'
  return 'Placeholder. Made up for the demo.'
}

function sourceLines(s: Source, usedIn?: string): string[] {
  const first = `- **${sourceLink(s)}.** ${s.publisher}. ${howChecked(s)}${s.pageDate ? ` The page's own date: ${s.pageDate}.` : ''}`
  return [first, ...(s.note ? [`  - Note: ${s.note}`] : []), ...(usedIn ? [`  - Used in: ${usedIn}`] : [])]
}

function countChecks(sources: readonly Source[]): Record<Source['checked'], number> {
  const counts: Record<Source['checked'], number> = { opened: 0, 'search-only': 0, 'not-opened': 0, placeholder: 0 }
  for (const s of sources) counts[s.checked] += 1
  return counts
}

// ---------------------------------------------------------------------------
// The layout for each content file
// ---------------------------------------------------------------------------

function safetyLayout(f: Content['safety'], c: Content): string[] {
  // Where each card is used, worked out from the content files.
  const uses = new Map<string, string[]>()
  const shownFor = (cardId: string | null | undefined, when: string) => {
    if (!cardId) return
    const list = uses.get(cardId) ?? []
    if (!list.includes(when)) list.push(when)
    uses.set(cardId, list)
  }
  const actionCards: Partial<Record<Action, string>> = f.actionCards
  const readings: readonly (readonly [string, readonly BandLike[]])[] = [
    ['Blood pressure', c.bloodPressure.bands],
    ['Waist', [...c.waist.bands.male, ...c.waist.bands.female]],
    ['Weight (BMI)', c.weight.bmiBands],
    ['Sleep', c.sleep.averageBands],
    ['Diabetes risk score', c.ausdrisk.bands],
  ]
  for (const [name, bands] of readings) for (const band of bands) shownFor(actionCards[band.action], `${name}: "${band.title}"`)
  for (const item of c.checkins.items) shownFor(item.showCard, `"${item.options[1]}" answer to the ${areaName(c, item.area)} check-in`)
  shownFor(c.sleep.shortNight.card, `A single sleep under ${c.sleep.shortNight.belowHours} hours`)
  shownFor(c.redFlags.emergency.card, 'An emergency word in a coach chat')
  shownFor(c.redFlags.mentalHealth.card, 'A crisis word in a coach chat')

  return [
    '#### The standard disclaimer',
    '',
    ...table(['Version', 'Words'], [['Short', f.disclaimer.short], ['Long', f.disclaimer.long]]),
    '#### The emergency message',
    '',
    ...table(['Part', 'Words'], [['Heading', f.emergency.title], ['Message', f.emergency.text], ['Number shown', f.emergency.number], ['Number dialled', f.emergency.tel]]),
    ...para('Warning signs listed with an emergency card:'),
    ...bullets(f.emergency.warningSigns),
    ...para('Handy to know on the road:'),
    ...bullets(f.emergency.tips),
    '#### Safety cards',
    '',
    ...table(
      ['Kind', 'Heading', 'Message', 'Call button', 'Number dialled', 'Shown for (from the content files)'],
      f.cards.map((card) => [TONE_WORDS[card.tone] ?? card.tone, card.title, card.text, card.callLabel ?? 'No button', card.tel ?? '', (uses.get(card.id) ?? ['Nothing at the moment']).join('; ')]),
    ),
    '#### Which card goes with a reading',
    '',
    ...para('Each row in the threshold tables (blood pressure, waist, weight, sleep, diabetes risk) asks for one of these.'),
    ...table(['What the row asks for', 'What the driver sees as well as the message'], ACTIONS.map((action) => [ACTION_WORDS[action], actionWords(c, action)])),
    '#### Support lines',
    '',
    ...para('Shown in this order. Lifeline is always first.'),
    ...table(
      ['#', 'Service', 'Number', 'Text (SMS) number', 'Hours', 'What the app says about it', 'Number dialled'],
      f.supportLines.map((line, i) => [i + 1, line.name, line.number, line.sms ?? 'No text line', line.hours, line.about, line.tel]),
    ),
  ]
}

function redFlagsLayout(f: Content['redFlags'], c: Content): string[] {
  const words = (phrases: readonly string[]): string[] => para(phrases.join(' · '))
  return [
    ...para(
      'The app looks for the words below in what a driver types in a coach chat. Capitals, apostrophes and punctuation are ignored, and only whole words count ("stroke" matches, "strokes" does not). Emergency words are checked first, then crisis words, then medicine words. In the AI chat, a message with any of these words is not sent to the AI.',
    ),
    `#### Emergency words (${f.emergency.phrases.length})`,
    '',
    ...para(`The driver is shown the "${cardTitle(c, f.emergency.card)}" card.`),
    ...words(f.emergency.phrases),
    `#### Mental-health crisis words (${f.mentalHealth.phrases.length})`,
    '',
    ...para(`The driver is shown the "${cardTitle(c, f.mentalHealth.card)}" card (Lifeline).`),
    ...words(f.mentalHealth.phrases),
    `#### Medicine words (${f.medicine.phrases.length})`,
    '',
    ...para('The driver is shown this reply:'),
    ...shown(f.medicine.reply),
    ...words(f.medicine.phrases),
    "#### Checks on the AI's reply",
    '',
    ...para("The AI's reply is checked before the driver sees it. A reply is thrown away if it contains any of these:"),
    ...numbered(f.replyMustNotMatchPlain),
    ...para('The driver is shown this instead:'),
    ...shown(f.replyBlockedMessage),
    ...para('The same checks as the computer reads them (for the developer):'),
    ...boxed(f.replyMustNotMatch.join('\n')),
  ]
}

function bloodPressureLayout(f: Content['bloodPressure'], c: Content): string[] {
  const whole = { step: 1 }
  const top = firstMatchRanges(f.bands.map((b) => b.systolic))
  const bottom = firstMatchRanges(f.bands.map((b) => b.diastolic))
  const rows = f.bands.map((band, i) => {
    const isCatchAll = !band.systolic && !band.diastolic
    return [
      LIGHT_WORDS[band.light],
      band.title,
      rangesWords(isCatchAll ? top.notCovered : (top.covered[i] ?? []), whole),
      isCatchAll ? 'and' : 'or',
      rangesWords(isCatchAll ? bottom.notCovered : (bottom.covered[i] ?? []), whole),
      band.advice,
      actionWords(c, band.action),
    ]
  })
  // Sample readings, run through the same code the app uses.
  const samples: readonly (readonly [number, number])[] = [
    [118, 76], [129, 84], [130, 80], [125, 85], [139, 89], [140, 80], [135, 90], [179, 109], [180, 95], [150, 110], [89, 70], [100, 59], [88, 92], [185, 55],
  ]
  return [
    ...para(
      `Measured in ${f.unit}. The number pickers allow a top number from ${f.input.systolic.min} to ${f.input.systolic.max} (starting at ${f.input.systolic.start}) and a bottom number from ${f.input.diastolic.min} to ${f.input.diastolic.max} (starting at ${f.input.diastolic.start}).`,
    ),
    '#### The lights',
    '',
    ...para(
      'Rows are checked from the top down and the first one that fits is used. A row fits when EITHER number is in its range, so when the two numbers disagree the higher category wins. The last row is what is left: BOTH numbers must be in its range.',
    ),
    ...table(['Light', 'Heading', 'Top number (systolic)', '', 'Bottom number (diastolic)', 'Message to the driver', 'Then'], rows),
    '#### Sample readings',
    '',
    ...para('These were worked out by the same code the app uses, so you can check the rule behaves as you expect.'),
    ...table(
      ['Reading', 'Light', 'Heading'],
      samples.map(([systolic, diastolic]) => {
        const band = classifyBp(f, systolic, diastolic)
        return [`${systolic}/${diastolic}`, LIGHT_WORDS[band.light], band.title]
      }),
    ),
    '#### How to measure (shown to the driver)',
    '',
    ...numbered(f.howTo),
    '#### Note on the blood pressure screen',
    '',
    ...shown(f.about),
  ]
}

function waistLayout(f: Content['waist'], c: Content): string[] {
  return [
    ...para(`Measured in ${f.unit}. The number picker allows ${f.input.min} to ${f.input.max} (starting at ${f.input.start}). No light is shown until the driver has said which ranges to use.`),
    '#### The lights for men',
    '',
    ...valueBandTable(c, `Waist (${f.unit})`, f.bands.male),
    '#### The lights for women',
    '',
    ...valueBandTable(c, `Waist (${f.unit})`, f.bands.female),
    '#### How to measure (shown to the driver)',
    '',
    ...numbered(f.howTo),
    '#### Note on the waist screen',
    '',
    ...shown(f.note),
  ]
}

function weightLayout(f: Content['weight'], c: Content): string[] {
  const exampleBmi = bmi(f.input.start, f.heightInput.start)
  return [
    ...para(
      `Weight is in ${f.unit}: the picker allows ${f.input.min} to ${f.input.max} (starting at ${f.input.start}). Height is in cm: ${f.heightInput.min} to ${f.heightInput.max} (starting at ${f.heightInput.start}). The light uses body mass index (BMI): weight in kg divided by height in metres, squared, rounded to one decimal place. For example, ${f.input.start} kg at ${f.heightInput.start} cm is a BMI of ${exampleBmi.toFixed(1)}. With no height entered, weight is shown as a trend with no light.`,
    ),
    '#### The lights',
    '',
    ...valueBandTable(c, 'BMI', f.bmiBands, { step: 0.1 }),
    '#### Note on the weight screen',
    '',
    ...shown(f.note),
  ]
}

function sleepLayout(f: Content['sleep'], c: Content): string[] {
  return [
    ...para(
      `Measured in ${f.unit}. The picker allows ${f.input.min} to ${f.input.max} in steps of ${f.input.step} (starting at ${f.input.start}). The light uses the average of the sleep logged over the last ${f.averageOverDays} days, rounded to one decimal place.`,
    ),
    '#### The lights',
    '',
    ...valueBandTable(c, `Average sleep (${f.unit})`, f.averageBands, { step: 0.1 }),
    '#### How much sleep (shown to the driver)',
    '',
    ...shown(f.recommended),
    '#### After one short sleep',
    '',
    ...para(`When a single logged sleep is under ${f.shortNight.belowHours} hours, the "${cardTitle(c, f.shortNight.card)}" card is shown.`),
    '#### Sleep apnoea prompt',
    '',
    ...shown(`**${f.apnoeaSigns.title}** ${f.apnoeaSigns.text}`),
  ]
}

function ausdriskLayout(f: Content['ausdrisk'], c: Content): string[] {
  const questions: readonly { id: string; text: string; options: readonly { id: string; label: string; points: number }[] }[] = f.questions
  const questionRows: Row[] = []
  questions.forEach((q, i) => q.options.forEach((option, j) => questionRows.push([j === 0 ? i + 1 : '', j === 0 ? q.text : '', option.label, option.points])))

  const waistNumber = questions.length + 1
  const lists = [
    ['A', 'groupA', f.waist.ranges.groupA],
    ['B', 'groupB', f.waist.ranges.groupB],
  ] as const
  const waistRows: Row[] = []
  for (const [letter, , ranges] of lists) {
    for (const [gender, options] of [['Men', ranges.male], ['Women', ranges.female]] as const) {
      for (const option of options) waistRows.push([`List ${letter}`, gender, option.label, rangeWords(option.range), option.points])
    }
  }
  const listLetter = (group: string): string => lists.find(([, id]) => id === group)?.[0] ?? group
  const fallback = f.waist.groupAWhen.map((rule) => {
    const q = questions.find((x) => x.id === rule.question)
    const answer = q?.options.find((o) => o.id === rule.option)?.label ?? rule.option
    return `"${answer}" to "${q?.text ?? rule.question}"`
  })

  const most = (points: readonly number[]): number => Math.max(...points)
  const least = (points: readonly number[]): number => Math.min(...points)
  const waistPoints = waistRows.map((row) => Number(row[4]))
  const highest = questions.reduce((sum, q) => sum + most(q.options.map((o) => o.points)), 0) + most(waistPoints)
  const lowest = questions.reduce((sum, q) => sum + least(q.options.map((o) => o.points)), 0) + least(waistPoints)

  return [
    ...para(`Content version: ${f.version}. The version is saved with each result, and must be changed whenever a question, answer or point value changes.`),
    '#### Shown before the questions',
    '',
    ...shown(f.intro),
    ...bullets(f.notes),
    `#### Questions 1 to ${questions.length}, with the points for each answer`,
    '',
    ...table(['#', 'Question', 'Answer', 'Points'], questionRows),
    `#### Question ${waistNumber}: waist`,
    '',
    ...shown(f.waist.text),
    ...para('First the app asks which list of waist ranges to use. This adds no points:'),
    ...shown(`${f.waist.groupQuestion.text} (${f.waist.groupQuestion.help})`),
    ...table(['Answer', 'Waist ranges used'], f.waist.groupQuestion.options.map((option) => [option.label, `List ${listLetter(option.group)}`])),
    ...para(`If that question has not been answered, List A is used when the driver answered ${fallback.join(', or ')}. Otherwise List B is used. This is only a rough stand-in.`),
    ...table(['List', 'Gender', 'What the driver picks', 'Counted as (cm)', 'Points'], waistRows),
    ...para('"Counted as" shows how the app reads each answer. "90 to under 100.1" means 90 cm up to and including 100.0 cm, so a waist of exactly 100 cm is in the middle row.'),
    '#### The result',
    '',
    ...para(`The lowest possible score is ${lowest} and the highest is ${highest}.`),
    ...valueBandTable(c, 'Score', f.bands, { step: 1, lowest: 0 }),
    ...para(
      `When the in-app questions are switched off, the driver does the official tool on the department's website and types in their score (the app accepts ${f.scoreInput.min} to ${f.scoreInput.max}). The app suggests doing the check again after ${f.repeatAfterMonths} months.`,
    ),
  ]
}

function aiCoachLayout(f: Content['aiCoach']): string[] {
  const starterText = (id: string): string => f.starterQuestions.find((q) => q.id === id)?.text ?? id
  return [
    ...para(`Version of the standing instructions: ${f.version}. Name shown in the app: "${f.label}".`),
    '#### Notice shown above every AI chat',
    '',
    ...shown(f.notice),
    '#### Standing instructions (sent to the AI with every chat)',
    '',
    ...para('The driver never sees these and cannot change them.'),
    ...boxed(f.systemPrompt),
    '#### Starter questions offered to the driver',
    '',
    ...bullets(f.starterQuestions.map((q) => q.text)),
    '#### Limits',
    '',
    ...table(
      ['Limit', 'Value'],
      [
        ['Longest message a driver can send (characters)', f.limits.maxMessageChars],
        ['Messages a driver can send in a day', f.limits.maxMessagesPerDay],
        ['Earlier messages sent along so the AI can follow the chat', f.limits.historyMessages],
      ],
    ),
    '#### Fixed messages',
    '',
    ...table(['When', 'Message'], [['The AI cannot answer', f.errorMessage], ['No signal', f.offlineMessage], ['Daily limit reached', f.limitMessage]]),
    '#### Sample replies (demo mode only, nothing is sent anywhere)',
    '',
    ...table(['Starter question', 'Sample reply'], f.demoReplies.map((reply) => [starterText(reply.starter), reply.text])),
    ...para('Shown in demo mode for any other question:'),
    ...shown(f.demoFallback),
  ]
}

function checkinsLayout(f: Content['checkins'], c: Content): string[] {
  return [
    ...para('One question for each area, with three big buttons. The first answer is the "rough" one.'),
    ...table(
      ['Area', 'Question', 'Answers', 'Message after the rough answer', 'Safety card shown after the rough answer'],
      f.items.map((item) => [
        areaName(c, item.area),
        item.question,
        Object.values(item.options).join(' / '),
        item.afterRough,
        item.showCard ? `"${cardTitle(c, item.showCard)}"` : 'None',
      ]),
    ),
  ]
}

function medicalLayout(f: Content['medical']): string[] {
  return [
    '#### About the driver medical (shown to the driver)',
    '',
    ...shown(f.about),
    '#### The countdown',
    '',
    ...para(`The driver types in their own due date. The countdown turns amber within ${f.countdown.amberWithinDays} days of the due date and red within ${f.countdown.redWithinDays} days.`),
    ...table(
      ['When', 'Message'],
      [
        ['No due date entered', f.messages.notSet],
        ['Green', f.messages.green],
        ['Amber', f.messages.amber],
        ['Red', f.messages.red],
        ['Past the due date', f.messages.overdue],
      ],
    ),
    '#### Get-ready checklist',
    '',
    ...table(['#', 'Item', 'Detail'], f.checklist.map((item, i) => [i + 1, item.text, item.detail])),
  ]
}

function shiftTipsLayout(f: Content['shiftTips'], c: Content): string[] {
  return f.shifts.flatMap((shift) => [
    `#### ${shift.name}`,
    '',
    ...table(['When to eat', 'What', 'Shown after a stretch when the driver is'], shift.mealPlan.map((meal) => [meal.when, meal.what, momentName(c, meal.moment)])),
    ...table(['Area', 'Tip'], shift.tips.map((tip) => [areaName(c, tip.area), tip.text])),
  ])
}

function pitStopLayout(f: Content['pitStop'], c: Content): string[] {
  const routineName = (id: string): string => c.routines.items.find((r) => r.id === id)?.name ?? id
  const checkinFor = (area: string) => c.checkins.items.find((i) => i.area === area)
  return [
    ...para(
      `The day's steps are one numbered list. It is on the "More for today" screen, one tap from the Today screen. (With the three lights switched off in app.settings.ts, the list is the Today screen itself.) Step 1 is the daily check-in. Step 2 is one stretch, which takes about ${f.minutes} minutes. The last steps are today's three small tasks. The stretch gives no points of its own. On a work day it opens by asking "${f.question}" The answer chooses the list of routines below.`,
    ),
    ...para('The routines in a list take turns. A different one is offered first each day, and the button "A different one" moves on to the next.'),
    ...table(['The driver says', 'Routines offered'], [...f.moments.map((m) => [m.name, m.routines.map(routineName).join('; ')]), ['(Day off: not asked)', f.dayOff.routines.map(routineName).join('; ')]]),
    '#### When the stretch goes gently',
    '',
    ...para("Each rule looks at today's check-in. Rules are checked from the top and only the first match is used."),
    ...table(
      ['If today the driver answered', 'The stretch step offers', 'Other routines', 'Words shown', 'Safety card shown again'],
      f.goGently.map((rule) => {
        const checkin = checkinFor(rule.area)
        return [
          checkin ? `"${checkin.options[1]}" to "${checkin.question}"` : areaName(c, rule.area),
          routineName(rule.routine),
          rule.onlyThis ? 'Not offered' : 'Still offered',
          rule.text,
          rule.showCard ? (c.safety.cards.find((card) => card.id === rule.showCard)?.title ?? rule.showCard) : 'None',
        ]
      }),
    ),
  ]
}

function tasksLayout(f: Content['tasks'], c: Content): string[] {
  return [
    ...para(`${f.items.length} tasks. The day's steps show three a day, picked from the driver's program to suit the day's shift. Every task is something to do when parked.`),
    ...c.areas.items.flatMap((area) => {
      const mine = f.items.filter((task) => task.area === area.id)
      return [
        `#### ${area.name} (${mine.length} tasks)`,
        '',
        ...table(['Task', 'Which shifts', 'When'], mine.map((task) => [task.text, task.shifts.map((s) => shiftName(c, s)).join(', '), WHEN_WORDS[task.when] ?? task.when])),
      ]
    }),
  ]
}

function habitsLayout(f: Content['habits'], c: Content): string[] {
  const goalName = (id: string): string => c.frontDoor.goals.find((g) => g.id === id)?.name ?? id
  const offeredFor = (key: string): string => {
    const lights = c.oneChange.lights.filter((light) => light.options.some((o) => o.habit === key)).map((light) => goalName(light.goal))
    return lights.length > 0 ? lights.join('; ') : 'Not offered'
  }
  return [
    ...para(`A driver has ONE habit at a time: "${c.oneChange.title}", ticked with one tap a day on the Today screen. Which habits are offered for which light, and the line shown under each, is in the one-change section. A habit marked "Not offered" below is not shown to drivers while the three lights are switched on.`),
    ...para(`With the three lights switched off in app.settings.ts, the Habits screen lists every habit below, and a driver can have up to ${f.maxActive} going at once.`),
    ...table(['Area', 'Habit', 'Offered as a one change for'], f.items.map((habit) => [areaName(c, habit.area), habit.name, offeredFor(habit.key)])),
  ]
}

function routinesLayout(f: Content['routines'], c: Content): string[] {
  return [
    `#### ${f.safety.title} (shown before every routine)`,
    '',
    ...bullets(f.safety.points),
    ...f.items.flatMap((routine) => {
      const video: string | null = routine.video
      const seconds = routine.steps.reduce((sum, step) => sum + step.seconds, 0)
      return [
        `#### ${routine.name}`,
        '',
        ...para(
          `Area: ${areaName(c, routine.area)}. Where: ${WHERE_WORDS[routine.where] ?? routine.where}. Listed as ${routine.minutes} minutes; the steps add up to ${Math.floor(seconds / 60)} min ${seconds % 60} s. ${video ? `Video: ${video}` : 'No video yet. Each step shows a moving drawing.'}`,
        ),
        ...table(['#', 'Step', 'Instruction', 'Seconds', 'Drawing'], routine.steps.map((step, i) => [i + 1, step.title, step.text, step.seconds, `\`${step.picture}\``])),
      ]
    }),
  ]
}

const SCENE_WORDS: Record<string, string> = {
  'stand-side': 'Standing, from the side',
  'stand-front': 'Standing, from the front',
  'sit-side': "In the driver's seat, from the side",
  'sit-front': "In the driver's seat, from the front",
  'lie-side': 'Lying in the bunk, from the side',
  'lie-above': 'Lying in the bunk, from above',
}

function routinePicturesLayout(f: Content['routinePictures'], c: Content): string[] {
  const pictures: Record<string, { shows: string; scene: string; loop: number; poses: readonly unknown[] }> = f.items
  const usedBy = (id: string): string[] => c.routines.items.flatMap((routine) => routine.steps.filter((step) => step.picture === id).map((step) => `${routine.name}: ${step.title}`))
  return [
    ...para(
      `${Object.keys(pictures).length} drawings. Each step of a routine shows one: a simple stick person that moves slowly from one position to the next, then starts again. The moving body part is drawn in the app's highlight colour. If the phone is set to reduce motion, or the routine is paused, the drawing stands still in its clearest position.`,
    ),
    ...para('The drawings cannot be printed on this sheet. Watch each one in the app (More, Programs, pick a routine) and check it against the words below. The names in the first column are the ones in the "Drawing" column of the routines section.'),
    ...table(
      ['Drawing', 'What it is meant to show', 'View', 'One round takes', 'Positions', 'Used by these steps'],
      Object.entries(pictures).map(([id, picture]) => [`\`${id}\``, picture.shows, SCENE_WORDS[picture.scene] ?? picture.scene, `${num(picture.loop)} s`, picture.poses.length, usedBy(id).join('<br>')]),
    ),
  ]
}

function programsLayout(f: Content['programs'], c: Content): string[] {
  const routineName = (id: string): string => c.routines.items.find((r) => r.id === id)?.name ?? id
  const startsWith = f.items.find((p) => p.id === f.defaultProgramId)?.name ?? f.defaultProgramId
  return [
    ...para(`A driver follows one program at a time. New drivers start on "${startsWith}".`),
    ...table(
      ['Program', 'Summary', 'Days', 'Main areas', 'Routines'],
      f.items.map((p) => [p.name, p.summary, p.days, p.focus.map((a) => areaName(c, a)).join(', '), p.routines.map(routineName).join('; ')]),
    ),
    '#### Which areas the three daily tasks come from',
    '',
    ...para('Each program has a short pattern of days that repeats.'),
    ...table(['Program', 'Pattern'], f.items.map((p) => [p.name, p.plan.map((day, i) => `Day ${i + 1}: ${day.map((a) => areaName(c, a)).join(', ')}`).join('\n')])),
  ]
}

function foodGuideLayout(f: Content['foodGuide']): string[] {
  const typeName = (id: string): string => f.venueTypes.find((t) => t.id === id)?.name ?? id
  const picks = f.venues.reduce((sum, venue) => sum + venue.items.length, 0)
  return [
    '#### What the ratings mean (shown to the driver)',
    '',
    ...table(['Rating', 'Label', 'Meaning'], (['green', 'amber', 'red'] as const).map((light) => [LIGHT_WORDS[light], f.lights[light].label, f.lights[light].meaning])),
    ...para(`Every pick that has not been checked carries the label "${f.needsCheckingLabel}" and this note:`),
    ...shown(f.needsCheckingNote),
    ...para(`Kinds of place: ${f.venueTypes.map((t) => t.name).join(', ')}. ${f.venues.length} places and ${picks} picks in all. No calories are shown anywhere, on purpose.`),
    ...f.venues.flatMap((venue) => [
      `#### ${venue.name} (${typeName(venue.type)})`,
      '',
      ...table(['Pick', 'Rating', 'Tip', 'Checked?'], venue.items.map((item) => [item.name, LIGHT_WORDS[item.light], item.tip, item.needsChecking ? 'Needs checking' : 'Checked'])),
    ]),
    '#### Where the Stops map sends drivers',
    '',
    ...para('When a driver opens a fuel stop or service centre on the Stops map, the app offers the matching part of this guide. The match is by the brand on the sign.'),
    ...table(['Brand on the sign', 'Part of this guide'], f.atStops.brands.map((b) => [b.sign, f.venues.find((v) => v.id === b.venue)?.name ?? b.venue])),
    ...para(`Any other service centre: ${typeName(f.atStops.otherwise.services)}. Any other fuel stop: ${typeName(f.atStops.otherwise.fuel)}.`),
  ]
}

function snoreCheckLayout(f: Content['snoreCheck'], c: Content): string[] {
  return [
    ...para(`Content version: ${f.version}. Name shown in the app: "${f.name}". Only the result is saved. The answers are never stored. The check is offered again after ${f.repeatAfterMonths} months.`),
    '#### Shown before the questions',
    '',
    ...shown([f.intro, f.howCommon, ...f.notes].join('\n')),
    '#### The questions',
    '',
    ...para(`Each is answered "${f.answers.yes}" or "${f.answers.no}". There is no score.`),
    ...table(['#', 'Question', 'Extra words under it', 'A "yes" counts as'], f.questions.map((q, i) => [i + 1, q.text, q.help || '(none)', q.flag === 'drowsy' ? 'Sleepy at the wheel' : 'A sign of sleep apnoea'])),
    '#### The three results',
    '',
    ...para('Checked from the top. The first one that fits is shown.'),
    ...table(
      ['Shown when', 'Light', 'Heading', 'Message to the driver', 'Then', 'Extra card'],
      f.outcomes.map((o) => [
        o.id === 'drowsy' ? '"Yes" to the question about driving' : o.id === 'signs' ? '"Yes" to any other question' : '"No" to every question',
        o.light ? LIGHT_WORDS[o.light] : 'No light (never green)',
        o.title,
        o.advice,
        actionWords(c, o.action),
        o.alsoCard ? cardTitle(c, o.alsoCard) : 'None',
      ]),
    ),
    ...para('Shown under every result:'),
    ...shown(f.notDiagnosis),
    `#### ${f.next.title}`,
    '',
    ...para('Shown with the first two results, and from a link before the questions.'),
    ...numbered(f.next.points.map((p) => p.text)),
  ]
}

function followUpLayout(f: Content['followUp'], c: Content): string[] {
  const snooze: Partial<Record<Action, number>> = f.timing.snoozeDays
  return [
    '#### What can go on the GP list',
    '',
    ...para('A topic goes on the list when its light asks for a GP visit, and comes off when the light no longer does. The driver never types anything in.'),
    ...table(['Topic', 'On the list?', 'Question the driver could ask'], f.topics.map((topic) => [topic.name, topic.onList ? 'Yes' : 'No (switched off)', topic.ask])),
    ...para(`Always added to the questions: "${f.screen.heartAsk}" and "${f.screen.alwaysAsk}"`),
    '#### How often the app reminds',
    '',
    ...table(
      ['When', 'Days'],
      [
        [`"Not now" on a "${ACTION_WORDS.gp}" reminder hides it for`, snooze.gp ?? ''],
        [`"Not now" on a "${ACTION_WORDS['gp-soon']}" reminder hides it for`, snooze['gp-soon'] ?? ''],
        [`"${ACTION_WORDS.urgent}" can be put off`, 'Never'],
        ['After "I\'ve booked a visit", the app asks "been yet?" after', f.timing.askAfterBookedDays],
        ['After "I\'ve been", the same topic stays off the list for', f.timing.quietDaysAfterSeen],
        ['After "Stop reminding me", it stays off the list for', f.timing.quietDaysAfterDropped],
      ],
    ),
    ...para(`A newer reading that asks for more than a routine visit always gets through. The "${cardTitle(c, 'see-gp')}" style cards still show with every red reading.`),
    '#### Words on the Today reminder',
    '',
    ...para(`On the Today screen, "${ACTION_WORDS.urgent}" sits above the three lights and cannot be put off. Any other reminder sits straight under the three lights. Which of them holds the screen's main button is set out in the front door section.`),
    ...table(['Where', 'Words'], [['Lead-in to the list', f.reminder.listLead], ['Heading after a booking', f.reminder.beenYetTitle], ['Lead-in after a booking', f.reminder.beenYetLead], ['After "I\'ve been"', f.reminder.thanks]]),
    '#### Words on the GP list screen',
    '',
    ...table(
      ['Where', 'Words'],
      [
        ['Top of the screen', f.screen.intro],
        ['Nothing on the list', f.screen.empty],
        ['Everything is booked', f.screen.booked],
        ['After "I\'ve been"', f.screen.afterSeen],
        ['Heading above the four steps', f.screen.steps.title],
        ['Step 1', f.screen.steps.book],
        ['Step 2 (the driver\'s latest numbers)', f.screen.steps.numbers],
        ['Step 3 (the questions)', f.screen.askTitle],
        ['Step 4', f.screen.steps.been],
        ['Privacy line', f.screen.privacy],
      ],
    ),
    `#### ${f.findGp.title}`,
    '',
    ...bullets(f.findGp.points.map((p) => p.text)),
    ...para(`Button: "${f.findGp.callLabel}" (dials ${f.findGp.tel}).`),
  ]
}

function longHaulLayout(f: Content['longHaul'], c: Content): string[] {
  const measureName = (id: string): string => (id === 'bp' ? c.bloodPressure.meta.title : id === 'waist' ? c.waist.meta.title : id === 'weight' ? c.weight.meta.title : id)
  return [
    ...para(
      `A check that has been done before comes back when it is due again: the snore check and the diabetes risk check after a year, and once the first week is over the monthly service, one number at a time. The Today screen offers ONE of them at a time. It waits as one quiet row headed "Due again" until the driver has ticked today's one change, and then it opens into a card with the screen's main button. "Not now" puts off the one check on show for ${f.notNowDays} days and the next takes its place. A GP reminder comes first and has its own timing, set out in the GP list section. The driver medical countdown is not one of these: it is a row of its own on Today, always on show once the medical is close.`,
    ),
    ...para('With the three lights switched off in app.settings.ts, the same checks are offered under the day\'s steps, in a card headed "One more thing".'),
    ...table(
      ['What', 'Shown when', 'Where', 'Words'],
      [
        ['First week', `In the first ${f.firstWeek.days} days. The goal is to do any one thing on ${f.firstWeek.goalDays} of them.`, 'On the finish screen after a stretch', `${f.firstWeek.title}. ${f.firstWeek.text} When reached: ${f.firstWeek.reached}`],
        ['Welcome back', `After ${f.welcomeBack.afterDaysAway} or more days away.`, 'One line under the greeting on Today', `${f.welcomeBack.title}. ${f.welcomeBack.text}`],
        ['Monthly service', `Every ${f.service.everyDays} days, for: ${f.service.measures.map(measureName).join('; ')}. One number at a time.`, `A card on Today, under the small line "${f.service.title}"`, `${f.service.text} No machine: ${f.service.noGear}`],
        ['Snore check', 'More than a year old. (The first one is part of the Sleep check: see the front door section.)', 'A card on Today, under the small line "Due again"', f.yearly.snoreCheck.text],
        ['Diabetes risk check', 'More than a year old. (The first one is the Diabetes risk check: see the front door section.)', 'A card on Today, under the small line "Due again"', f.yearly.diabetesCheck.text],
      ],
    ),
    ...para(`Note shown on a Body check tile that is due: "${f.service.dueNote}".`),
  ]
}

function phoneCoachingLayout(f: Content['phoneCoaching']): string[] {
  return [
    '#### Shown at the top',
    '',
    ...shown([f.intro, f.rules].join('\n')),
    '#### The services',
    '',
    ...table(['Where', 'Service', 'Who it is for (as shown)', 'Number shown', 'Number dialled'], f.services.map((s) => [s.place, s.name, s.who, s.phone, s.tel])),
    '#### Shown under the list',
    '',
    ...bullets(f.notes),
  ]
}

function evidenceLayout(f: Content['evidence']): string[] {
  return [
    ...para(`Page heading: "${f.title}".`),
    '#### Shown at the top',
    '',
    ...shown(f.intro),
    `#### ${f.why.title}`,
    '',
    ...shown(`${f.why.text}\n(${f.why.from})`),
    `#### ${f.honest.title}`,
    '',
    ...shown(f.honest.text),
    `#### ${f.findingsTitle}`,
    '',
    ...para(`Each finding is shown as a card with two parts, labelled "${f.foundLabel}" and "${f.appLabel}".`),
    ...table(['#', 'Heading', f.foundLabel, f.appLabel, 'Study named'], f.findings.map((x, i) => [i + 1, x.title, x.found, x.app, x.from])),
    `#### ${f.gaps.title}`,
    '',
    ...bullets(f.gaps.points.map((p) => p.text)),
    '#### Shown at the bottom',
    '',
    ...shown(f.about),
  ]
}

function frontDoorLayout(f: Content['frontDoor'], c: Content): string[] {
  const partName = (id: string): string =>
    id === 'sleep' ? 'Sleep hours' : id === 'snore' ? c.snoreCheck.name : id === 'waist' ? 'Waist' : id === 'bp' ? 'Blood pressure' : id === 'weight' ? 'Weight' : id === 'diabetes' ? 'Diabetes risk check' : id
  const programName = (id: string): string => c.programs.items.find((p) => p.id === id)?.name ?? id
  const WHEN: Record<string, string> = {
    'night-roster': 'The driver said their usual week is night shifts',
    'sleep-red': 'The sleep light from their last sleep is red',
    always: 'Everyone else',
  }
  const tap = f.sleepTap
  const buttons = tap.hours.map((h, i) => (i === 0 ? `"${tap.lowestLabel}" (saved as ${h})` : i === tap.hours.length - 1 ? `"${tap.highestLabel}" (saved as ${h})` : String(h)))
  return [
    ...para('This file adds no numbers of its own. It groups the lights the other files work out, and says what the app offers next.'),
    '#### The three lights',
    '',
    ...para('Each light is one row of the box at the top of the Today screen, one group on Body check, and one group on the first "Where you stand" screen. The light is the worst light of the numbers in its group. Before any check in a group is done, its row on Today says "Not checked yet".'),
    ...table(
      ['Light', 'In the group', 'Not counted as "not checked yet" when missing', 'Its first check, as Today words it', 'Programs offered, best fit first'],
      f.goals.map((g) => [
        g.name,
        g.members.map(partName).join('; '),
        g.optional.length > 0 ? g.optional.map(partName).join('; ') : 'None',
        `${g.check.text} About ${g.check.minutes} ${g.check.minutes === 1 ? 'minute' : 'minutes'}.`,
        g.programs.map(programName).join('; '),
      ]),
    ),
    ...para(`The welcome screen names the three lights and adds the minutes up: "About ${f.goals.reduce((sum, g) => sum + g.check.minutes, 0)} minutes in total, done once." Its main button says "Start the ${f.goals[0]?.check.minutes ?? 0}-minute sleep check". With the three lights switched off in app.settings.ts, the Today screen shows the lights as one quiet row near the bottom instead.`),
    ...para(`On Body check each group has a row headed "${f.plan.forGoal}", or "${f.plan.onIt}" when the driver is already on one of its programs.`),
    '#### The starting checks',
    '',
    ...para(`Until every check has been done once, the Today screen opens the next one up in a card straight under the three lights, with the screen's main button. The card has the small line "${f.starting.title}" and about how long the check takes, the name of the light, the line from the table above, and two buttons: "Start" and "Not now". It offers one check at a time, in this order:`),
    ...numbered(f.starting.order.map(partName)),
    ...para(`"Not now" puts off the one check on show for ${c.longHaul.notNowDays} days, and the next thing takes its place. Its light stays in the box at the top and still says "Not checked yet", so a check that is put off is never hidden. A light counts as checked only when every check in its group has been done.`),
    ...para(`What holds the main button on the Today screen, most important first: "${ACTION_WORDS.urgent}" or "${ACTION_WORDS['gp-soon']}"; then the next check that has never been done; then any other GP reminder; then the driver's one change (see the one-change section); then a check that is due again (see the long haul section). There is never more than one main button, and nothing is hidden by this order: the other things stay on the screen as quiet rows.`),
    ...para('With the three lights switched off in app.settings.ts, the same checks are offered under the day\'s steps, in a card headed "One more thing".'),
    '#### Logging sleep with one tap',
    '',
    ...para(`The first check asks: "${tap.question}" with the line "${tap.hint}". The daily check-in asks "${tap.followUp}" straight after the Sleep question, once a day. When today's sleep is already logged it shows "${tap.logged}" and does not ask.`),
    ...para(`The buttons: ${buttons.join(', ')}.`),
    `#### The "${f.report.title}" screen`,
    '',
    ...para(`Shown at the end of the first check. The sleep light comes from the one sleep the driver tapped, with the heading for that light from the sleep section. Under ${c.sleep.shortNight.belowHours} hours it adds the "${cardTitle(c, c.sleep.shortNight.card)}" card. The snore check result, its advice and its safety cards are the ones in the snore check section.`),
    ...table(
      ['When', 'Words shown'],
      [
        ['Under the sleep light', f.report.oneSleep],
        ['The driver skipped the sleep question', f.report.noSleep],
        ['The driver skipped the snore questions', f.report.noSnore],
        ['Above the other lights, whose checks are still to come', f.report.restLead],
        ['Under the Save button', f.report.saveNote],
      ],
    ),
    ...para('Under that lead-in, the screen lists the other lights. Each has the line and the minutes from the table of lights above.'),
    ...para('"Save and carry on" saves the sleep hours and the snore check result. "Don\'t save" drops both. Either way the Today screen opens next.'),
    '#### The first program',
    '',
    ...para('Set-up does not ask the driver to pick a program. The app starts one by the rules below, and the driver can swap it under Programs at any time. The rules are checked from the top and the first one that fits is used. If the driver taps "Don\'t save", the answers are not used here either.'),
    ...para('With the three lights switched off in app.settings.ts, set-up ends with a step that shows the words below and the reason from the table, and the driver can pick any other program.'),
    ...shown(`${f.plan.title}\n${f.plan.text}`),
    ...table(['If', 'Program suggested', 'Reason shown'], f.plan.suggest.map((rule) => [WHEN[rule.when] ?? rule.when, programName(rule.programId), rule.reason])),
    `#### ${f.tired.title}`,
    '',
    ...para(`A row on the Today screen. It opens the "${cardTitle(c, f.tired.card)}" safety card, then these lines:`),
    ...bullets(f.tired.points.map((p) => p.text)),
    ...para('Under them are two buttons: one to the Stops map, and one to the snore check.'),
  ]
}

function oneChangeLayout(f: Content['oneChange'], c: Content): string[] {
  const goalName = (id: string): string => c.frontDoor.goals.find((g) => g.id === id)?.name ?? id
  const habitName = (key: string): string => c.habits.items.find((h) => h.key === key)?.name ?? key
  return [
    ...para(`A card on the Today screen, headed "${f.title}". A driver has one habit at a time and ticks it with one tap a day, on the button "Did it today". The habits themselves are in the Habits section. This section says which ones are offered for which light, and the line shown under each.`),
    '#### Before a driver has picked one',
    '',
    ...shown(f.intro),
    ...para(`The card offers one habit: the first one listed below for a red light, or else for an amber light, or else for the first light. Two lights of the same colour go in the order of the table. When that light is amber or red, the habit carries the tag "${f.startHere}". "See others" opens the full list, where the driver can pick any habit for any light.`),
    '#### The habits on offer',
    '',
    ...table(
      ['Light', 'Small line shown', 'Habit', 'Line shown under it', 'Extra line of care'],
      f.lights.flatMap((light) => light.options.map((option) => [goalName(light.goal), light.lead, habitName(option.habit), option.why, 'note' in option ? option.note : 'None'])),
    ),
    '#### After a week',
    '',
    ...para(`A change runs for ${f.weekDays} days. The card shows one circle for each day, ticked when the habit was done. A day with no tick is an empty circle. It is never called a miss. When the ${f.weekDays} days are up, the card shows how many days were ticked and asks:`),
    ...shown(`${f.review.title}\n${f.review.text}`),
    ...para('"Keep going" starts another week of the same habit. "Try a different one" opens the list with a different habit already picked. Only one habit runs at a time: starting a new one takes the place of the old one. "Stop this one" leaves none running.'),
    ...para('Points: a tick earns the same points a habit always did, once a day. No points are given for a light changing colour.'),
  ]
}

function areasLayout(f: Content['areas']): string[] {
  return table(['Area', 'One-line description'], f.items.map((area) => [area.name, area.blurb]))
}

/** A plain layout for anything that has no layout of its own yet. */
function plainLayout(value: unknown, depth = 0): string[] {
  const pad = '  '.repeat(depth)
  const isObject = (v: unknown): v is object => typeof v === 'object' && v !== null
  if (!isObject(value)) return [`${pad}- ${value === null || value === undefined ? '(nothing)' : String(value)}`]
  if (Array.isArray(value)) return value.flatMap((item, i) => (isObject(item) ? [`${pad}- Item ${i + 1}`, ...plainLayout(item, depth + 1)] : plainLayout(item, depth)))
  return Object.entries(value).flatMap(([key, v]) => (isObject(v) ? [`${pad}- **${key}**`, ...plainLayout(v, depth + 1)] : [`${pad}- **${key}:** ${v === null ? '(nothing)' : String(v)}`]))
}

// ---------------------------------------------------------------------------
// The sections, most safety-critical first
// ---------------------------------------------------------------------------

interface Section {
  name: ContentFileName
  /** Where the file lives, so the reviewer can tell the developer which file to change. */
  path: string
  /** The laid-out content, and anything in the file that had no layout. */
  body: (all: Content) => string[]
}

function section<K extends ContentFileName>(name: K, path: string, layout: (file: Content[K], all: Content) => string[]): Section {
  return {
    name,
    path,
    body(all) {
      // Keep a note of which parts of the file the layout printed...
      const printed = new Set<string>(['meta'])
      const watched = new Proxy<Content[K]>(all[name], {
        get(target, key, receiver) {
          if (typeof key === 'string') printed.add(key)
          return Reflect.get(target, key, receiver) as unknown
        },
      })
      const lines = layout(watched, all)
      // ...and print anything it missed, so nothing is ever left off the sheet.
      const missed = Object.entries(all[name]).filter(([key]) => !printed.has(key))
      if (missed.length === 0) return lines
      return [...lines, '#### Other items in this file', '', ...para('These have no layout on this sheet yet, so they are listed plainly.'), ...plainLayout(Object.fromEntries(missed)), '']
    },
  }
}

const SECTIONS: readonly Section[] = [
  section('safety', 'health-content/safety.ts', safetyLayout),
  section('redFlags', 'health-content/red-flags.ts', redFlagsLayout),
  section('bloodPressure', 'health-content/thresholds/blood-pressure.ts', bloodPressureLayout),
  section('waist', 'health-content/thresholds/waist.ts', waistLayout),
  section('weight', 'health-content/thresholds/weight.ts', weightLayout),
  section('sleep', 'health-content/thresholds/sleep.ts', sleepLayout),
  section('ausdrisk', 'health-content/ausdrisk.ts', ausdriskLayout),
  section('aiCoach', 'health-content/ai-coach.ts', aiCoachLayout),
  section('checkins', 'health-content/checkins.ts', checkinsLayout),
  section('medical', 'health-content/medical.ts', medicalLayout),
  section('shiftTips', 'health-content/shift-tips.ts', shiftTipsLayout),
  section('tasks', 'health-content/tasks.ts', tasksLayout),
  section('habits', 'health-content/habits.ts', habitsLayout),
  section('routines', 'health-content/routines.ts', routinesLayout),
  section('routinePictures', 'health-content/routine-pictures.ts', routinePicturesLayout),
  section('pitStop', 'health-content/pit-stop.ts', pitStopLayout),
  section('programs', 'health-content/programs.ts', programsLayout),
  section('foodGuide', 'health-content/food-guide.ts', foodGuideLayout),
  section('areas', 'health-content/areas.ts', areasLayout),
  // Added after the evidence review. They stay at the end so the numbers above never move.
  section('snoreCheck', 'health-content/snore-check.ts', snoreCheckLayout),
  section('followUp', 'health-content/follow-up.ts', followUpLayout),
  section('longHaul', 'health-content/long-haul.ts', longHaulLayout),
  section('phoneCoaching', 'health-content/phone-coaching.ts', phoneCoachingLayout),
  section('evidence', 'health-content/evidence.ts', evidenceLayout),
  // Added with the new front door. It stays at the end so the numbers above never move.
  section('frontDoor', 'health-content/front-door.ts', frontDoorLayout),
  // Added with the three lights. It stays at the end so the numbers above never move.
  section('oneChange', 'health-content/one-change.ts', oneChangeLayout),
]

/** Every content file, in sheet order. A file added later with no entry above still gets a plain section at the end. */
function allSections(all: Content): Section[] {
  const known = new Set(SECTIONS.map((s) => s.name))
  const extra = (Object.keys(all) as ContentFileName[]).filter((name) => !known.has(name)).map((name) => section(name, 'health-content/', () => []))
  return [...SECTIONS, ...extra]
}

// ---------------------------------------------------------------------------
// The whole sheet
// ---------------------------------------------------------------------------

export function renderReviewDoc(all: Content = content): string {
  const sections = allSections(all).map((s, i) => {
    const meta: ContentMeta = all[s.name].meta
    return { ...s, meta, number: i + 1, heading: `${i + 1}. ${meta.title}`, points: notePoints(meta.reviewNote) }
  })
  const cardsSection = sections.find((s) => s.name === 'safety')?.number
  const everySource: readonly Source[] = Object.values(S)
  const usedSources = everySource.filter((source) => sections.some((s) => s.meta.sources.includes(source)))
  // Sources a file lists that are not in sources.ts (a test stops this, but the sheet must never hide one).
  const strays = sections.flatMap((s) => s.meta.sources).filter((source, i, list) => !everySource.includes(source) && list.indexOf(source) === i)
  const sourceList = [...everySource, ...strays]
  const totals = countChecks([...usedSources, ...strays])
  const reviewed = sections.filter((s) => s.meta.review === 'clinically-reviewed').length
  const accessedDates = [...new Set(sourceList.map((s) => s.accessed).filter((d): d is string => d !== null))].sort()

  const questions = sections.flatMap((s) => s.points.flatMap((point) => (questionKind(point) ? [{ section: s, point, kind: questionKind(point)! }] : [])))
  const secondLook = sourceList.filter((s) => s.checked === 'search-only' || s.checked === 'not-opened' || (s.note !== undefined && SOURCE_FLAG.test(s.note)))
  const usedIn = (source: Source): string => {
    const numbers = sections.filter((s) => s.meta.sources.includes(source)).map((s) => s.number)
    return numbers.length === 0 ? 'no section' : `${numbers.length === 1 ? 'section' : 'sections'} ${numbers.join(', ')}`
  }

  const lines: string[] = [
    '# Health content review sheet',
    '',
    '**Do not type on this page.** A script makes it from the files in the `health-content` folder, so anything typed here is lost the next time it is made. To change the content, see [README.md](README.md).',
    '',
    `**Where things stand:** ${reviewed} of ${sections.length} sections are marked "Clinically reviewed". ${sections.length - reviewed} still need clinical review.`,
    '',
    '## How to review',
    '',
    'This sheet shows everything in the `health-content` folder: every health number, message, question and tip the app uses. The app is built to keep all of its health content in that one folder.',
    '',
    ...numbered([
      'Start with "Questions for the reviewer". These are the places where sources disagree, a guideline is about to change, permission is needed, or we had to make a judgement call.',
      'Then go section by section. The most safety-critical sections come first.',
      'In each section, read "Please check" first. Then look at the sources and how well each one was checked. Then read "What the app shows": the numbers and words exactly as a driver sees them.',
      'Write down what needs to change, with the section number. To make the change, or to mark a section as reviewed, see [README.md](README.md).',
    ]),
    '### How well each source was checked',
    '',
    ...table(['Label', 'What it means'], (Object.keys(CHECK_WORDS) as Source['checked'][]).map((check) => [CHECK_WORDS[check], CHECK_MEANING[check]])),
    ...para(
      accessedDates.length === 0
        ? 'No source has a date it was looked at.'
        : accessedDates.length === 1
          ? `The sources were looked at on ${plainDate(accessedDates[0]!)}. Web pages change, so check again before launch.`
          : `The sources were looked at between ${plainDate(accessedDates[0]!)} and ${plainDate(accessedDates[accessedDates.length - 1]!)}. Web pages change, so check again before launch.`,
    ),
    '### How to read the tables',
    '',
    ...bullets([
      '**Light:** green means good, amber means keep an eye on it, red means act on this.',
      `**Then:** what the driver sees as well as the message. Some rows also show a safety card, such as "See your GP".${cardsSection ? ` The cards are in section ${cardsSection}.` : ''}`,
      '**Number ranges:** "140 or more" includes 140. "Under 140" does not. "140 to 179" includes both ends.',
      '**Words in a grey bar** (like the line below) are shown to the driver exactly as written.',
    ]),
    ...shown('Example of words shown to the driver.'),
    '### Rules the app always follows',
    '',
    ...bullets([
      'General wellbeing only. No diagnosis and no medicine advice.',
      '"Call 000" is always tied to symptoms or danger, never to a number on its own.',
      'Lifeline 13 11 14 is shown on anything about mental health.',
      'Every task and routine is for when the truck is parked.',
    ]),
    '## Summary',
    '',
    ...table(
      ['Section', 'File', 'Status', 'Sources opened', 'Search summary only', 'Not opened', 'Placeholder'],
      sections.map((s) => {
        const counts = countChecks(s.meta.sources)
        return [`[${s.heading}](${linkTo(s.heading)})`, `\`${s.path}\``, STATUS_WORDS[s.meta.review], counts.opened, counts['search-only'], counts['not-opened'], counts.placeholder]
      }),
    ),
    ...para(
      `Counting each source once, ${usedSources.length + strays.length} sources are used. Opened and read: ${totals.opened}. Search summary only: ${totals['search-only']}. Not opened: ${totals['not-opened']}. Placeholder: ${totals.placeholder}. The full list is at the end of this sheet.`,
    ),
    '## Questions for the reviewer',
    '',
    ...(questions.length === 0
      ? para('No open questions are recorded.')
      : [
          ...para(`${questions.length} points need a decision or a check. Each one is repeated in its own section.`),
          ...table(['#', 'Section', 'Kind', 'Question'], questions.map((q, i) => [i + 1, `[${q.section.heading}](${linkTo(q.section.heading)})`, q.kind, `**${q.point.label}:** ${q.point.text}`])),
        ]),
    '### Sources that need a second look',
    '',
    ...(secondLook.length === 0
      ? para('None.')
      : [
          ...para('These could not be opened, are about to change, disagree with another source, or need permission.'),
          ...table(['Source', 'How it was checked', 'Why it needs a second look', 'Used in'], secondLook.map((s) => [sourceLink(s), CHECK_WORDS[s.checked], s.note ?? '', usedIn(s)])),
        ]),
  ]

  for (const s of sections) {
    lines.push(
      `## ${s.heading}`,
      '',
      ...bullets([
        `**File:** \`${s.path}\``,
        `**Used for:** ${s.meta.usedFor}`,
        `**Status:** ${STATUS_WORDS[s.meta.review]}${s.meta.reviewed ? `. Checked by ${s.meta.reviewed.by} on ${plainDate(s.meta.reviewed.on)}` : ''}`,
        `**Fingerprint:** \`${contentFingerprint(all[s.name])}\` (a code that changes whenever this section's content changes; it is used when marking the section as reviewed)`,
      ]),
      '### Please check',
      '',
      ...(s.points.length === 0 ? para('No notes.') : bullets(s.points.map((point) => (point.label ? `**${point.label}:** ${point.text}` : point.text)))),
      '### Sources',
      '',
      ...s.meta.sources.flatMap((source) => sourceLines(source)),
      '',
      '### What the app shows',
      '',
      ...s.body(all),
    )
  }

  lines.push(
    '## Every source',
    '',
    ...para('All the sources in `health-content/sources.ts`, with the sections that use each one.'),
    ...sourceList.flatMap((source) => sourceLines(source, usedIn(source))),
    '',
    '## Sign-off record',
    '',
    ...para('For a printed copy. To record a review in the app itself, see [README.md](README.md).'),
    ...table(['Section', 'Reviewed by', 'Date', 'Changes needed'], sections.map((s) => [s.heading, '', '', ''])),
  )

  // One blank line between blocks, and one line break at the end.
  const tidy: string[] = []
  for (const line of lines) if (line !== '' || tidy[tidy.length - 1] !== '') tidy.push(line)
  return `${tidy.join('\n').trimEnd()}\n`
}

function main(argv: string[]): number {
  const fresh = renderReviewDoc()
  if (argv.includes('--check')) {
    let onDisk = ''
    try {
      onDisk = readFileSync(REVIEW_FILE, 'utf8').replace(/\r\n/g, '\n')
    } catch {
      // No file yet: treated as out of date.
    }
    if (onDisk === fresh) {
      console.log('health-content/REVIEW.md is up to date.')
      return 0
    }
    console.error('health-content/REVIEW.md is out of date. Run: npm run review-doc')
    return 1
  }
  writeFileSync(REVIEW_FILE, fresh)
  console.log(`Wrote health-content/REVIEW.md (${fresh.split('\n').length} lines).`)
  return 0
}

// Only run when called directly (the tests import the helpers above).
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exit(main(process.argv.slice(2)))
}
