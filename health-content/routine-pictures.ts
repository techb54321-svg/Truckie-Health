/**
 * The moving drawings for the 5-minute routines.
 *
 * Each step in routines.ts names a "picture". This file says what each picture shows:
 * a simple stick person, drawn by the app and moved slowly from one pose to the next,
 * so a driver can copy the movement at a glance. Nothing here is a photo or a video.
 *
 * HOW TO READ ONE PICTURE
 *
 *   shows   One or two plain sentences saying what the drawing is meant to show.
 *           This is the line to check the drawing against.
 *   scene   Where the person is and where we look from:
 *             stand-side   standing, seen from the side (the person faces right)
 *             stand-front  standing, seen from the front (the person faces you)
 *             sit-side     sitting in the driver's seat, seen from the side
 *             sit-front    sitting in the driver's seat, seen from the front
 *             lie-side     lying on the back in the bunk, seen from the side (head on the left)
 *             lie-above    lying on the back in the bunk, seen from above (head on the left)
 *   loop    How many seconds one full round of the movement takes before it starts again.
 *   poses   The 2 to 4 positions the person moves between, in order. After the last one
 *           the drawing goes back to the first.
 *   start   The position every pose in the picture begins from. A pose only lists what
 *           is different from it.
 *   props   The other things in the drawing: the ground, the truck, the seat, and so on.
 *   accent  The body parts drawn in the app's highlight colour: the parts that do the moving.
 *
 * HOW A POSE IS DESCRIBED
 *
 * Every body part is a straight stick. A pose says which way each stick points, as an
 * angle in degrees. Think of the hand of a clock, with the person standing upright:
 *
 *      0  = pointing straight down (an arm hanging by the side, a leg you stand on)
 *     90  = pointing straight ahead in a side view (the way the person faces),
 *           or straight out to the side, away from the body, in a front view
 *    180  = pointing straight up (an arm reaching overhead)
 *    -90  = pointing straight behind in a side view, or across the body in a front view
 *
 *   armR, armL   [upper arm, forearm, hand]. The hand number is the bend at the wrist
 *                (0 = hand in line with the forearm).
 *   legR, legL   [thigh, lower leg, foot]. A foot at 90 is flat on the ground. A smaller
 *                number points the toes down (heel lifted). A bigger number pulls the toes up.
 *                R and L are the person's own right and left. In a side view the right
 *                arm and leg are the ones nearest to you. The left ones are drawn fainter.
 *   trunk        How far the body leans, in degrees. 0 = upright. In a side view a plus
 *                number leans forward and a minus number leans back. In a front view a
 *                plus number leans towards the right of the picture.
 *   head         How far the head tips, measured from the trunk. 0 = in line with the trunk.
 *                Plus and minus work the same way as for the trunk.
 *   turn         Front view only. 1 = head turned fully to the right of the picture,
 *                -1 = fully to the left, 0 = facing you.
 *   hips         [across, down]. How far the hips have moved from where they started.
 *                The whole picture is 320 wide and 180 tall, and the person's trunk is 42 long.
 *   shoulders    [forward or outward, down]. A small shift of the shoulders, for a shrug or a roll.
 *   touch        What a hand or foot stays in touch with: the ground, the truck's handle,
 *                the hip, the lower back, the thigh, the knee or the lap.
 *                The app then bends the elbow or knee by itself so the hand or foot stays there.
 *                A list such as ['ground', 15, 0] means "on the ground, 15 further forward".
 *                'free' lets go again. A hand that is free in one pose and touching something
 *                in the next travels in a straight line from one place to the other.
 *   short        How short a thigh or lower leg looks because it points towards you
 *                (1 = full length, 0.5 = half).
 *   dial         A number from 0 to 1 that a prop can follow: how full the lungs are for the
 *                breathing ring, how far the curtain has closed, how far up the body the ring is.
 *   beats        How long this pose takes compared with the others. A pose with beats 2
 *                takes twice as long to reach as a pose with beats 1.
 *   still        Marks the clearest pose. It is the one shown when the drawing is not moving
 *                (paused, or the phone is set to reduce motion), and the movement always
 *                starts from it. If no pose is marked, the last one is used.
 *
 * Anything a pose leaves out stays as it is in "start". Anything "start" leaves out is
 * plain standing: body upright, arms hanging, legs straight, feet flat.
 *
 * OTHER SETTINGS
 *
 *   flow: 'steady'   The person glides through the poses without stopping (for circles and
 *                    walking). Without it, the person eases into each pose and holds it briefly.
 *   hold             The share of each pose's time spent holding still (0.3 unless set).
 *   stance           Front view only: how far each foot is from the middle.
 *   zoom, centre     Close-ups. zoom 2 draws everything twice as big. centre is the spot
 *                    of the full picture that ends up in the middle.
 *
 * To change a movement, change the numbers and look at the drawing in the app. A test
 * checks that every picture named in routines.ts is described here.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'routine-pictures',
  title: 'Drawings for the 5-minute routines',
  usedFor: 'The moving stick-person drawing shown with each step of a routine.',
  review: 'needs-clinical-review',
  reviewNote: [
    'Placeholder drawings made for the demo. The poses and timings do not come from a source.',
    'Have a physio or exercise physiologist watch every drawing in the app and check it shows the movement safely: joint positions, how far the body leans or bends, and the speed.',
    'Check each drawing against its step in the routines section. One drawing can be used by more than one step.',
    'The "shoulders" drawing shows shoulder rolls. The "Arm circles" step uses the same drawing, so it does not show full arm circles.',
    'The drawings show one side only for knee hugs and the thigh stretch. The words tell the driver to swap sides.',
    'The "quad" drawing follows the words of its step: the heel lifts towards the backside and the free hand does not hold the foot. Say if the hand should hold the foot.',
    'The "wrists" drawing is a side view, so the circling hand is seen tipping up and down inside a dotted ring.',
    'The "reach" drawing is also used for the "Finish" step of the calm breathing routine. It does not show the sip of water.',
  ].join('\n'),
  sources: [S.placeholder],
}

// ---- What a picture is made of ---------------------------------------------------

export type RoutineScene = 'stand-side' | 'stand-front' | 'sit-side' | 'sit-front' | 'lie-side' | 'lie-above'

/** [upper arm, forearm, bend at the wrist] */
export type ArmAngles = readonly [upper: number, forearm: number, hand: number]
/** [thigh, lower leg, foot] */
export type LegAngles = readonly [thigh: number, shin: number, foot: number]

