/**
 * The moving drawing for one step of a 5-minute routine: a simple stick person who
 * slowly shows the movement, so a tired driver can copy it at a glance.
 *
 * What each drawing shows (the poses, the timing, the truck or seat beside the person)
 * is written in health-content/routine-pictures.ts. This file only knows how to draw:
 *
 *   1. PLAN    read a picture's poses once and work out when each one is reached
 *   2. BLEND   for the time on the clock, glide the numbers from one pose to the next
 *   3. SOLVE   turn those numbers (the angle of each body part) into positions on the page
 *   4. DRAW    draw the person and the things around them as one small picture
 *
 * The drawing stands still on one clear pose when the routine is paused, or when the
 * phone is set to "reduce motion".
 *
 * Colours come from the app's theme, so the drawing works in the night and day looks:
 * the body uses the colour of the text around it, the moving part uses the brand colour,
 * and the surroundings use the soft grey colours. Red is only used for the stop sign.
 */
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { content } from '../../health-content/index.ts'
import type { RoutinePart, RoutinePicture, RoutinePosture, RoutineProp, RoutineTouch, TouchSpot } from '../../health-content/routine-pictures.ts'

// ---------------------------------------------------------------------------
// Sizes and colours
// ---------------------------------------------------------------------------

/** The picture is drawn on a 320 by 180 page (16:9) and scaled to fit wherever it is shown. */
const PAGE = { width: 320, height: 180 }
/** How far down the page the ground is. */
const GROUND = 168

/** The length of each body part, in page units. */
const BODY = { trunk: 42, neck: 18, head: 13, upperArm: 23, forearm: 20, hand: 7.5, thigh: 31, shin: 31, toe: 12, heel: 3.5, sole: 5.5, shoulder: 15.5, hip: 8 }
/** How thick each body part is drawn. Bold, like a road sign. */
const THICK = { arm: 11.5, leg: 13, trunk: 21, foot: 11, gap: 4.5 }
const LEG = BODY.thigh + BODY.shin

const INK = 'currentColor'
const ACCENT = 'var(--c-brand)'
const SOFT = 'var(--c-muted)'
const FAINT = 'var(--c-border)'
const STOP_RED = 'var(--c-red)'
/** The colour behind the drawing. It is used to leave a thin gap around a limb that crosses the body. */
const PAPER = 'var(--figure-bg, var(--c-surface))'
/** Limbs on the far side of the body are drawn fainter. */
const FAR = 0.55

type RoutineScene = RoutinePicture['scene']

interface Point {
  x: number
  y: number
}

/** Where the hips sit on the page in each scene, and how the person is turned. */
const SCENES: Record<RoutineScene, { side: boolean; lying: boolean; home: Point }> = {
  'stand-side': { side: true, lying: false, home: { x: 160, y: GROUND - BODY.sole - LEG } },
  'stand-front': { side: false, lying: false, home: { x: 160, y: GROUND - BODY.sole - LEG } },
  'sit-side': { side: true, lying: false, home: { x: 140, y: GROUND - BODY.sole - BODY.shin } },
  'sit-front': { side: false, lying: false, home: { x: 160, y: 124 } },
  'lie-side': { side: true, lying: true, home: { x: 172, y: 115.5 } },
  'lie-above': { side: false, lying: true, home: { x: 164, y: 90 } },
}

/** Where the truck's handle is, measured from where the person's hips start. */
const TRUCK_HANDLE: Point = { x: 41, y: -22 }

// ---------------------------------------------------------------------------
// Small helpers for points and angles
// ---------------------------------------------------------------------------

const add = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y })
const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y })
const times = (a: Point, k: number): Point => ({ x: a.x * k, y: a.y * k })
const along = (from: Point, way: Point, distance: number): Point => ({ x: from.x + way.x * distance, y: from.y + way.y * distance })
const between = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
const length = (a: Point): number => Math.hypot(a.x, a.y)
const unit = (a: Point): Point => {
  const size = length(a)
  return size < 1e-6 ? { x: 0, y: 1 } : { x: a.x / size, y: a.y / size }
}
/** A quarter turn clockwise, as seen on the page. */
const quarterTurn = (a: Point): Point => ({ x: -a.y, y: a.x })
const radians = (degrees: number): number => (degrees * Math.PI) / 180
/** The way a stick points for a "clock" angle: 0 is straight down, 90 is ahead, 180 is up. */
const clock = (degrees: number): Point => ({ x: Math.sin(radians(degrees)), y: Math.cos(radians(degrees)) })
const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value))
/** Numbers are trimmed to two decimal places so the picture's code stays short. */
const trim = (value: number): number => Math.round(value * 100) / 100
const spot = (p: Point): string => `${trim(p.x)},${trim(p.y)}`
const spots = (points: readonly Point[]): string => points.map(spot).join(' ')

// ---------------------------------------------------------------------------
// 1. PLAN: read the poses once
// ---------------------------------------------------------------------------

/**
 * Every number in a pose, laid out in one row so that two poses can be blended
 * by blending their rows. The comments give the place of each number in the row.
 */
const AT = {
  hips: 0, // 0 across, 1 down
  trunk: 2,
  head: 3,
  turn: 4,
  shoulders: 5, // 5 across, 6 down
  armR: 7, // 7 upper arm, 8 forearm, 9 wrist
  armL: 10,
  legR: 13, // 13 thigh, 14 lower leg, 15 foot
  legL: 16,
  shortThigh: 19,
  shortShin: 20,
  dial: 21,
} as const

