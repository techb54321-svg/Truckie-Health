// The line below lets this test read the folder's own files as text (see the app name check).
/// <reference types="vite/client" />
import { appSettings } from '../app.settings.ts'
import { content } from './index.ts'
import { listText, listWording, localise } from './localise.ts'
import { ACTIONS, LIGHTS, bpBandSchema, contentFingerprint, matchesRule, metaSchema, sourceSchema, valueBandSchema, type ContentMeta, type NumberRule } from './schema.ts'
import { S } from './sources.ts'
import { overlays } from './translations/index.ts'

const files = Object.entries(content)
const AREA_IDS = Object.keys(appSettings.colours.areas)
const SHIFTS = ['off', 'day', 'night', 'longhaul']

function unique(values: readonly string[]) {
  return new Set(values).size === values.length
}

/** True when every number from min to max lands in exactly the first matching band, with no gaps. */
function coversEverything(rules: (NumberRule | undefined)[], min: number, max: number, step = 0.5) {
  for (let v = min; v <= max; v += step) {
    if (!rules.some((r) => matchesRule(v, r))) return v
  }
  return null
}

describe('health-content: every file says where it came from and whether it has been reviewed', () => {
  it.each(files)('%s has a source and a review status', (_name, file) => {
    const meta = metaSchema.parse(file.meta)
    expect(meta.sources.length).toBeGreaterThan(0)
  })

  it('has unique file ids', () => {
    expect(unique(files.map(([, f]) => f.meta.id))).toBe(true)
  })

  it('only calls a file clinically reviewed when it says who checked it and when, and nothing has changed since', () => {
    // Every file starts as 'needs-clinical-review'. To sign one off, follow health-content/README.md:
    // the file itself records who checked it, when, and the fingerprint of what they checked.
    for (const [name, file] of files) {
      const meta: ContentMeta = file.meta
      if (meta.review === 'clinically-reviewed') {
        expect(meta.reviewed, `${name}: add "reviewed" (who, when and the fingerprint) to its meta block. See health-content/README.md`).toBeDefined()
        expect(
          meta.reviewed?.fingerprint,
          `${name} was changed after it was reviewed. Ask the reviewer to check the change and update the fingerprint, or set review back to 'needs-clinical-review'. See health-content/README.md`,
        ).toBe(contentFingerprint(file))
      } else {
        expect(meta.reviewed, `${name}: "reviewed" is filled in, but review still says 'needs-clinical-review'`).toBeUndefined()
      }
    }
  })

  it('gives each file a fingerprint that changes with the content and ignores the meta block', () => {
    const file = { meta: { id: 'x', review: 'needs-clinical-review' }, bands: [{ from: 140, advice: 'See your GP.' }] }
    const same = { meta: { id: 'x', review: 'clinically-reviewed', reviewNote: 'Checked.' }, bands: [{ from: 140, advice: 'See your GP.' }] }
    const newNumber = { ...file, bands: [{ from: 135, advice: 'See your GP.' }] }
    const newWords = { ...file, bands: [{ from: 140, advice: 'See your GP soon.' }] }
    expect(contentFingerprint(file)).toMatch(/^[0-9a-f]{8}$/)
    expect(contentFingerprint(same)).toBe(contentFingerprint(file))
    expect(contentFingerprint(newNumber)).not.toBe(contentFingerprint(file))
    expect(contentFingerprint(newWords)).not.toBe(contentFingerprint(file))
    expect(new Set(files.map(([, f]) => contentFingerprint(f))).size).toBe(files.length)
  })

  it('is honest about how each source was checked', () => {
    for (const [key, source] of Object.entries(S)) {
      const s = sourceSchema.parse(source)
      // A page can only be called "opened" if we can say which page and when.
      if (s.checked === 'opened') {
        expect(s.url, key).not.toBeNull()
        expect(s.accessed, key).not.toBeNull()
      }
      // Anything that was not read in full must say what is unconfirmed.
      if (s.checked === 'search-only' || s.checked === 'not-opened') expect(s.note, key).toBeTruthy()
      if (s.checked === 'placeholder') expect(s.url, key).toBeNull()
    }
  })

  it('only uses sources from the one shared list', () => {
    const known = new Set<unknown>(Object.values(S))
    for (const [name, file] of files) for (const source of file.meta.sources) expect(known.has(source), `${name}: ${source.title}`).toBe(true)
  })

  it('never types the app name into this folder: it comes from the one settings file', () => {
    const sourceFiles = import.meta.glob<string>('./**/*.ts', { query: '?raw', import: 'default', eager: true })
    expect(Object.keys(sourceFiles).length).toBeGreaterThan(20)
    for (const [file, text] of Object.entries(sourceFiles)) expect(text.includes(appSettings.name), `${file} has the app name typed in. Use appSettings.name from app.settings.ts instead`).toBe(false)
    // The name still reaches the driver and the AI coach, through the settings file.
    expect(content.safety.disclaimer.long.startsWith(appSettings.name)).toBe(true)
    expect(content.aiCoach.systemPrompt).toContain(appSettings.name)
  })
})