/** Something a hand or foot can stay in touch with. 'free' lets go. */
export type TouchSpot = 'free' | 'ground' | 'truck' | 'hip' | 'back' | 'thigh' | 'knee' | 'lap'
/** A spot, or a spot and how far from it: [spot, forward or outward, down]. */
export type RoutineTouch = TouchSpot | readonly [spot: TouchSpot, across: number, down: number]

export interface RoutineTouches {
  readonly handR?: RoutineTouch
  readonly handL?: RoutineTouch
  readonly footR?: RoutineTouch
  readonly footL?: RoutineTouch
}

export interface RoutinePosture {
  readonly hips?: readonly [across: number, down: number]
  readonly trunk?: number
  readonly head?: number
  readonly turn?: number
  readonly shoulders?: readonly [across: number, down: number]
  readonly armR?: ArmAngles
  readonly armL?: ArmAngles
  readonly legR?: LegAngles
  readonly legL?: LegAngles
  readonly short?: { readonly thigh?: number; readonly shin?: number }
  readonly dial?: number
  readonly touch?: RoutineTouches
}

export interface RoutinePose extends RoutinePosture {
  readonly beats?: number
  readonly still?: boolean
}

export type RoutinePart = 'head' | 'trunk' | 'shoulder' | 'arms' | 'armR' | 'armL' | 'legs' | 'legR' | 'legL'