/** Plain standing, seen from the side and from the front. Anything a picture leaves out stays like this. */
const STANDING_SIDE = [0, 0, 0, 0, 0, 0, 0, 0, 8, 0, 0, 8, 0, 0, 0, 90, 0, 0, 90, 1, 1, 0]
const STANDING_FRONT = [0, 0, 0, 0, 0, 0, 0, 9, 3, 0, 9, 3, 0, 0, 0, 90, 0, 0, 90, 1, 1, 0]

type Limb = 'handR' | 'handL' | 'footR' | 'footL'
const LIMBS: readonly Limb[] = ['handR', 'handL', 'footR', 'footL']

interface Touch {
  spot: TouchSpot
  across: number
  down: number
}
type Touches = Record<Limb, Touch | null>
const NO_TOUCH: Touches = { handR: null, handL: null, footR: null, footL: null }

/** Copies a posture's numbers on top of a row of numbers. */
function withNumbers(row: readonly number[], posture: RoutinePosture): number[] {
  const out = [...row]
  const put = (at: number, values: readonly (number | undefined)[] | undefined) => {
    values?.forEach((value, i) => {
      if (value !== undefined) out[at + i] = value
    })
  }
  put(AT.hips, posture.hips)
  put(AT.trunk, [posture.trunk])
  put(AT.head, [posture.head])
  put(AT.turn, [posture.turn])
  put(AT.shoulders, posture.shoulders)
  put(AT.armR, posture.armR)
  put(AT.armL, posture.armL)
  put(AT.legR, posture.legR)
  put(AT.legL, posture.legL)
  put(AT.shortThigh, [posture.short?.thigh])
  put(AT.shortShin, [posture.short?.shin])
  put(AT.dial, [posture.dial])
  return out
}

/** Copies a posture's "touch" list on top of another. 'free' lets go. */
function withTouches(touches: Touches, posture: RoutinePosture): Touches {
  const out = { ...touches }
  for (const limb of LIMBS) {
    const wanted: RoutineTouch | undefined = posture.touch?.[limb]
    if (wanted === undefined) continue
    if (typeof wanted === 'string') out[limb] = wanted === 'free' ? null : { spot: wanted, across: 0, down: 0 }
    else out[limb] = wanted[0] === 'free' ? null : { spot: wanted[0], across: wanted[1], down: wanted[2] }
  }
  return out
}

/** One pose, ready to blend: its numbers, what it touches, and when it is reached. */
interface Key {
  numbers: number[]
  touches: Touches
  /** Seconds into the loop when the person starts moving towards this pose, and when the next move starts. */
  from: number
  until: number
}

interface Plan {
  picture: RoutinePicture
  side: boolean
  lying: boolean
  home: Point
  keys: Key[]
  loop: number
  /** The pose shown when the drawing is not moving. */
  still: number
  accent: ReadonlySet<RoutinePart>
  /** Where each dotted ring sits. Worked out the first time it is drawn, then kept. */
  ringCentres: Map<number, Point>
}

function makePlan(picture: RoutinePicture): Plan {
  const scene = SCENES[picture.scene]
  const start = picture.start ?? {}
  const startNumbers = withNumbers(scene.side ? STANDING_SIDE : STANDING_FRONT, start)
  const startTouches = withTouches(NO_TOUCH, start)
  const loop = Math.max(0.2, picture.loop)
  const beats = picture.poses.map((pose) => Math.max(0.01, pose.beats ?? 1))
  const allBeats = beats.reduce((sum, b) => sum + b, 0)
  let clockNow = 0
  const keys = picture.poses.map((pose, i): Key => {
    const from = clockNow
    clockNow += (loop * (beats[i] ?? 1)) / allBeats
    return { numbers: withNumbers(startNumbers, pose), touches: withTouches(startTouches, pose), from, until: clockNow }
  })
  const marked = picture.poses.findIndex((pose) => pose.still === true)
  return { picture, ...scene, keys, loop, still: marked >= 0 ? marked : keys.length - 1, accent: new Set(picture.accent ?? []), ringCentres: new Map() }
}

/** A plain standing person, for a picture name this file does not know. */
const UNKNOWN: RoutinePicture = { shows: '', scene: 'stand-front', loop: 6, props: ['ground'], poses: [{}] }

const PICTURES: Readonly<Record<string, RoutinePicture>> = content.routinePictures.items
const plans = new Map<string, Plan>()

function planFor(name: string): Plan {
  const known = Object.hasOwn(PICTURES, name) ? PICTURES[name] : undefined
  const id = known ? name : ''
  let plan = plans.get(id)
  if (!plan) {
    plan = makePlan(known ?? UNKNOWN)
    plans.set(id, plan)
  }
  return plan
}

// ---------------------------------------------------------------------------
// 2. BLEND: the numbers for one moment in time
// ---------------------------------------------------------------------------

/**
 * The person at one moment: the blended numbers, plus the two poses we are between
 * (what each one touches, and its own numbers) and how far from the first to the second we are.
 */
interface Moment {
  numbers: readonly number[]
  from: Touches
  to: Touches
  fromNumbers: readonly number[]
  toNumbers: readonly number[]
  mix: number
}

/** Slow start, slow finish, no bounce. */
const ease = (t: number): number => (1 - Math.cos(Math.PI * clamp(t, 0, 1))) / 2

/** A smooth curve through four numbers in a row, used so steady movements have no corners. */
function curve(a: number, b: number, c: number, d: number, t: number): number {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
}

function poseMoment(key: Key | undefined): Moment {
  if (!key) return { numbers: STANDING_FRONT, from: NO_TOUCH, to: NO_TOUCH, fromNumbers: STANDING_FRONT, toNumbers: STANDING_FRONT, mix: 1 }
  return { numbers: key.numbers, from: key.touches, to: key.touches, fromNumbers: key.numbers, toNumbers: key.numbers, mix: 1 }
}