describe('health-content: areas and check-ins', () => {
  it('has exactly the five areas, matching the colours in the settings file', () => {
    expect(content.areas.items.map((a) => a.id).sort()).toEqual([...AREA_IDS].sort())
  })

  it('has one check-in question per area, each with three answers', () => {
    expect(content.checkins.items.map((c) => c.area).sort()).toEqual([...AREA_IDS].sort())
    for (const c of content.checkins.items) expect(Object.keys(c.options)).toEqual(['1', '2', '3'])
  })

  it('points every follow-up card at a real safety card', () => {
    const cards = content.safety.cards.map((c) => c.id as string)
    for (const c of content.checkins.items) if (c.showCard) expect(cards).toContain(c.showCard)
    expect(cards).toContain(content.redFlags.emergency.card)
    expect(cards).toContain(content.redFlags.mentalHealth.card)
    expect(cards).toContain(content.sleep.shortNight.card)
  })
})

describe('health-content: safety rules', () => {
  it('always has 000 and Lifeline 13 11 14', () => {
    expect(content.safety.emergency.number).toBe('000')
    const lifeline = content.safety.supportLines[0]
    expect(lifeline.id).toBe('lifeline')
    expect(lifeline.number).toBe('13 11 14')
    const mh = content.safety.cards.find((c) => c.id === 'mental-health')!
    expect(mh.text).toContain('13 11 14')
    expect(mh.text).toContain('000')
    expect(mh.tel).toBe('131114')
  })

  it('lists TIACS for truckies, but never first and never as a crisis line', () => {
    const lines = content.safety.supportLines
    const tiacs = lines.find((l) => l.id === 'tiacs')!
    expect(lines.indexOf(tiacs)).toBeGreaterThan(0)
    expect(tiacs.about).toMatch(/not a crisis line/i)
    expect(unique(lines.map((l) => l.id))).toBe(true)
    for (const line of lines) {
      expect(line.tel, line.id).toMatch(/^\d+$/)
      expect(line.number.replace(/\s/g, ''), line.id).toBe(line.tel)
    }
  })

  it('only ever ties "call 000" to symptoms or danger, never to a number on its own', () => {
    // No blood pressure band tells the driver to call 000 because of the reading alone.
    for (const band of content.bloodPressure.bands) {
      if (band.advice.includes('000')) expect(band.advice, band.id).toMatch(/if you (also )?feel|if you (also )?have/i)
    }
    const veryHigh = content.bloodPressure.bands.find((b) => b.id === 'bp-very-high')!
    expect(veryHigh.advice).not.toContain('000')
    expect(veryHigh.advice).toMatch(/doctor today/)
    // The card shown with a very high reading says "see a doctor today", and 000 only with symptoms.
    const urgent = content.safety.cards.find((c) => c.id === 'urgent-doctor')!
    expect(urgent.title).not.toContain('000')
    expect(urgent.text).toMatch(/If you also have .+ call 000/)
  })

  it('says in words what each band asks for, so the message and the "action" agree', () => {
    const bands = [
      ...content.bloodPressure.bands,
      ...content.waist.bands.male,
      ...content.waist.bands.female,
      ...content.weight.bmiBands,
      ...content.sleep.averageBands,
      ...content.ausdrisk.bands,
    ]
    for (const band of bands) {
      // No card is shown for "mention", so the message itself must point the driver to their GP.
      if (band.action === 'mention' || band.action === 'gp' || band.action === 'gp-soon') expect(band.advice, band.id).toMatch(/\bGP\b/)
      if (band.action === 'urgent') expect(band.advice, band.id).toMatch(/doctor today/)
    }
  })

  it('names a real card for every action that shows one', () => {
    const cardIds = content.safety.cards.map((c) => c.id as string)
    expect(content.safety.actionCards).toEqual({ urgent: 'urgent-doctor', 'gp-soon': 'see-gp-soon', gp: 'see-gp' })
    for (const [action, card] of Object.entries(content.safety.actionCards)) {
      expect(ACTIONS as readonly string[], action).toContain(action)
      expect(cardIds, action).toContain(card)
    }
  })

  it('describes every AI reply check in plain words', () => {
    expect(content.redFlags.replyMustNotMatchPlain).toHaveLength(content.redFlags.replyMustNotMatch.length)
    for (const pattern of content.redFlags.replyMustNotMatch) expect(() => new RegExp(pattern, 'i')).not.toThrow()
  })

  it('gives no medicine advice in any safety card', () => {
    const text = JSON.stringify(content.safety.cards).toLowerCase()
    expect(text).not.toMatch(/aspirin|tablet|dose|medication/)
  })

  it('shows Lifeline after a "struggling" Mind check-in and a GP card after a "not right" body check-in', () => {
    expect(content.checkins.items.find((c) => c.area === 'mind')!.showCard).toBe('mental-health')
    expect(content.checkins.items.find((c) => c.area === 'checkups')!.showCard).toBe('body-not-right')
  })

  it('tells the AI coach the non-negotiable rules', () => {
    const p = content.aiCoach.systemPrompt
    expect(p).toMatch(/You are an AI/)
    expect(p).toMatch(/No diagnosis/)
    expect(p).toMatch(/No medicine advice/)
    expect(p).toMatch(/call 000/)
    expect(p).toMatch(/13 11 14/)
    expect(p).toMatch(/Australian English/)
    expect(content.aiCoach.notice).toMatch(/AI, not a person/)
  })

  it('has reply checks that are valid patterns', () => {
    for (const pattern of content.redFlags.replyMustNotMatch) expect(() => new RegExp(pattern, 'i')).not.toThrow()
  })
})

