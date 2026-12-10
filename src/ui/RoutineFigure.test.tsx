/**
 * The moving stick-person drawing shown with each step of a 5-minute routine.
 *
 * These tests check that every picture a routine asks for can be drawn, that a drawing
 * never contains a broken number, and that it stands still when it should: while the
 * routine is paused, or when the phone is set to "reduce motion".
 */
import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ROUTINE_PICTURE_IDS, routinePictures } from '../../health-content/routine-pictures.ts'
import { routines } from '../../health-content/routines.ts'
import { contentFingerprint, metaSchema } from '../../health-content/schema.ts'
import { RoutineFigure } from './RoutineFigure.tsx'

/** Every picture name that a step of any routine asks for. */
const USED = new Set<string>(routines.items.flatMap((routine) => routine.steps.map((step) => step.picture)))

/**
 * A pretend animation clock. It collects the drawing's requests for "the next frame"
 * so a test can count them, and can play them at any time it likes.
 */
function pretendClock() {
  let lastId = 0
  const waiting = new Map<number, FrameRequestCallback>()
  const request = vi.fn((callback: FrameRequestCallback) => {
    lastId += 1
    waiting.set(lastId, callback)
    return lastId
  })
  const cancel = vi.fn((id: number) => {
    waiting.delete(id)
  })
  vi.stubGlobal('requestAnimationFrame', request)
  vi.stubGlobal('cancelAnimationFrame', cancel)
  return {
    request,
    cancel,
    /** The id the drawing was given for the frame it is waiting for now. */
    lastId: () => lastId,
    stillWaiting: () => waiting.size,
    /** Plays the frame the drawing is waiting for, as if the clock read this many milliseconds. */
    play(ms: number) {
      const due = [...waiting.values()]
      waiting.clear()
      act(() => due.forEach((callback) => callback(ms)))
    },
  }
}

/** Makes the browser say the phone is (or is not) set to reduce motion. */
function phoneSetToReduceMotion(reduce: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({ matches: reduce && query.includes('reduce'), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  )
}

const everyPart = (svg: Element): Element[] => [svg, ...svg.querySelectorAll('*')]

/**
 * A drawing written out part by part, so that two drawings can be compared.
 * (The settings of each part are put in a-to-z order, because the browser may list them in any order.)
 */
const writtenOut = (svg: Element): string[] =>
  everyPart(svg)
    .slice(1)
    .map((part) => [part.tagName, ...Array.from(part.attributes, ({ name, value }) => `${name}=${value}`).sort()].join(' '))

/** Settings of a drawing that must be one plain number. The second list must also not be negative. */
const ONE_NUMBER = ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'opacity', 'fill-opacity']
const NOT_NEGATIVE = ['r', 'rx', 'ry', 'width', 'height', 'stroke-width']