function momentAt(plan: Plan, seconds: number): Moment {
  const count = plan.keys.length
  if (count < 2 || !Number.isFinite(seconds)) return poseMoment(plan.keys[plan.still])
  const time = ((seconds % plan.loop) + plan.loop) % plan.loop
  let now = plan.keys.findIndex((key) => time < key.until)
  if (now < 0) now = count - 1
  const key = (step: number): Key => plan.keys[(((now + step) % count) + count) % count]!
  const target = key(0)
  const before = key(-1)
  const span = Math.max(0.001, target.until - target.from)
  const steady = plan.picture.flow === 'steady'
  // In a steady picture the whole time is spent moving. Otherwise the last part of the time is a hold.
  const moving = steady ? span : span * (1 - clamp(plan.picture.hold ?? 0.3, 0, 0.9))
  const raw = clamp((time - target.from) / moving, 0, 1)
  const mix = steady ? raw : ease(raw)
  const numbers = target.numbers.map((to, i) => {
    const from = before.numbers[i] ?? to
    if (!steady) return from + (to - from) * mix
    // A steady picture follows a smooth curve through the pose before and the pose after as well.
    return curve(key(-2).numbers[i] ?? from, from, to, key(1).numbers[i] ?? to, mix)
  })
  return { numbers, from: before.touches, to: target.touches, fromNumbers: before.numbers, toNumbers: target.numbers, mix }
}

// ---------------------------------------------------------------------------
// 3. SOLVE: from angles to positions
// ---------------------------------------------------------------------------

interface Arm {
  shoulder: Point
  elbow: Point
  wrist: Point
  tip: Point
}
interface Leg {
  hip: Point
  knee: Point
  ankle: Point
  heel: Point
  toe: Point
}
/** Every joint of the person, measured from where the hips start (before the scene is placed on the page). */
interface Skeleton {
  pelvis: Point
  neck: Point
  head: Point
  /** The way the top of the trunk points, the way the chest faces, and the way the top of the head points. */
  up: Point
  front: Point
  headUp: Point
  armR: Arm
  armL: Arm
  legR: Leg
  legL: Leg
  turn: number
  dial: number
}

/**
 * Finds the elbow (or knee) for a two-part limb that has to reach from `root` to `tip`.
 * There are always two answers, one bent each way. `prefer` picks between them.
 * If the tip is a touch too far away the limb straightens and stretches very slightly to meet it.
 */
function bend(root: Point, tip: Point, upper: number, lower: number, prefer: (a: Point, b: Point) => Point): { mid: Point; tip: Point } {
  const way = unit(sub(tip, root))
  const gap = length(sub(tip, root))
  const full = upper + lower
  if (gap >= full) {
    const reach = Math.min(gap, full * 1.04)
    return { mid: along(root, way, (reach * upper) / full), tip: along(root, way, reach) }
  }
  const reach = Math.max(gap, Math.abs(upper - lower) + 0.01)
  const forward = (upper * upper - lower * lower + reach * reach) / (2 * reach)
  const sideways = Math.sqrt(Math.max(0, upper * upper - forward * forward))
  const base = along(root, way, forward)
  const across = quarterTurn(way)
  return { mid: prefer(along(base, across, sideways), along(base, across, -sideways)), tip: along(root, way, reach) }
}

const oneWay = (a: Point): Point => a
const otherWay = (_a: Point, b: Point): Point => b
const leftmost = (a: Point, b: Point): Point => (a.x <= b.x ? a : b)
const rightmost = (a: Point, b: Point): Point => (a.x >= b.x ? a : b)