export type RoutineProp =
  /** The ground or the cab floor. */
  | 'ground'
  /** The side of the truck, with a handle to hold. */
  | 'truck'
  /** The driver's seat. */
  | 'seat'
  /** The steering wheel, to show the seat is the driver's seat. */
  | 'wheel'
  /** The sleeper bunk and its pillow. */
  | 'bunk'
  /** A window with the moon in it. Its curtain closes as "dial" goes from 0 to 1. */
  | 'window'
  /** A ring on the chest that grows as "dial" goes from 0 (breath out) to 1 (breath in). */
  | 'breath'
  /** A ring that travels from the feet (dial 0) to the face (dial 1). */
  | 'sweep'
  /** Dots in front of the face: things to look at. They fade as "dial" goes to 1. */
  | 'look'
  /** Curved lines by the ear: things to hear. They show as "dial" goes to 1. */
  | 'sound'
  /** Small zigzag snore marks drifting up from the head: sleepy. */
  | 'sleep'
  /** The sun. */
  | { readonly kind: 'sun'; readonly at: readonly [number, number] }
  /** A red stop sign on a post. */
  | { readonly kind: 'stop'; readonly at: readonly [number, number] }
  /** A glass of water held in a hand. */
  | { readonly kind: 'glass'; readonly hand: 'handR' | 'handL' }
  /** A dotted ring showing the path of a circling body part. r is [half the width, half the height]. */
  | { readonly kind: 'ring'; readonly on: 'shoulder' | 'hips' | 'handR' | 'handL'; readonly r: readonly [number, number] }
  /** An arrow pointing the way a body part should move. */
  | { readonly kind: 'arrow'; readonly from: readonly [number, number]; readonly to: readonly [number, number] }
  /** Small marks beside a hand or foot that is being shaken. */
  | { readonly kind: 'wiggle'; readonly on: 'handR' | 'handL' | 'footR' | 'footL' }

export interface RoutinePicture {
  readonly shows: string
  readonly scene: RoutineScene
  readonly loop: number
  readonly flow?: 'steady'
  readonly hold?: number
  readonly stance?: number
  readonly zoom?: number
  readonly centre?: readonly [number, number]
  readonly accent?: readonly RoutinePart[]
  readonly props?: readonly RoutineProp[]
  readonly start?: RoutinePosture
  readonly poses: readonly RoutinePose[]
}

// ---- Starting positions shared by several pictures --------------------------------

/** Sitting, seen from the side: thighs level, lower legs straight down, feet flat. */
const SITTING = { legR: [90, 0, 90], legL: [90, 0, 90] } as const

/** Sitting, seen from the front: the thighs point at you, so they look very short. Hands in the lap. */
const SITTING_FRONT = { short: { thigh: 0.2 }, touch: { handR: 'lap', handL: 'lap' } } as const

/** Lying on the back: head on the pillow, arms by the sides, legs out straight, toes up. */
const LYING = { head: 18, armR: [-5, -5, 0], armL: [-5, -5, 0], legR: [-4, -4, 78], legL: [-4, -4, 78] } as const

// ---- The pictures -------------------------------------------------------------------