describe('health-content: thresholds are complete and make sense', () => {
  it('blood pressure: every reading gets a light, and a red light always comes with advice to see someone', () => {
    const bands = content.bloodPressure.bands.map((b) => bpBandSchema.parse(b))
    const last = bands[bands.length - 1]!
    expect(last.systolic ?? last.diastolic).toBeUndefined() // the catch-all "healthy range" band
    for (const b of bands) if (b.light === 'red') expect(['gp', 'gp-soon', 'urgent']).toContain(b.action)
    expect(unique(bands.map((b) => b.id))).toBe(true)
  })

  it.each([
    ['waist (male)', () => content.waist.bands.male, 40, 250],
    ['waist (female)', () => content.waist.bands.female, 40, 250],
    ['weight (BMI)', () => content.weight.bmiBands, 10, 80],
    ['sleep (average hours)', () => content.sleep.averageBands, 0, 16],
    ['AUSDRISK score', () => content.ausdrisk.bands, 0, 40],
  ] as const)('%s: no gaps, and red always says see your GP', (_name, get, min, max) => {
    const bands = get().map((b) => valueBandSchema.parse(b))
    expect(coversEverything(bands.map((b) => b.range), min, max)).toBeNull()
    for (const b of bands) {
      expect(LIGHTS).toContain(b.light)
      expect(ACTIONS).toContain(b.action)
      if (b.light === 'red') expect(['gp', 'gp-soon', 'urgent']).toContain(b.action)
    }
  })

  it('AUSDRISK: each waist list covers every waist size', () => {
    const { groupA, groupB } = content.ausdrisk.waist.ranges
    for (const list of [groupA.male, groupA.female, groupB.male, groupB.female]) {
      expect(coversEverything(list.map((o) => o.range), 40, 250)).toBeNull()
      expect(list.map((o) => o.points)).toEqual([0, 4, 7])
    }
  })

  it('AUSDRISK: questions and options have unique ids, and the top score fits the score box', () => {
    const q = content.ausdrisk.questions
    expect(unique(q.map((x) => x.id))).toBe(true)
    let max = 7
    for (const question of q) {
      expect(unique(question.options.map((o) => o.id))).toBe(true)
      max += Math.max(...question.options.map((o) => o.points))
    }
    expect(max).toBeLessThanOrEqual(content.ausdrisk.scoreInput.max)
    expect(max).toBe(38) // the public questionnaire's top score
  })

  it('AUSDRISK: follows the public form at the waist boundaries (exactly 100 cm is the middle band)', () => {
    const { groupA, groupB } = content.ausdrisk.waist.ranges
    const pointsFor = (list: readonly { range: NumberRule; points: number }[], cm: number) => list.find((o) => matchesRule(cm, o.range))!.points
    expect([pointsFor(groupA.male, 89.9), pointsFor(groupA.male, 90), pointsFor(groupA.male, 100), pointsFor(groupA.male, 100.1)]).toEqual([0, 4, 4, 7])
    expect([pointsFor(groupA.female, 79.9), pointsFor(groupA.female, 80), pointsFor(groupA.female, 90), pointsFor(groupA.female, 90.1)]).toEqual([0, 4, 4, 7])
    expect([pointsFor(groupB.male, 101.9), pointsFor(groupB.male, 102), pointsFor(groupB.male, 110), pointsFor(groupB.male, 110.1)]).toEqual([0, 4, 4, 7])
    expect([pointsFor(groupB.female, 87.9), pointsFor(groupB.female, 88), pointsFor(groupB.female, 100), pointsFor(groupB.female, 100.1)]).toEqual([0, 4, 4, 7])
  })

  it('AUSDRISK: asks which waist list to use, without adding points, and says it is not a diagnosis', () => {
    const q = content.ausdrisk.waist.groupQuestion
    expect(q.options.map((o) => o.group).sort()).toEqual(['groupA', 'groupB'])
    expect(content.ausdrisk.questions.map((x) => x.id as string)).not.toContain(q.id)
    expect(content.ausdrisk.notes.join(' ')).toMatch(/not a test/i)
    expect(content.ausdrisk.notes.join(' ')).toMatch(/under 25/)
    for (const band of content.ausdrisk.bands) expect(band.advice.toLowerCase(), band.id).not.toMatch(/you have diabetes|you do not have diabetes/)
    expect(content.ausdrisk.bands.find((b) => b.id === 'low')!.advice).toMatch(/not an all-clear/)
  })
})