function solve(plan: Plan, moment: Moment): Skeleton {
  const n = (at: number): number => moment.numbers[at] ?? 0
  const { side } = plan
  const stance = plan.picture.stance ?? BODY.hip

  // The trunk and head.
  const pelvis: Point = { x: n(AT.hips), y: n(AT.hips + 1) }
  const lean = n(AT.trunk)
  const tilt = lean + n(AT.head)
  const up = side ? clock(180 - lean) : { x: Math.sin(radians(lean)), y: -Math.cos(radians(lean)) }
  // In a side view "front" is the way the chest faces. In a front view it points along the shoulders, to the right of the picture.
  const front = side ? clock(90 - lean) : { x: Math.cos(radians(lean)), y: Math.sin(radians(lean)) }
  const headUp = side ? clock(180 - tilt) : { x: Math.sin(radians(tilt)), y: -Math.cos(radians(tilt)) }
  const neck = along(pelvis, up, BODY.trunk)
  const head = along(neck, headUp, BODY.neck)

  // Which way a limb's stick points. In a front view the person's right limbs are on the left of the picture.
  const aim = (right: boolean, degrees: number): Point => {
    const way = clock(degrees)
    return !side && right ? { x: -way.x, y: way.y } : way
  }
  const outward = (right: boolean): number => (side ? 0 : right ? -1 : 1)

  // Legs first, because a hand may rest on a thigh or a knee.
  const makeLeg = (right: boolean): Leg => {
    const at = right ? AT.legR : AT.legL
    const hip = along(pelvis, front, outward(right) * BODY.hip)
    const thigh = BODY.thigh * n(AT.shortThigh)
    const shin = BODY.shin * n(AT.shortShin)
    const footWay = side ? clock(n(at + 2)) : { x: outward(right) * 0.85, y: 0.5 }
    let knee = along(hip, aim(right, n(at)), thigh)
    let ankle = along(knee, aim(right, n(at + 1)), shin)
    const limb: Limb = right ? 'footR' : 'footL'
    // Where the ankle is in a pose that leaves the foot free: that pose's own leg angles, from today's hip.
    const swinging = (pose: readonly number[]): Point => along(along(hip, aim(right, pose[at] ?? 0), thigh), aim(right, pose[at + 1] ?? 0), shin)
    const planted = (touch: Touch | null, pose: readonly number[]): Point => {
      if (!touch || touch.spot !== 'ground') return swinging(pose)
      if (!side) return { x: outward(right) * (stance + touch.across), y: LEG + touch.down }
      const flat: Point = { x: touch.across, y: LEG + touch.down }
      // With the heel lifted, the ball of the foot stays on the ground and the ankle rises.
      const lifted = n(at + 2) < 90
      return lifted ? along({ x: flat.x + BODY.toe, y: flat.y }, footWay, -BODY.toe) : flat
    }
    if (moment.from[limb] || moment.to[limb]) {
      const wanted = between(planted(moment.from[limb], moment.fromNumbers), planted(moment.to[limb], moment.toNumbers), moment.mix)
      if (side) {
        const solved = bend(hip, wanted, thigh, shin, otherWay)
        knee = solved.mid
        ankle = solved.tip
      } else {
        // Seen from the front, a bent knee comes towards you, so the leg simply looks a little shorter.
        knee = between(hip, wanted, 0.5)
        ankle = wanted
      }
    }
    return { hip, knee, ankle, heel: along(ankle, footWay, side ? -BODY.heel : 0), toe: along(ankle, footWay, side ? BODY.toe : 6) }
  }
  const legR = makeLeg(true)
  const legL = makeLeg(false)

  const makeArm = (right: boolean): Arm => {
    const at = right ? AT.armR : AT.armL
    const leg = right ? legR : legL
    const shoulder = add(along(neck, front, side ? n(AT.shoulders) : outward(right) * (BODY.shoulder + n(AT.shoulders))), times(up, -n(AT.shoulders + 1)))
    let elbow = along(shoulder, aim(right, n(at)), BODY.upperArm)
    let wrist = along(elbow, aim(right, n(at + 1)), BODY.forearm)
    let tip = along(wrist, aim(right, n(at + 1) + n(at + 2)), BODY.hand)
    const limb: Limb = right ? 'handR' : 'handL'
    // Where the hand is in a pose that leaves it free: that pose's own arm angles, from today's shoulder.
    const reaching = (pose: readonly number[]): Point => {
      const lower = pose[at + 1] ?? 0
      return along(along(along(shoulder, aim(right, pose[at] ?? 0), BODY.upperArm), aim(right, lower), BODY.forearm), aim(right, lower + (pose[at + 2] ?? 0)), BODY.hand)
    }
    // Where the palm goes for each thing a hand can rest on.
    const resting = (touch: Touch | null, pose: readonly number[]): Point => {
      if (!touch) return reaching(pose)
      const thighWay = unit(sub(leg.knee, leg.hip))
      const shinWay = unit(sub(leg.ankle, leg.knee))
      // The front of a thigh or shin: a quarter turn from the way it points.
      const frontOf = (way: Point): Point => (side ? { x: way.y, y: -way.x } : { x: 0, y: 0 })
      const reach = THICK.leg / 2 + 1
      let place: Point
      switch (touch.spot) {
        case 'truck':
          place = TRUCK_HANDLE
          break
        case 'hip':
          place = side ? add(along(pelvis, up, 5), times(front, 2)) : add(along(pelvis, up, 7), times(front, outward(right) * (BODY.hip + 8)))
          break
        case 'back':
          place = add(along(pelvis, up, 9), times(front, -(THICK.trunk / 2 + 1)))
          break
        case 'lap':
          place = side ? add(between(leg.hip, leg.knee, 0.68), times(frontOf(thighWay), reach)) : add(along(pelvis, up, 2), times(front, outward(right) * 4))
          break
        case 'thigh':
          place = add(between(leg.hip, leg.knee, 0.55), times(frontOf(thighWay), reach))
          break
        case 'knee':
          place = add(between(leg.knee, leg.ankle, 0.22), times(frontOf(shinWay), reach))
          break
        default:
          place = reaching(pose)
      }
      return { x: place.x + (side ? touch.across : outward(right) * touch.across), y: place.y + touch.down }
    }
    if (moment.from[limb] || moment.to[limb]) {
      const wanted = between(resting(moment.from[limb], moment.fromNumbers), resting(moment.to[limb], moment.toNumbers), moment.mix)
      const solved = bend(shoulder, wanted, BODY.upperArm, BODY.forearm + BODY.hand, side ? oneWay : right ? leftmost : rightmost)
      elbow = solved.mid
      tip = solved.tip
      wrist = between(elbow, tip, BODY.forearm / (BODY.forearm + BODY.hand))
    }
    return { shoulder, elbow, wrist, tip }
  }

  return { pelvis, neck, head, up, front, headUp, armR: makeArm(true), armL: makeArm(false), legR, legL, turn: n(AT.turn), dial: clamp(n(AT.dial), 0, 1) }
}

// ---------------------------------------------------------------------------
// 4. DRAW
// ---------------------------------------------------------------------------

/** Puts a point measured from the hips onto the page. A lying person is the standing one turned onto their back. */
function placer(plan: Plan): (p: Point) => Point {
  const { home, lying } = plan
  return lying ? (p) => ({ x: home.x + p.y, y: home.y - p.x }) : (p) => ({ x: home.x + p.x, y: home.y + p.y })
}

/** One bold line through some joints, and how thick to draw it. */
interface Stroke {
  points: readonly Point[]
  width: number
}

/**
 * A body part: one or more bold lines with rounded ends, drawn as a single shape.
 * `gap` leaves a thin space around the whole shape. `far` draws it fainter.
 */