/** Anything in the drawing that is not a real number where a number belongs. An empty list is a healthy drawing. */
function brokenNumbers(svg: Element): string[] {
  const broken: string[] = []
  for (const part of everyPart(svg)) {
    for (const { name, value } of Array.from(part.attributes)) {
      const shown = `<${part.tagName} ${name}="${value}">`
      if (/NaN|Infinity|undefined|null/.test(value)) broken.push(shown)
      else if (ONE_NUMBER.includes(name) && !Number.isFinite(Number(value))) broken.push(shown)
      else if (NOT_NEGATIVE.includes(name) && !(Number.isFinite(Number(value)) && Number(value) >= 0)) broken.push(shown)
      else if (name === 'points' && !value.split(/[ ,]+/).every((n) => n !== '' && Number.isFinite(Number(n)))) broken.push(shown)
    }
  }
  return broken
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('The pictures for the routines', () => {
  it('has a drawing for every picture a routine step asks for', () => {
    const missing = [...USED].filter((id) => !Object.hasOwn(routinePictures.items, id))
    expect(missing).toEqual([])
  })

  it('has no drawing left over that no routine step uses', () => {
    expect(ROUTINE_PICTURE_IDS.filter((id) => !USED.has(id))).toEqual([])
    expect(ROUTINE_PICTURE_IDS).toEqual(Object.keys(routinePictures.items))
  })

  it('is plain data with a source and a review status, like every other health-content file', () => {
    const meta = metaSchema.parse(routinePictures.meta)
    expect(meta.id).toBe('routine-pictures')
    expect(meta.sources.length).toBeGreaterThan(0)
    // Plain data only: it reads the same after being written out as text and read back.
    // The review fingerprint relies on that.
    expect(JSON.parse(JSON.stringify(routinePictures.items))).toEqual(routinePictures.items)
    expect(contentFingerprint(routinePictures)).toMatch(/^[0-9a-f]{8}$/)
  })

  it('says in plain words what every drawing shows, and gives it at least two poses to move between', () => {
    for (const id of ROUTINE_PICTURE_IDS) {
      const picture = routinePictures.items[id]
      expect(picture.shows.length, id).toBeGreaterThan(20)
      expect(picture.poses.length, id).toBeGreaterThanOrEqual(2)
      expect(picture.poses.length, id).toBeLessThanOrEqual(4)
      expect(picture.loop, id).toBeGreaterThan(0)
    }
  })
})

describe('The routine drawing', () => {
  it.each(ROUTINE_PICTURE_IDS)('draws "%s" with its label, moves, and never draws a broken number', (id) => {
    const clock = pretendClock()
    const label = `Drawing of ${id}`
    render(<RoutineFigure picture={id} label={label} />)

    const svg = screen.getByRole('img', { name: label })
    expect(svg.tagName.toLowerCase()).toBe('svg')
    expect(svg).toHaveAttribute('viewBox', '0 0 320 180')
    expect(brokenNumbers(svg)).toEqual([])

    // Play a little more than two rounds of the movement, 40 frames, and look at every frame.
    const firstFrame = svg.innerHTML
    const frames = new Set([firstFrame])
    const loopMs = routinePictures.items[id].loop * 1000
    for (let frame = 0; frame <= 40; frame += 1) {
      clock.play((frame / 40) * loopMs * 2.1)
      expect(brokenNumbers(svg)).toEqual([])
      frames.add(svg.innerHTML)
    }
    // The person really moved.
    expect(frames.size).toBeGreaterThan(5)
  })

  it('takes every colour from the theme, and uses red only for the stop sign', () => {
    const filledShapes = ['circle', 'ellipse', 'rect', 'polygon', 'polyline', 'path']
    for (const id of ROUTINE_PICTURE_IDS) {
      const { unmount } = render(<RoutineFigure picture={id} label={id} paused />)
      const parts = everyPart(screen.getByRole('img', { name: id }))
      const colours = new Set(parts.flatMap((part) => [part.getAttribute('fill'), part.getAttribute('stroke')].filter((colour) => colour !== null)))
      // Only "no colour", the colour of the text around the drawing, or a colour named by the theme.
      for (const colour of colours) expect(colour, id).toMatch(/^(none|currentColor|var\(--[a-z-]+(, var\(--[a-z-]+\))?\))$/)
      // The traffic-light colours mean "your health reading" everywhere else in the app.
      const trafficLight = [...colours].filter((colour) => /--c-(green|amber|red)/.test(colour))
      expect(trafficLight, id).toEqual(id === 'stop' ? ['var(--c-red)'] : [])
      // A shape with no fill colour of its own, or from the group it sits in, would be painted plain black.
      for (const part of parts) {
        if (filledShapes.includes(part.tagName.toLowerCase())) expect(part.closest('[fill]'), `${id} <${part.tagName}>`).not.toBeNull()
      }
      unmount()
    }
  })

  it('keeps asking for the next frame while it is playing', () => {
    const clock = pretendClock()
    render(<RoutineFigure picture="march" label="Marching" />)
    expect(clock.request).toHaveBeenCalledTimes(1)
    clock.play(0)
    clock.play(500)
    expect(clock.request).toHaveBeenCalledTimes(3)
  })

  it('asks for no animation frames while paused, and shows one clear pose', () => {
    const clock = pretendClock()
    render(<RoutineFigure picture="march" label="Marching" paused />)
    expect(clock.request).not.toHaveBeenCalled()
    const svg = screen.getByRole('img', { name: 'Marching' })
    expect(svg.querySelectorAll('polyline').length).toBeGreaterThan(4)
    expect(brokenNumbers(svg)).toEqual([])
  })

  it('stands still on the same pose every time it is paused', () => {
    const clock = pretendClock()
    const { rerender } = render(<RoutineFigure picture="squat" label="Squat" paused />)
    const pose = writtenOut(screen.getByRole('img', { name: 'Squat' }))

    // Play for a while, then pause again: the person goes back to the same clear pose.
    rerender(<RoutineFigure picture="squat" label="Squat" />)
    clock.play(0)
    clock.play(1700)
    expect(writtenOut(screen.getByRole('img', { name: 'Squat' }))).not.toEqual(pose)
    rerender(<RoutineFigure picture="squat" label="Squat" paused />)
    expect(writtenOut(screen.getByRole('img', { name: 'Squat' }))).toEqual(pose)
  })

  it('starts moving from the same clear pose it shows while paused, so nothing jumps', () => {
    const clock = pretendClock()
    for (const id of ROUTINE_PICTURE_IDS) {
      const { rerender, unmount } = render(<RoutineFigure picture={id} label={id} paused />)
      const pausedPose = writtenOut(screen.getByRole('img', { name: id }))
      rerender(<RoutineFigure picture={id} label={id} />)
      expect(writtenOut(screen.getByRole('img', { name: id })), id).toEqual(pausedPose)
      clock.play(5000)
      expect(writtenOut(screen.getByRole('img', { name: id })), id).toEqual(pausedPose)
      unmount()
    }
  })

  it('asks for no animation frames when the phone is set to reduce motion', () => {
    const clock = pretendClock()
    phoneSetToReduceMotion(true)
    render(<RoutineFigure picture="walk" label="Walking" />)
    expect(clock.request).not.toHaveBeenCalled()
    expect(brokenNumbers(screen.getByRole('img', { name: 'Walking' }))).toEqual([])
  })

  it('plays as usual when the phone is not set to reduce motion', () => {
    const clock = pretendClock()
    phoneSetToReduceMotion(false)
    render(<RoutineFigure picture="walk" label="Walking" />)
    expect(clock.request).toHaveBeenCalledTimes(1)
  })

  it('stops asking for frames when it leaves the screen', () => {
    const clock = pretendClock()
    const { unmount } = render(<RoutineFigure picture="hips" label="Hip circles" />)
    clock.play(0)
    clock.play(400)
    const waitingFor = clock.lastId()
    expect(clock.stillWaiting()).toBe(1)

    unmount()
    expect(clock.cancel).toHaveBeenCalledWith(waitingFor)
    expect(clock.stillWaiting()).toBe(0)
    expect(clock.request).toHaveBeenCalledTimes(3)
  })

  it('stops the animation when the routine is paused part-way through', () => {
    const clock = pretendClock()
    const { rerender } = render(<RoutineFigure picture="hips" label="Hip circles" />)
    clock.play(0)
    clock.play(400)
    const waitingFor = clock.lastId()

    rerender(<RoutineFigure picture="hips" label="Hip circles" paused />)
    expect(clock.cancel).toHaveBeenCalledWith(waitingFor)
    expect(clock.stillWaiting()).toBe(0)
    expect(clock.request).toHaveBeenCalledTimes(3)
  })

  it('starts the next picture from its beginning', () => {
    const clock = pretendClock()
    const { rerender } = render(<RoutineFigure picture="reach" label="Step" />)
    clock.play(0)
    clock.play(3000)
    rerender(<RoutineFigure picture="squat" label="Step" />)
    const afterSwap = writtenOut(screen.getByRole('img', { name: 'Step' }))

    // A squat that has only just appeared looks the same as this one, which followed another picture.
    render(<RoutineFigure picture="squat" label="Fresh" />)
    expect(afterSwap).toEqual(writtenOut(screen.getByRole('img', { name: 'Fresh' })))
  })

  it.each(['no-such-picture', '', 'constructor', '__proto__'])('draws a plain standing person for the unknown picture name "%s"', (name) => {
    const clock = pretendClock()
    render(<RoutineFigure picture={name} label="A drawing" />)
    const svg = screen.getByRole('img', { name: 'A drawing' })
    expect(svg.querySelectorAll('circle').length).toBeGreaterThan(0)
    expect(svg.querySelectorAll('polyline').length).toBeGreaterThan(4)
    expect(brokenNumbers(svg)).toEqual([])
    // There is nothing to move, so it asks for no animation frames either.
    expect(clock.request).not.toHaveBeenCalled()
  })
})