describe('health-content: programs, tasks, routines and habits fit together', () => {
  const taskList = content.tasks.items
  const routineIds = content.routines.items.map((r) => r.id as string)

  it('has unique ids', () => {
    expect(unique(taskList.map((t) => t.id))).toBe(true)
    expect(unique(routineIds)).toBe(true)
    expect(unique(content.habits.items.map((h) => h.key))).toBe(true)
    expect(unique(content.programs.items.map((p) => p.id))).toBe(true)
  })

  it('uses only real areas and shifts', () => {
    for (const t of taskList) {
      expect(AREA_IDS).toContain(t.area)
      for (const s of t.shifts) expect(SHIFTS).toContain(s)
    }
    for (const h of content.habits.items) expect(AREA_IDS).toContain(h.area)
    expect(content.shiftTips.shifts.map((s) => s.shift).sort()).toEqual([...SHIFTS].sort())
  })

  it('has at least two tasks for every area on every shift, so three tasks can always be found', () => {
    for (const area of AREA_IDS) {
      for (const shift of SHIFTS) {
        const n = taskList.filter((t) => t.area === area && (t.shifts as readonly string[]).includes(shift)).length
        expect(n, `${area} on ${shift}`).toBeGreaterThanOrEqual(2)
      }
    }
  })

  it('links programs to real routines and areas', () => {
    expect(content.programs.items.map((p) => p.id as string)).toContain(content.programs.defaultProgramId)
    for (const p of content.programs.items) {
      for (const r of p.routines) expect(routineIds).toContain(r)
      for (const day of p.plan) {
        expect(day).toHaveLength(3)
        for (const area of day) expect(AREA_IDS).toContain(area)
      }
    }
  })

  it('keeps routines to about 5 minutes with short steps', () => {
    for (const r of content.routines.items) {
      const seconds = r.steps.reduce((sum, s) => sum + s.seconds, 0)
      expect(seconds, r.id).toBeGreaterThanOrEqual(240)
      expect(seconds, r.id).toBeLessThanOrEqual(330)
      expect(unique(r.steps.map((s) => s.id))).toBe(true)
    }
  })

  it('uses ids the database accepts (lower case letters, numbers, dashes)', () => {
    const ok = /^[a-z0-9][a-z0-9_.-]{0,63}$/
    for (const t of taskList) expect(t.id).toMatch(ok)
    for (const id of routineIds) expect(id).toMatch(ok)
    for (const h of content.habits.items) expect(h.key).toMatch(ok)
    for (const p of content.programs.items) expect(p.id).toMatch(ok)
  })
})