function stick(key: string, strokes: readonly Stroke[], colour: string, options: { gap?: boolean; far?: boolean } = {}): ReactNode {
  return (
    <g key={key} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={options.far ? FAR : undefined}>
      {options.gap ? strokes.map((stroke, i) => <polyline key={`gap-${i}`} points={spots(stroke.points)} stroke={PAPER} strokeWidth={stroke.width + THICK.gap} />) : null}
      {strokes.map((stroke, i) => (
        <polyline key={i} points={spots(stroke.points)} stroke={colour} strokeWidth={stroke.width} />
      ))}
    </g>
  )
}

/**
 * A dashed oval with a small arrowhead: the path of a circling body part.
 * The arrowhead sits on the right-hand side and points up, because the circles in these
 * drawings go that way round (up, back, down, forward for a person facing right).
 */
function ring(key: string, centre: Point, rx: number, ry: number): ReactNode {
  const tip: Point = { x: centre.x + rx, y: centre.y }
  return (
    <g key={key} fill="none" stroke={ACCENT} strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx={trim(centre.x)} cy={trim(centre.y)} rx={rx} ry={ry} strokeWidth={2.5} strokeDasharray="5 5" />
      <polyline points={spots([{ x: tip.x - 4.5, y: tip.y + 2.5 }, { x: tip.x, y: tip.y - 3 }, { x: tip.x + 4.5, y: tip.y + 2.5 }])} strokeWidth={2.5} />
    </g>
  )
}

function arrow(key: string, from: Point, to: Point): ReactNode {
  const way = unit(sub(to, from))
  const across = quarterTurn(way)
  const back = along(to, way, -6)
  return (
    <g key={key} fill="none" stroke={ACCENT} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
      <line x1={trim(from.x)} y1={trim(from.y)} x2={trim(to.x)} y2={trim(to.y)} />
      <polyline points={spots([along(back, across, 5), to, along(back, across, -5)])} />
    </g>
  )
}