const items = {
  // ======== Standing beside the truck ========

  march: {
    shows: 'Seen from the side. Marching on the spot: one knee lifts while the opposite arm swings forward, then the other side.',
    scene: 'stand-side',
    loop: 3.2,
    hold: 0.2,
    props: ['ground'],
    accent: ['legs'],
    poses: [
      { legR: [80, 2, 72], armL: [38, 96, 0], armR: [-26, 10, 0], still: true },
      { beats: 0.6 },
      { legL: [80, 2, 72], armR: [38, 96, 0], armL: [-26, 10, 0] },
      { beats: 0.6 },
    ],
  },

  shoulders: {
    shows: 'Seen from the side, close up. The shoulders roll in a slow circle: up, back, down and forward.',
    scene: 'stand-side',
    loop: 4,
    flow: 'steady',
    zoom: 1.75,
    centre: [158, 64],
    props: [{ kind: 'ring', on: 'shoulder', r: [11.5, 11.5] }],
    accent: ['shoulder'],
    poses: [{ shoulders: [0, -7], still: true }, { shoulders: [-7, 0] }, { shoulders: [0, 6] }, { shoulders: [6, 0] }],
  },

  hips: {
    shows: 'Seen from the front. Hands on hips, feet apart. The hips move round in a slow, big circle.',
    scene: 'stand-front',
    loop: 5,
    flow: 'steady',
    stance: 14,
    props: ['ground', { kind: 'ring', on: 'hips', r: [27, 7] }],
    start: { touch: { handR: 'hip', handL: 'hip', footR: 'ground', footL: 'ground' } },
    poses: [
      { hips: [-9, 2.5], trunk: 7, still: true },
      { hips: [0, 3.5] },
      { hips: [9, 2.5], trunk: -7 },
      { hips: [0, 1] },
    ],
  },

  calves: {
    shows: 'Seen from the side. One hand holds the truck. The heels lift so the body rises onto the toes, then lowers slowly.',
    scene: 'stand-side',
    loop: 5.5,
    centre: [174, 90],
    props: ['ground', 'truck'],
    accent: ['legs'],
    start: { touch: { handR: 'truck', footR: 'ground', footL: 'ground' } },
    poses: [{ beats: 1.3 }, { hips: [3.5, -8.5], legR: [0, 0, 45], legL: [0, 0, 45], still: true }],
  },

  chest: {
    shows: 'Seen from the side. Hands clasped behind the back. The arms lift gently away from the body and the chest opens.',
    scene: 'stand-side',
    loop: 6,
    props: ['ground'],
    accent: ['arms'],
    poses: [
      { armR: [-14, -24, 0], armL: [-14, -24, 0] },
      { armR: [-32, -40, 0], armL: [-32, -40, 0], trunk: -4, head: -5, shoulders: [-3, 1], still: true },
    ],
  },

  shake: {
    shows: 'Seen from the front. The arms hang loose and shake. One foot is lifted and shaken too.',
    scene: 'stand-front',
    loop: 0.9,
    hold: 0.05,
    props: ['ground', { kind: 'wiggle', on: 'handR' }, { kind: 'wiggle', on: 'handL' }, { kind: 'wiggle', on: 'footL' }],
    accent: ['arms'],
    start: { hips: [-4, 0], trunk: 3 },
    poses: [
      { armR: [30, 8, 20], armL: [36, 58, -20], legL: [30, -4, 90], still: true },
      { armR: [38, 60, -20], armL: [28, 6, 20], legL: [36, 8, 90] },
    ],
  },

  stand: {
    shows: 'Seen from the front. Standing tall with the feet apart and the knees soft, breathing slowly. The ring on the chest grows with each breath in.',
    scene: 'stand-front',
    loop: 9,
    hold: 0.1,
    stance: 14,
    props: ['ground', 'breath'],
    start: { hips: [0, 1.5], touch: { footR: 'ground', footL: 'ground' } },
    poses: [
      { dial: 1, shoulders: [0.5, -2.5], beats: 4, still: true },
      { dial: 0, beats: 5 },
    ],
  },

  'back-bend': {
    shows: 'Seen from the side. Hands on the lower back. The body leans back a little, then returns to upright.',
    scene: 'stand-side',
    loop: 5.5,
    props: ['ground'],
    accent: ['trunk'],
    start: { touch: { handR: 'back', handL: 'back', footR: 'ground', footL: 'ground' } },
    poses: [{ hips: [0, 0.3] }, { hips: [5, 1], trunk: -16, head: -4, still: true }],
  },

  'knee-hug': {
    shows: 'Seen from the side. One hand holds the truck. One knee lifts and the other hand hugs it in towards the chest.',
    scene: 'stand-side',
    loop: 7,
    centre: [174, 90],
    props: ['ground', 'truck'],
    accent: ['legR'],
    start: { touch: { handL: 'truck' } },
    poses: [{ beats: 0.8 }, { legR: [116, -6, 40], touch: { handR: 'knee' }, still: true, beats: 1.6 }],
  },

  'side-reach': {
    shows: 'Seen from the front. One arm reaches overhead and the body leans to the side. Back to the middle, then the other side.',
    scene: 'stand-front',
    loop: 10,
    stance: 13,
    props: ['ground'],
    accent: ['arms'],
    start: { hips: [0, 1.5], touch: { footR: 'ground', footL: 'ground' } },
    poses: [
      { trunk: 16, head: 5, hips: [-4, 2.5], armR: [190, 222, 0], armL: [4, 2, 0], still: true },
      { beats: 0.6 },
      { trunk: -16, head: -5, hips: [4, 2.5], armL: [190, 222, 0], armR: [4, 2, 0] },
      { beats: 0.6 },
    ],
  },

  hinge: {
    shows: 'Seen from the side. Hands on thighs. The hips push back and the body tips forward with a flat back, then stands up again.',
    scene: 'stand-side',
    loop: 6,
    props: ['ground'],
    accent: ['trunk'],
    start: { touch: { handR: 'thigh', handL: 'thigh', footR: 'ground', footL: 'ground' } },
    poses: [{ hips: [0, 0.5] }, { hips: [-13, 3], trunk: 50, head: -6, still: true, beats: 1.2 }],
  },

  walk: {
    shows: 'Seen from the side. Walking at an easy pace with relaxed arms.',
    scene: 'stand-side',
    loop: 2.6,
    flow: 'steady',
    props: ['ground'],
    start: { trunk: 2 },
    poses: [
      // The right foot lands in front. The left foot pushes off behind.
      { hips: [0, 3], touch: { footR: ['ground', 15, 0], footL: ['ground', -16, 0] }, legL: [0, 0, 58], armL: [26, 44, 0], armR: [-22, -6, 0], still: true },
      // The right leg takes the weight. The left leg swings through.
      { hips: [0, 0.8], touch: { footR: ['ground', -1, 0], footL: 'free' }, legL: [20, -38, 70], armL: [4, 14, 0], armR: [0, 8, 0] },
      // The same, on the other side.
      { hips: [0, 3], touch: { footL: ['ground', 15, 0], footR: ['ground', -16, 0] }, legR: [0, 0, 58], armR: [26, 44, 0], armL: [-22, -6, 0] },
      { hips: [0, 0.8], touch: { footL: ['ground', -1, 0], footR: 'free' }, legR: [20, -38, 70], armR: [4, 14, 0], armL: [0, 8, 0] },
    ],
  },

  'walk-fast': {
    shows: 'Seen from the side. Walking briskly: longer steps, a slight lean forward, and bent arms that swing.',
    scene: 'stand-side',
    loop: 1.8,
    flow: 'steady',
    props: ['ground'],
    accent: ['arms'],
    start: { trunk: 5 },
    poses: [
      { hips: [0, 4.5], touch: { footR: ['ground', 19, 0], footL: ['ground', -20, 0] }, legL: [0, 0, 50], armL: [36, 96, 0], armR: [-34, 26, 0], still: true },
      { hips: [0, 1.5], touch: { footR: ['ground', -1, 0], footL: 'free' }, legL: [26, -46, 66], armL: [6, 70, 0], armR: [-4, 62, 0] },
      { hips: [0, 4.5], touch: { footL: ['ground', 19, 0], footR: ['ground', -20, 0] }, legR: [0, 0, 50], armR: [36, 96, 0], armL: [-34, 26, 0] },
      { hips: [0, 1.5], touch: { footL: ['ground', -1, 0], footR: 'free' }, legR: [26, -46, 66], armR: [6, 70, 0], armL: [-4, 62, 0] },
    ],
  },

  squat: {
    shows: 'Seen from the side. One hand holds the truck. The hips sit back and down as if onto a chair, then the legs push back up to standing.',
    scene: 'stand-side',
    loop: 6,
    centre: [170, 90],
    props: ['ground', 'truck'],
    accent: ['legs'],
    start: { touch: { handR: 'truck', footR: 'ground', footL: 'ground' } },
    poses: [{ hips: [0, 0.5] }, { hips: [-20, 19], trunk: 30, head: -14, armL: [40, 66, 0], still: true, beats: 1.2 }],
  },

  quad: {
    shows: 'Seen from the side. One hand holds the truck. One knee bends so the heel comes up behind, towards the backside. The other leg stays straight.',
    scene: 'stand-side',
    loop: 7,
    centre: [170, 90],
    props: ['ground', 'truck'],
    accent: ['legR'],
    start: { touch: { handL: 'truck' } },
    poses: [{ beats: 0.8 }, { legR: [-6, -138, -125], still: true, beats: 1.6 }],
  },

  water: {
    shows: 'Seen from the side, standing in the sun. The arm lifts a glass of water to the mouth to drink.',
    scene: 'stand-side',
    loop: 6,
    props: ['ground', { kind: 'sun', at: [248, 44] }, { kind: 'glass', hand: 'handR' }],
    accent: ['armR'],
    poses: [
      { armR: [15, 95, 0], beats: 0.8 },
      { armR: [30, 165, 0], head: -10, still: true, beats: 1.4 },
    ],
  },

  stop: {
    shows: 'Seen from the side, beside a red stop sign. The person is sleepy: the head nods forward and the shoulders slump. Too tired to drive.',
    scene: 'stand-side',
    loop: 6,
    centre: [186, 90],
    props: ['ground', { kind: 'stop', at: [244, 62] }, 'sleep'],
    poses: [
      { trunk: 2, head: 4, dial: 0, beats: 0.7 },
      { trunk: 7, head: 34, shoulders: [2, 2], dial: 1, still: true, beats: 1.3 },
    ],
  },

  // ======== Sitting in the driver's seat ========

  'sit-tall': {
    shows: "Seen from the side, in the driver's seat. From a slump, the back grows tall and the shoulders drop. Hands rest in the lap, feet flat.",
    scene: 'sit-side',
    loop: 7,
    zoom: 1.25,
    centre: [170, 102],
    props: ['ground', 'seat', 'wheel', { kind: 'arrow', from: [140, 51], to: [140, 36] }],
    start: { ...SITTING, touch: { handR: 'lap', handL: 'lap' } },
    poses: [
      { trunk: 16, head: 18, shoulders: [3, -2] },
      { trunk: 0, head: 0, shoulders: [0, 1.5], still: true, beats: 1.5 },
    ],
  },

  'neck-side': {
    shows: 'Seen from the front, close up. The head tips slowly so the ear moves towards the shoulder, comes back up, then tips to the other side. The shoulders stay down.',
    scene: 'sit-front',
    loop: 9,
    zoom: 2.2,
    centre: [160, 80],
    props: ['seat'],
    accent: ['head'],
    start: SITTING_FRONT,
    poses: [{ head: 28, still: true }, { beats: 0.6 }, { head: -28 }, { beats: 0.6 }],
  },

  'neck-turn': {
    shows: 'Seen from the front, close up. The head turns slowly to look over one shoulder, comes back to the middle, then turns to look over the other.',
    scene: 'sit-front',
    loop: 9,
    zoom: 2.2,
    centre: [160, 80],
    props: ['seat'],
    accent: ['head'],
    start: SITTING_FRONT,
    poses: [{ turn: 1, still: true }, { beats: 0.6 }, { turn: -1 }, { beats: 0.6 }],
  },

  squeeze: {
    shows: 'Seen from the side, in the seat. Elbows bent. The elbows draw back so the shoulder blades squeeze together, then let go.',
    scene: 'sit-side',
    loop: 6,
    zoom: 1.3,
    centre: [170, 108],
    props: ['ground', 'seat', 'wheel'],
    accent: ['arms'],
    start: SITTING,
    poses: [
      { armR: [12, 92, 0], armL: [12, 92, 0] },
      { armR: [-38, 62, 0], armL: [-38, 62, 0], shoulders: [-4, 0], trunk: -4, head: -2, still: true, beats: 1.4 },
    ],
  },

  reach: {
    shows: 'Seen from the front, in the seat. Fingers linked, the hands rise in front of the body and the palms push up towards the roof. Then the arms come back down.',
    scene: 'sit-front',
    loop: 7,
    zoom: 1.5,
    centre: [160, 82],
    props: ['seat'],
    accent: ['arms'],
    start: SITTING_FRONT,
    poses: [
      { beats: 0.8 },
      { armR: [165, 214, 0], armL: [165, 214, 0], shoulders: [0, -4], touch: { handR: 'free', handL: 'free' }, still: true, beats: 1.5 },
    ],
  },

  wrists: {
    shows: 'Seen from the side, in the seat, close up. Elbows bent, hands held up in front. The hands circle slowly at the wrist: up, round, down and round. The far hand is hidden behind the near one.',
    scene: 'sit-side',
    loop: 4,
    flow: 'steady',
    zoom: 1.9,
    centre: [172, 103],
    props: ['seat', 'wheel', { kind: 'ring', on: 'handR', r: [11, 11] }],
    accent: ['arms'],
    start: { ...SITTING, armR: [14, 112, 0], armL: [14, 112, 0] },
    poses: [{ armR: [14, 112, 50], armL: [14, 112, 50], still: true }, {}, { armR: [14, 112, -50], armL: [14, 112, -50] }, {}],
  },

  breathe: {
    shows: 'Seen from the front, close up. Slow breathing. The ring grows for a count of 4 as the breath comes in, and shrinks for a count of 6 as it goes out.',
    scene: 'stand-front',
    loop: 10,
    hold: 0.08,
    zoom: 1.7,
    centre: [160, 72],
    props: ['breath'],
    poses: [
      { dial: 1, shoulders: [1, -2.5], beats: 4, still: true },
      { dial: 0, beats: 6 },
    ],
  },

  notice: {
    shows: 'Seen from the side, in the seat. The head looks slowly around at things to see (the dots), then stays still to listen (the curved lines by the ear).',
    scene: 'sit-side',
    loop: 9,
    zoom: 1.3,
    centre: [172, 106],
    props: ['ground', 'seat', 'look', 'sound'],
    start: { ...SITTING, touch: { handR: 'lap', handL: 'lap' } },
    poses: [
      { head: -12, dial: 0 },
      { head: 8, dial: 0 },
      { head: 0, dial: 1, beats: 1.4, still: true },
    ],
  },

  // ======== Lying in the sleeper bunk ========

  bunk: {
    shows: 'Seen from the side. Lying in the sleeper bunk with the arms resting by the sides. The curtain slides shut over the window.',
    scene: 'lie-side',
    loop: 8,
    zoom: 1.2,
    centre: [162, 90],
    props: ['bunk', 'window'],
    start: LYING,
    poses: [
      { dial: 0, beats: 0.6 },
      { dial: 1, still: true, beats: 1.4 },
    ],
  },

  'lie-stretch': {
    shows: 'Seen from the side, lying on the back. The arms reach overhead and the toes point, making the body long. Then everything lets go.',
    scene: 'lie-side',
    loop: 8,
    zoom: 1.3,
    centre: [160, 114],
    props: ['bunk'],
    accent: ['arms'],
    start: LYING,
    poses: [
      { beats: 0.8 },
      { armR: [180, 183, 0], armL: [180, 183, 0], shoulders: [-6, -3], legR: [-4, -4, 28], legL: [-4, -4, 28], head: 12, still: true, beats: 1.4 },
    ],
  },

  'knee-roll': {
    shows: 'Seen from above, lying on the back with the knees bent. Both knees fall gently to one side, come back to the middle, then fall to the other side.',
    scene: 'lie-above',
    loop: 9,
    zoom: 1.25,
    centre: [158, 90],
    props: ['bunk'],
    accent: ['legs'],
    start: { armR: [35, 30, 0], armL: [35, 30, 0] },
    poses: [
      { legR: [46, -52, 90], legL: [-46, 52, 90], short: { thigh: 0.92, shin: 0.78 }, still: true },
      { short: { thigh: 0.6, shin: 0.5 }, beats: 0.6 },
      { legR: [-46, 52, 90], legL: [46, -52, 90], short: { thigh: 0.92, shin: 0.78 } },
      { short: { thigh: 0.6, shin: 0.5 }, beats: 0.6 },
    ],
  },

  relax: {
    shows: 'Seen from the side, lying on the back. A ring moves slowly up the body from the feet to the face, showing which part to tense and then let go.',
    scene: 'lie-side',
    loop: 12,
    hold: 0.45,
    zoom: 1.3,
    centre: [160, 114],
    props: ['bunk', 'sweep'],
    start: LYING,
    poses: [
      { dial: 0.04, legR: [-4, -4, 108], legL: [-4, -4, 108], still: true },
      { dial: 0.45 },
      { dial: 0.78, shoulders: [0, -4] },
      { dial: 1 },
    ],
  },
} as const satisfies Record<string, RoutinePicture>

export type RoutinePictureId = keyof typeof items

/** Every picture id, in the order above. */
export const ROUTINE_PICTURE_IDS = Object.keys(items) as RoutinePictureId[]

export const routinePictures = { meta, items }