describe('health-content: the pit stop', () => {
  const routineIds = content.routines.items.map((r) => r.id as string)
  const lists = [...content.pitStop.moments.map((m) => ({ name: m.id as string, routines: m.routines as readonly string[] })), { name: 'day off', routines: content.pitStop.dayOff.routines as readonly string[] }]

  it('only offers real routines, with no repeats in a list', () => {
    for (const list of lists) {
      expect(list.routines.length, list.name).toBeGreaterThan(0)
      expect(unique(list.routines), list.name).toBe(true)
      for (const id of list.routines) expect(routineIds, list.name).toContain(id)
    }
  })

  it('asks about the three parts of a shift, and every shift has a meal line for each', () => {
    const moments = content.pitStop.moments.map((m) => m.id as string)
    expect(moments).toEqual(['start', 'break', 'end'])
    for (const shift of content.shiftTips.shifts) {
      expect(shift.mealPlan.map((meal) => meal.moment as string), shift.shift).toEqual(moments)
    }
  })

  it('goes gently with a seated routine, and points at a real area and a real safety card', () => {
    const cards = content.safety.cards.map((c) => c.id as string)
    expect(content.pitStop.goGently.length).toBeGreaterThan(0)
    for (const rule of content.pitStop.goGently) {
      expect(AREA_IDS).toContain(rule.area)
      const routine = content.routines.items.find((r) => r.id === rule.routine)
      expect(routine?.where, rule.area).toBe('seat')
      if (rule.showCard) expect(cards).toContain(rule.showCard)
    }
  })

  it('shows a "see your GP" card again, and no other routine, when the body does not feel right', () => {
    const rule = content.pitStop.goGently.find((g) => g.area === 'checkups')!
    expect(rule.onlyThis).toBe(true)
    expect(rule.showCard).toBe(content.checkins.items.find((i) => i.area === 'checkups')!.showCard)
    // That rule comes first, so it wins over the others.
    expect(content.pitStop.goGently[0]).toBe(rule)
  })
})

describe('health-content: food guide', () => {
  it('marks every pick as needing a check, with a traffic light', () => {
    for (const venue of content.foodGuide.venues) {
      expect(content.foodGuide.venueTypes.map((t) => t.id as string)).toContain(venue.type)
      expect(unique(venue.items.map((i) => i.id))).toBe(true)
      for (const item of venue.items) {
        // A pick keeps its "needs checking" label until the whole guide has been reviewed (see README.md).
        const guide: ContentMeta = content.foodGuide.meta
        if (guide.review !== 'clinically-reviewed') expect(item.needsChecking, `${venue.id}: ${item.id}`).toBe(true)
        expect(LIGHTS).toContain(item.light)
      }
    }
  })

  it('sends each brand on the Stops map to a real page of the guide', () => {
    const venues = content.foodGuide.venues.map((v) => v.id as string)
    const types = content.foodGuide.venueTypes.map((t) => t.id as string)
    const { brands, otherwise } = content.foodGuide.atStops
    expect(unique(brands.map((b) => b.sign))).toBe(true)
    for (const b of brands) {
      expect(venues, b.sign).toContain(b.venue)
      // Written the way the app compares them: lower case, dashes for spaces.
      expect(b.sign).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    }
    expect(types).toContain(otherwise.services)
    expect(types).toContain(otherwise.fuel)
  })

  it('never mentions calories or kilojoules', () => {
    const text = JSON.stringify(content.foodGuide).toLowerCase()
    expect(text).not.toMatch(/calorie|kilojoule|\bkj\b|\bkcal\b/)
  })
})