/** Everything around the person. `behind` picks the things drawn before the person, or the things drawn on top. */
function scenery(plan: Plan, body: Skeleton, behind: boolean): ReactNode[] {
  const { home, side, lying } = plan
  const place = placer(plan)
  const out: ReactNode[] = []
  const props: readonly RoutineProp[] = plan.picture.props ?? []
  // The middle of a circling part's path: the average of where it is in each pose.
  const middleOf = (index: number, pick: (pose: Skeleton) => Point): Point => {
    let middle = plan.ringCentres.get(index)
    if (!middle) {
      const all = plan.keys.map((key) => place(pick(solve(plan, poseMoment(key)))))
      middle = times(all.reduce(add, { x: 0, y: 0 }), 1 / Math.max(1, all.length))
      plan.ringCentres.set(index, middle)
    }
    return middle
  }

  props.forEach((prop, i) => {
    const key = `prop-${i}`
    const kind = typeof prop === 'string' ? prop : prop.kind

    if (kind === 'ground' && behind) {
      out.push(<line key={key} x1={12} x2={308} y1={GROUND + 1.5} y2={GROUND + 1.5} stroke={FAINT} strokeWidth={3} strokeLinecap="round" />)
    }

    if (kind === 'truck' && behind) {
      const x = home.x + TRUCK_HANDLE.x
      const y = home.y + TRUCK_HANDLE.y
      out.push(
        <g key={key} strokeLinecap="round" strokeLinejoin="round">
          <path d={`M${x + 7} 134 V30 Q${x + 7} 16 ${x + 21} 16 H${PAGE.width + 20} V134 Z`} fill={FAINT} fillOpacity={0.45} stroke={SOFT} strokeWidth={2.5} />
          <rect x={x + 22} y={29} width={46} height={32} rx={6} fill={PAPER} stroke={SOFT} strokeWidth={2.5} />
          <line x1={x + 80} x2={x + 80} y1={18} y2={132} stroke={SOFT} strokeWidth={2} />
          <rect x={x + 11} y={139} width={32} height={7} rx={3.5} fill={SOFT} />
          <circle cx={x + 74} cy={GROUND - 23} r={22} fill={PAPER} stroke={SOFT} strokeWidth={5} />
          <circle cx={x + 74} cy={GROUND - 23} r={7} fill={SOFT} />
          <path d={`M${x + 7} ${y - 15} H${x} V${y + 15} H${x + 7}`} fill="none" stroke={SOFT} strokeWidth={4} />
        </g>,
      )
    }

    if (kind === 'seat' && behind && side) {
      const { x, y } = home
      out.push(
        <g key={key} fill="none" stroke={FAINT} strokeLinecap="round" strokeLinejoin="round">
          <line x1={x + 5} x2={x + 5} y1={y + 20} y2={GROUND - 4} strokeWidth={8} />
          <line x1={x - 9} x2={x + 19} y1={GROUND - 2.5} y2={GROUND - 2.5} strokeWidth={5} />
          <line x1={x - 12} x2={x + 24} y1={y + 13.5} y2={y + 13.5} strokeWidth={13} />
          <line x1={x - 18} x2={x - 26} y1={y + 6} y2={y - 44} strokeWidth={10} />
          <line x1={x - 28} x2={x - 30} y1={y - 53} y2={y - 66} strokeWidth={12} />
        </g>,
      )
    }

    if (kind === 'seat' && behind && !side) {
      const { x, y } = home
      out.push(
        <g key={key} fill={FAINT}>
          <rect x={x - 28} y={y - 52} width={56} height={62} rx={12} />
          <rect x={x - 14} y={y - 80} width={28} height={26} rx={9} />
          <rect x={x - 33} y={y + 3} width={66} height={15} rx={7.5} />
          <rect x={x - 5} y={y + 16} width={10} height={trim(GROUND - 4 - (y + 16))} />
        </g>,
      )
    }

    if (kind === 'wheel' && behind && side) {
      const cx = home.x + 68
      const cy = home.y - 32
      out.push(
        <g key={key} fill="none" stroke={FAINT} strokeLinecap="round">
          <line x1={cx} y1={cy} x2={cx + 15} y2={cy + 38} strokeWidth={6} />
          <line x1={cx + 6} y1={cy + 38} x2={cx + 44} y2={cy + 38} strokeWidth={6} />
          <ellipse cx={cx} cy={cy} rx={18} ry={5} strokeWidth={5} transform={`rotate(-24 ${cx} ${cy})`} />
        </g>,
      )
    }

    if (kind === 'bunk' && behind && side) {
      const top = home.y + THICK.trunk / 2
      out.push(
        <g key={key}>
          <rect x={home.x - 88} y={top - 6} width={46} height={12} rx={6} fill={SOFT} opacity={0.7} />
          <rect x={home.x - 112} y={top} width={206} height={14} rx={7} fill={FAINT} />
          <line x1={home.x - 100} x2={home.x + 82} y1={top + 20} y2={top + 20} stroke={FAINT} strokeWidth={3} strokeLinecap="round" />
        </g>,
      )
    }

    if (kind === 'bunk' && behind && !side) {
      out.push(
        <g key={key}>
          <rect x={home.x - 100} y={home.y - 50} width={188} height={100} rx={16} fill={FAINT} fillOpacity={0.3} stroke={FAINT} strokeWidth={3} />
          <rect x={home.x - 92} y={home.y - 28} width={48} height={56} rx={13} fill={FAINT} />
        </g>,
      )
    }

    if (kind === 'window' && behind) {
      const x = 212
      const y = 30
      const shut = 50 * body.dial
      const folds = [0.25, 0.5, 0.75].map((share) => x + 2 + (8 + shut) * share)
      out.push(
        <g key={key} strokeLinecap="round" strokeLinejoin="round">
          <rect x={x} y={y} width={56} height={38} rx={8} fill="none" stroke={SOFT} strokeWidth={3} />
          <path d={`M${x + 40} ${y + 10} a9.5 9.5 0 1 0 6 15 a7.5 7.5 0 0 1 -6 -15 Z`} fill={SOFT} />
          <rect x={x - 3} y={y - 3} width={trim(12 + shut)} height={44} rx={3} fill={SOFT} />
          {folds.map((fold, at) => (
            <line key={at} x1={trim(fold)} x2={trim(fold)} y1={y + 1} y2={y + 37} stroke={PAPER} strokeWidth={1.5} opacity={0.6} />
          ))}
          <line x1={x - 8} x2={x + 64} y1={y - 6} y2={y - 6} stroke={SOFT} strokeWidth={3} />
        </g>,
      )
    }

    if (typeof prop === 'object' && prop.kind === 'sun' && behind) {
      const [cx, cy] = prop.at
      const rays = [0, 45, 90, 135, 180, 225, 270, 315].map((degrees) => clock(degrees))
      out.push(
        <g key={key} stroke={ACCENT} strokeWidth={3.5} strokeLinecap="round">
          <circle cx={cx} cy={cy} r={11} fill={ACCENT} />
          {rays.map((way, ray) => (
            <line key={ray} x1={trim(cx + way.x * 17)} y1={trim(cy + way.y * 17)} x2={trim(cx + way.x * 24)} y2={trim(cy + way.y * 24)} />
          ))}
        </g>,
      )
    }

    if (typeof prop === 'object' && prop.kind === 'stop' && behind) {
      const [cx, cy] = prop.at
      const corners = (radius: number): string => spots([0, 1, 2, 3, 4, 5, 6, 7].map((corner) => along({ x: cx, y: cy }, clock(22.5 + corner * 45), radius)))
      out.push(
        <g key={key} strokeLinejoin="round">
          <line x1={cx} x2={cx} y1={cy + 20} y2={GROUND} stroke={SOFT} strokeWidth={5} strokeLinecap="round" />
          <polygon points={corners(30)} fill={STOP_RED} stroke={STOP_RED} strokeWidth={3} />
          <polygon points={corners(23.5)} fill="none" stroke={PAPER} strokeWidth={2.5} />
          <rect x={cx - 13} y={cy - 3.5} width={26} height={7} rx={2} fill={PAPER} />
        </g>,
      )
    }

    if (kind === 'breath' && !behind) {
      const chest = place(along(body.neck, body.up, -18))
      const size = 7 + 9 * body.dial
      out.push(
        <g key={key} fill="none" stroke={ACCENT}>
          <circle cx={trim(chest.x)} cy={trim(chest.y)} r={trim(size)} strokeWidth={3} />
          <circle cx={trim(chest.x)} cy={trim(chest.y)} r={trim(size * 1.4)} strokeWidth={2} opacity={trim(0.15 + 0.35 * body.dial)} />
        </g>,
      )
    }

    if (kind === 'sweep' && !behind) {
      const at = between(place(body.legR.ankle), place(body.head), body.dial)
      out.push(
        <g key={key} fill="none" stroke={ACCENT}>
          <circle cx={trim(at.x)} cy={trim(at.y)} r={15} strokeWidth={3} />
          <circle cx={trim(at.x)} cy={trim(at.y)} r={21} strokeWidth={2} opacity={0.4} />
        </g>,
      )
    }

    if (kind === 'look' && !behind) {
      const eye = place(body.head)
      const dots: readonly (readonly [number, number])[] = [[36, -26], [52, -8], [42, 10], [66, -22], [70, 2]]
      out.push(
        <g key={key} fill={ACCENT} opacity={trim(1 - 0.8 * body.dial)}>
          {dots.map(([dx, dy], dot) => (
            <circle key={dot} cx={trim(eye.x + dx)} cy={trim(eye.y + dy)} r={3} />
          ))}
        </g>,
      )
    }

    if (kind === 'sound' && !behind) {
      const ear = place(body.head)
      const arc = (radius: number): string => `M${spot(along(ear, clock(-55), radius))} A${radius} ${radius} 0 0 1 ${spot(along(ear, clock(-125), radius))}`
      out.push(
        <g key={key} fill="none" stroke={ACCENT} strokeWidth={2.5} strokeLinecap="round" opacity={trim(0.12 + 0.88 * body.dial)}>
          <path d={arc(19.5)} />
          <path d={arc(26.5)} />
        </g>,
      )
    }

    if (kind === 'sleep' && !behind) {
      const top = place(body.head)
      // Three zigzag snore marks, each bigger than the last, drifting up and away from the head.
      const marks: readonly (readonly [number, number, number])[] = [[-16, -8, 3], [-28, -16, 4.1], [-42, -25, 5.4]]
      out.push(
        <g key={key} fill="none" stroke={SOFT} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" opacity={trim(0.3 + 0.7 * body.dial)}>
          {marks.map(([dx, dy, size], mark) => {
            const x = top.x + dx
            const y = top.y + dy - 3 * body.dial
            return <polyline key={mark} points={spots([{ x: x - size, y: y - size }, { x: x + size, y: y - size }, { x: x - size, y: y + size }, { x: x + size, y: y + size }])} />
          })}
        </g>,
      )
    }

    if (typeof prop === 'object' && prop.kind === 'glass' && !behind) {
      const arm = prop.hand === 'handR' ? body.armR : body.armL
      const palm = place(arm.tip)
      // The glass stands at right angles to the hand, so it tips towards the mouth as the forearm lifts.
      const handWay = unit(sub(place(arm.tip), place(arm.wrist)))
      const upGlass = lying ? quarterTurn(handWay) : { x: handWay.y, y: -handWay.x }
      const acrossGlass = quarterTurn(upGlass)
      const corner = (rise: number, half: number): Point => add(along(palm, upGlass, rise), times(acrossGlass, half))
      out.push(
        <g key={key} strokeLinejoin="round">
          <polygon points={spots([corner(-4, -4), corner(-4, 4), corner(12, 5.6), corner(12, -5.6)])} fill={PAPER} stroke={ACCENT} strokeWidth={2} />
          <polygon points={spots([corner(-3, -3.4), corner(-3, 3.4), corner(5, 4.2), corner(5, -4.2)])} fill={ACCENT} opacity={0.6} />
        </g>,
      )
    }

    if (typeof prop === 'object' && prop.kind === 'ring' && !behind) {
      const centre = middleOf(i, (pose) => {
        if (prop.on === 'hips') return pose.pelvis
        if (prop.on === 'handR') return pose.armR.tip
        if (prop.on === 'handL') return pose.armL.tip
        return pose.armR.shoulder
      })
      out.push(ring(key, centre, prop.r[0], prop.r[1]))
    }

    if (typeof prop === 'object' && prop.kind === 'arrow' && !behind) {
      out.push(arrow(key, { x: prop.from[0], y: prop.from[1] }, { x: prop.to[0], y: prop.to[1] }))
    }

    if (typeof prop === 'object' && prop.kind === 'wiggle' && !behind) {
      const at = place(prop.on === 'handR' ? body.armR.tip : prop.on === 'handL' ? body.armL.tip : prop.on === 'footR' ? body.legR.toe : body.legL.toe)
      out.push(
        <g key={key} fill="none" stroke={ACCENT} strokeWidth={2.5} strokeLinecap="round">
          <path d={`M${trim(at.x - 11)} ${trim(at.y - 5)} q-4 5 0 10`} />
          <path d={`M${trim(at.x + 11)} ${trim(at.y - 5)} q4 5 0 10`} />
        </g>,
      )
    }
  })
  return out
}

/** The person. */
function person(plan: Plan, body: Skeleton): ReactNode[] {
  const { side, lying, accent } = plan
  const place = placer(plan)
  const colour = (...parts: RoutinePart[]): string => (parts.some((part) => accent.has(part)) ? ACCENT : INK)
  const out: ReactNode[] = []

  // A leg and its foot are one shape, so the foot joins the leg with no line between them.
  const leg = (part: 'legR' | 'legL', options: { gap?: boolean; far?: boolean }): ReactNode => {
    const { hip, knee, ankle, heel, toe } = body[part]
    const strokes = [
      { points: [heel, toe].map(place), width: THICK.foot },
      { points: [hip, knee, ankle].map(place), width: THICK.leg },
    ]
    return stick(part, strokes, colour('legs', part), options)
  }
  const arm = (part: 'armR' | 'armL', options: { gap?: boolean; far?: boolean }): ReactNode => {
    const { shoulder, elbow, wrist, tip } = body[part]
    return stick(part, [{ points: [shoulder, elbow, wrist, tip].map(place), width: THICK.arm }], colour('arms', part), options)
  }

  // The head: a filled circle with a small nose, so you can see which way it faces, and dots for eyes.
  const headAt = place(body.head)
  const headUp = unit(sub(place(body.head), place(body.neck)))
  const headRight = quarterTurn(headUp)
  const yaw = side ? 90 : clamp(body.turn, -1, 1) * 64
  const headColour = colour('head')
  const face = (acrossHead: number, downHead: number): Point => add(along(headAt, headRight, acrossHead), times(headUp, -downHead))
  const nose = face((BODY.head - 0.8) * Math.sin(radians(yaw)), 2.2)
  const eyes = lying && side
    ? []
    : [-27, 27].flatMap((offset) => {
        const showing = Math.cos(radians(yaw + offset))
        if (showing <= 0.05) return []
        const at = face(BODY.head * 0.8 * Math.sin(radians(yaw + offset)), -3)
        return [<circle key={`eye${offset}`} cx={trim(at.x)} cy={trim(at.y)} r={trim(2.1 * clamp(showing * 2.5, 0.3, 1))} fill={PAPER} />]
      })
  const headShape = (
    <g key="head">
      <circle cx={trim(headAt.x)} cy={trim(headAt.y)} r={BODY.head + 2.2} fill={PAPER} />
      <circle cx={trim(nose.x)} cy={trim(nose.y)} r={3.6} fill={headColour} />
      <circle cx={trim(headAt.x)} cy={trim(headAt.y)} r={BODY.head} fill={headColour} />
      {eyes}
    </g>
  )

  if (side) {
    // Far arm and leg first, then the trunk and head, then the near arm and leg on top.
    out.push(leg('legL', { far: true }), arm('armL', { far: true }))
    out.push(stick('trunk', [{ points: [place(body.pelvis), place(along(body.neck, body.up, -4))], width: THICK.trunk }], colour('trunk')))
    const shoulder = place(body.armR.shoulder)
    const nearArm = [
      <circle key="shoulder" cx={trim(shoulder.x)} cy={trim(shoulder.y)} r={7} fill={colour('shoulder')} />,
      arm('armR', { gap: true }),
      accent.has('shoulder') ? <circle key="shoulder-top" cx={trim(shoulder.x)} cy={trim(shoulder.y)} r={7} fill={ACCENT} /> : null,
    ]
    out.push(headShape)
    out.push(leg('legR', { gap: true }), ...nearArm)
  } else {
    out.push(leg('legR', {}), leg('legL', { gap: true }))
    // The trunk: wide at the shoulders, narrower at the hips, with rounded corners.
    const inward = (joint: Point, towards: Point, by: number): Point => along(joint, unit(sub(towards, joint)), by)
    const chest = [inward(body.armR.shoulder, body.armL.shoulder, 4.5), inward(body.armL.shoulder, body.armR.shoulder, 4.5)].map((p) => along(p, body.up, -2))
    const waist = [inward(body.legL.hip, body.legR.hip, 1.5), inward(body.legR.hip, body.legL.hip, 1.5)]
    out.push(<polygon key="trunk" points={spots([...chest, ...waist].map(place))} fill={colour('trunk')} stroke={colour('trunk')} strokeWidth={11} strokeLinejoin="round" />)
    out.push(headShape)
    out.push(arm('armR', { gap: true }), arm('armL', { gap: true }))
  }
  return out
}