describe('health-content: plain language', () => {
  it('keeps daily tasks short enough to read at a glance', () => {
    for (const t of content.tasks.items) expect(t.text.length, t.id).toBeLessThanOrEqual(75)
  })
})

describe('health-content: other languages can be added later', () => {
  it('swaps in translated text by address and leaves numbers alone', () => {
    const translated = localise('safety', content.safety, { 'safety.cards.see-gp.title': 'Gặp bác sĩ' })
    expect(translated.cards.find((c) => c.id === 'see-gp')!.title).toBe('Gặp bác sĩ')
    expect(translated.cards.find((c) => c.id === 'call-000')!.title).toBe('Call 000 now')
    expect(translated.emergency.number).toBe('000')
  })

  it('can list every piece of text with its address', () => {
    const list = listText('tasks', content.tasks)
    expect(list['tasks.items.eat-water-bottle.text']).toBe('Fill your water bottle before you roll.')
  })

  it('gives translators the wording only, never the short codes, phone numbers or red-flag lists', () => {
    const safetyWords = listWording('safety', content.safety)
    expect(safetyWords['safety.cards.see-gp.title']).toBe('See your GP')
    expect(safetyWords['safety.supportLines.lifeline.hours']).toBe('24 hours, every day')
    // Codes and numbers are left out, so they cannot be changed by a translation.
    for (const address of ['safety.cards.see-gp.id', 'safety.cards.see-gp.tone', 'safety.cards.call-000.tel', 'safety.supportLines.lifeline.number', 'safety.supportLines.lifeline.sms', 'safety.emergency.number', 'safety.actionCards.gp']) {
      expect(listText('safety', content.safety)[address], address).toBeDefined()
      expect(safetyWords[address], address).toBeUndefined()
    }
    expect(listWording('ausdrisk', content.ausdrisk)['ausdrisk.waist.groupQuestion.options.yes.group']).toBeUndefined()
    expect(listWording('tasks', content.tasks)['tasks.items.eat-water-bottle.when']).toBeUndefined()
    expect(listWording('shift-tips', content.shiftTips)['shift-tips.shifts.night.mealPlan.0.when']).toBe('Before you start')
    // These need their own work in each language (see README.md).
    const coachWords = Object.keys({ ...listWording('red-flags', content.redFlags), ...listWording('ai-coach', content.aiCoach) })
    expect(coachWords.filter((a) => a.includes('.phrases.') || a.includes('replyMustNotMatch.') || a.endsWith('.systemPrompt'))).toEqual([])
    expect(coachWords).toContain('red-flags.medicine.reply')
    expect(coachWords).toContain('ai-coach.notice')
  })

  it('only lets a translation change wording that exists', () => {
    const translatable = new Set(files.flatMap(([, file]) => Object.keys(listWording(file.meta.id, file))))
    for (const [locale, overlay] of Object.entries(overlays)) {
      for (const [address, text] of Object.entries(overlay)) {
        expect(translatable.has(address), `${locale}: "${address}" is not wording that can be translated. Check the spelling against the translation template.`).toBe(true)
        expect(text.trim().length, `${locale}: "${address}" is empty`).toBeGreaterThan(0)
      }
    }
  })
})