// ---------------------------------------------------------------------------
// The component
// ---------------------------------------------------------------------------

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

/** The answer from the last time we asked the browser, and the browser function we asked. */
let motionAnswer: MediaQueryList | null = null
let motionAsked: unknown = null

/** The phone's "reduce motion" setting, if this browser can tell us. It is looked up once and then kept. */
function motionSetting(): MediaQueryList | null {
  const ask = typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia : null
  if (ask !== motionAsked) {
    motionAsked = ask
    motionAnswer = ask ? window.matchMedia(REDUCED_MOTION) : null
  }
  return motionAnswer
}

function watchMotionSetting(onChange: () => void): () => void {
  const setting = motionSetting()
  setting?.addEventListener?.('change', onChange)
  return () => setting?.removeEventListener?.('change', onChange)
}

const wantsLessMotion = (): boolean => motionSetting()?.matches === true
const lessMotionUnknown = (): boolean => false

export function RoutineFigure({ picture, label, paused = false, className = 'block h-full w-full' }: { picture: string; label: string; paused?: boolean; className?: string }) {
  const plan = planFor(picture)
  const lessMotion = useSyncExternalStore(watchMotionSetting, wantsLessMotion, lessMotionUnknown)
  // Stand still when paused, when the phone asks for less motion, or when there is only one pose to show.
  const still = paused || lessMotion || plan.keys.length < 2

  // The clock for the animation: how long this picture has been playing. It remembers which
  // picture it is timing, so a new picture starts from the beginning.
  const [clockNow, setClockNow] = useState({ picture, seconds: 0 })
  useEffect(() => {
    if (still) return
    let frame = 0
    let startedAt: number | null = null
    const tick = (now: number) => {
      startedAt ??= now
      setClockNow({ picture, seconds: (now - startedAt) / 1000 })
      frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(tick)
    return () => {
      // Stop asking for frames when the drawing leaves the screen, is paused, or changes picture.
      window.cancelAnimationFrame(frame)
      // Wind the clock back, so the next run starts from the clear pose again.
      setClockNow({ picture, seconds: 0 })
    }
  }, [still, picture])

  // The movement always starts from the clear pose that is shown while paused, so nothing
  // jumps when the routine starts, pauses or carries on.
  const clearPose = plan.keys[plan.still]
  const playedFor = clockNow.picture === picture ? clockNow.seconds : 0
  const body = solve(plan, still ? poseMoment(clearPose) : momentAt(plan, (clearPose?.until ?? 0) + playedFor))

  // A close-up: make everything bigger around one spot of the page.
  const zoom = plan.picture.zoom ?? 1
  const centre = plan.picture.centre ?? [PAGE.width / 2, PAGE.height / 2]
  const camera = `translate(${trim(PAGE.width / 2 - centre[0] * zoom)} ${trim(PAGE.height / 2 - centre[1] * zoom)}) scale(${zoom})`

  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${PAGE.width} ${PAGE.height}`} className={className}>
      <g transform={camera}>
        {scenery(plan, body, true)}
        {person(plan, body)}
        {scenery(plan, body, false)}
      </g>
    </svg>
  )
}