describe('health-content: added after the evidence review', () => {
  it('free phone coaching: every service has a number that can be dialled, and a translation cannot change it', () => {
    const c = content.phoneCoaching
    expect(unique(c.services.map((s) => s.id))).toBe(true)
    expect(unique(c.services.map((s) => s.place))).toBe(true)
    for (const s of c.services) {
      expect(s.tel, s.id).toMatch(/^1[38]\d{4,9}$/)
      expect(s.phone.replace(/\s/g, ''), s.id).toBe(s.tel)
      expect(s.who.length, s.id).toBeGreaterThan(10)
    }
    const words = listWording('phone-coaching', c)
    expect(words['phone-coaching.services.nsw.who']).toBeDefined()
    expect(words['phone-coaching.services.nsw.phone']).toBeUndefined()
    expect(words['phone-coaching.services.nsw.tel']).toBeUndefined()
    // The app only lists these services. It must say it tells them nothing, and that a coach is not a GP.
    expect(c.notes.join(' ')).toMatch(/tells them nothing about you/)
    expect(c.notes.join(' ')).toMatch(/does not replace your GP/)
  })

  it('evidence page: says plainly that the app is not proven, and never claims more than "a study found"', () => {
    const c = content.evidence
    expect(c.honest.text).toMatch(/No app like this one has been proven to work/)
    expect(unique(c.findings.map((f) => f.id))).toBe(true)
    expect(unique(c.gaps.points.map((p) => p.id))).toBe(true)
    expect(c.findings.length).toBeGreaterThanOrEqual(5)
    for (const f of c.findings) {
      expect(f.found, f.id).toMatch(/study|studies|trial|review/i)
      expect(f.from, f.id).toMatch(/\b(19|20)\d{2}\b/)
      expect(f.app.length, f.id).toBeGreaterThan(20)
      // No promises, and nothing that reads as advice about a medicine or a diagnosis.
      expect(`${f.title} ${f.found} ${f.app}`, f.id).not.toMatch(/\b(proven|proves|guarantee[sd]?|cures?|will prevent|you have|you should take)\b/i)
    }
    expect(c.why.from).toMatch(/\b20\d{2}\b/)
  })

  it('evidence page: ideas only, never another program\'s name', () => {
    // The brief: "Copy ideas only. Never copy their names, logos, wording, screens or look."
    const shown = JSON.stringify({ ...content.evidence, meta: undefined })
    expect(shown).not.toMatch(/Rolling Strong|Offshift|Project 61|Fit 2 Drive|\bSHIFT\b|Jawbone|Fitbit/)
  })

  it('snoring tip: every work shift has one, it points to a GP and it does not diagnose', () => {
    for (const shift of ['day', 'night', 'longhaul']) {
      const tips = content.shiftTips.shifts.find((s) => s.shift === shift)!.tips
      const snoring = tips.filter((tip) => /snoring/i.test(tip.text))
      expect(snoring, shift).toHaveLength(1)
      expect(snoring[0]!.text).toMatch(/\bGP\b/)
      expect(snoring[0]!.text).toMatch(/can be signs of/)
      expect(snoring[0]!.text).not.toMatch(/you have|you might have|you probably/i)
    }
    for (const shift of content.shiftTips.shifts) expect(unique(shift.tips.map((tip) => tip.id)), shift.shift).toBe(true)
  })

  it('brisk bursts routine: stays at a pace the driver can talk at, and makes no promise', () => {
    const routine = content.routines.items.find((r) => r.id === 'brisk-bursts')!
    const words = routine.steps.map((s) => `${s.title} ${s.text}`).join(' ')
    expect(words).toMatch(/still be able to talk/)
    expect(words).toMatch(/not flat out/)
    expect(words).not.toMatch(/sprint|as hard as you can|maximum|all out/i)
    expect(content.programs.items.find((p) => p.id === 'move-more')!.routines).toContain('brisk-bursts')
  })

  it('AI coach: is told how to handle snoring, GP visits, missed days and privacy questions', () => {
    const p = content.aiCoach.systemPrompt
    expect(p).toMatch(/Snoring and tiredness: .*GP.*sleep study/)
    expect(p).toMatch(/Do not say whether they have sleep apnoea/)
    expect(p).toMatch(/Do not say what it could mean for their licence/)
    expect(p).toMatch(/Never suggest putting it off/)
    expect(p).toMatch(/No guilt and no catching up/)
    expect(p).toMatch(/employers only ever see totals for groups, never one person/)
    expect(p).toMatch(/Do not give their phone numbers/)
    // The prompt itself gives none of the coaching lines' numbers.
    for (const s of content.phoneCoaching.services) expect(p, s.id).not.toContain(s.phone)
  })

  it('GP list: every topic has a question to ask, and the reminders can never be put off for "see a doctor today"', () => {
    const c = content.followUp
    expect(unique(c.topics.map((topic) => topic.id))).toBe(true)
    for (const topic of c.topics) expect(topic.ask, topic.id).toMatch(/\?$/)
    expect(Object.keys(c.timing.snoozeDays).sort()).toEqual(['gp', 'gp-soon'])
    expect(c.timing.snoozeDays['gp-soon']).toBeLessThan(c.timing.snoozeDays.gp)
    expect(c.screen.heartAsk).toMatch(/Heart Health Check\?$/)
    expect(c.screen.privacy).toMatch(/never sends it to a GP, your employer or anyone else/)
    expect(c.findGp.tel).toBe(content.safety.supportLines.find((line) => line.id === 'healthdirect')?.tel ?? c.findGp.tel)
  })
})

describe('health-content: the three lights and the one change', () => {
  const lights = content.frontDoor.goals
  const change = content.oneChange
  const habit = (key: string) => content.habits.items.find((h) => h.key === key)

  it('three lights: Sleep, Diabetes risk and Blood pressure, each with a first check that says how long it takes', () => {
    expect(lights.map((light) => light.id)).toEqual(['sleep', 'diabetes', 'bp'])
    for (const light of lights) {
      expect(light.check.text, light.id).toMatch(/\.$/)
      expect(Number.isInteger(light.check.minutes) && light.check.minutes >= 1, light.id).toBe(true)
      // Every number in the group is one the app can turn into a light, and the optional ones are in the group.
      for (const optional of light.optional) expect(light.members as readonly string[], light.id).toContain(optional)
      for (const id of light.programs) expect(content.programs.items.map((p): string => p.id), light.id).toContain(id)
    }
    // No number sits under two lights.
    expect(unique(lights.flatMap((light): string[] => [...light.members]))).toBe(true)
  })

  it('three lights: the welcome button names the first check and its minutes, so they must stay in step', async () => {
    // The button's wording lives with the rest of the screen wording, outside this folder.
    const wording = (await import('../src/locales/en-AU/auth.json')).default
    const first = lights[0]
    expect(first.id).toBe('sleep')
    expect(wording.startCheckThree).toContain(`${first.check.minutes}-minute`)
    expect(wording.startCheckThree.toLowerCase()).toContain(first.name.toLowerCase())
  })

  it('one change: offers real habits for each light, in the order of the lights, with no repeats in a group', () => {
    expect(change.lights.map((light) => light.goal)).toEqual(lights.map((light) => light.id))
    for (const light of change.lights) {
      expect(light.options.length, light.goal).toBeGreaterThanOrEqual(2)
      expect(unique(light.options.map((option): string => option.habit)), light.goal).toBe(true)
      for (const option of light.options) expect(habit(option.habit), option.habit).toBeDefined()
    }
    expect(Number.isInteger(change.weekDays) && change.weekDays >= 3).toBe(true)
  })

  it('one change: every "why" line is one short sentence that makes no promise and gives no medicine advice', () => {
    for (const light of change.lights) {
      for (const option of light.options) {
        const lines = [option.why, ...('note' in option ? [option.note] : [])]
        for (const line of lines) {
          expect(line.length, line).toBeLessThanOrEqual(90)
          // "can" and "helps", never "will": no habit is promised to change a light.
          expect(line, line).not.toMatch(/\b(will|cures?|prevents?|reverses?|guarantees?|fix(es)?|treats?)\b/i)
          expect(line, line).not.toMatch(/\b(tablets?|medicines?|medication|dose|pills?|mg)\b/i)
        }
        expect(option.why, option.habit).toMatch(/^[^.?!]+\.$/)
      }
    }
    // Nothing on the card talks about a result such as weight. The card is about doing the habit.
    const everyLine = [change.title, change.intro, change.startHere, change.review.title, change.review.text, ...change.lights.flatMap((light) => [light.lead, ...light.options.map((option): string => option.why)])]
    for (const line of everyLine) expect(line, line).not.toMatch(/\b(lose weight|kilos?|kg|score)\b/i)
  })

  it('one change: cutting back on alcohol comes with a line about seeing a GP first, and gives no number of drinks', () => {
    const alcohol = change.lights.flatMap((light) => light.options.filter((option) => option.habit === 'alcohol-free-day'))
    expect(alcohol.length).toBeGreaterThan(0)
    for (const option of alcohol) {
      expect('note' in option ? option.note : '').toMatch(/GP/)
      expect(`${option.why} ${'note' in option ? option.note : ''}`).not.toMatch(/\d/)
    }
  })

  it('one change: the week review never calls a week a failure', () => {
    for (const line of [change.review.title, change.review.text, change.intro]) expect(line, line).not.toMatch(/\b(fail(ed|ure)?|missed|behind|only|should have|must)\b/i)
    expect(change.review.text).toMatch(/Either is fine\.$/)
  })
})
