/**
 * 5-minute routines to do in or beside the truck.
 *
 * Each routine is a list of steps with a picture and a timer.
 * "picture" names a placeholder drawing for now; real photos or video can be added later
 * by filling in "video" (a web address) for a step or a routine.
 *
 *   where: seat = in the driver's seat, PARKED with the engine off
 *          beside = standing beside the truck, on flat ground away from traffic
 *          bunk = in the sleeper
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'routines',
  title: '5-minute routines',
  usedFor: 'The step-by-step routines in the Programs screen.',
  review: 'needs-clinical-review',
  reviewNote: [
    'Placeholder routines written for the demo. None of the movements come from a source.',
    'Have a physio or exercise physiologist check every movement, time and safety note.',
    'The "check with your GP first" line follows healthdirect.',
    'ADDED after the evidence review: "Brisk bursts" is three 40-second spells of brisk walking with easy walking in between. An Australian pilot study found that one short, hard exercise session three times a week, started under supervision at the depot, improved fitness in delivery drivers. This routine is deliberately much gentler: the driver should still be able to talk. It makes no claim to match the study.',
    'DECIDE 1 (harder exercise): should drivers be offered anything harder than brisk walking? If so, what screening should come first?',
    'DECIDE 2 (screening questions): the Adult Pre-Exercise Screening System has six yes-or-no questions a person can answer alone before starting to exercise. Any "yes" means get guidance from a health professional first. Should the app ask them before a driver\'s first routine? They are other people\'s work, so the app would need to reference them properly.',
    'CONFLICT (who should see a doctor first): the Better Health Channel says to see a doctor before any new exercise program if you have a medical condition, are overweight, are over 40 or have not exercised in a long time. That covers most truck drivers. The Heart Foundation says light to moderate activity is fine for most people. The app says "New to exercise, or have a health condition? Check with your GP first." Is that enough?',
  ].join('\n'),
  sources: [S.placeholder, S.healthdirectGettingActive, S.hfGetActive, S.hfActivityTypes, S.betterHealthExerciseIntensity, S.apssScreening, S.gilson2023],
}

export const routines = {
  meta,
  safety: {
    title: 'Before you start',
    points: [
      'Only when you are parked somewhere safe, engine off.',
      'Use flat ground, well away from traffic.',
      'Go gently. Nothing should hurt.',
      'Stop if you feel pain, dizzy or short of breath. Chest pain: call 000.',
      'New to exercise, or have a health condition? Check with your GP first.',
    ],
  },
  items: [
    {
      id: 'loosen-up',
      name: 'Loosen up after a long drive',
      area: 'move',
      where: 'beside',
      minutes: 5,
      video: null,
      steps: [
        { id: 's1', title: 'March on the spot', text: 'Lift your knees and swing your arms. Easy pace.', seconds: 60, picture: 'march', video: null },
        { id: 's2', title: 'Shoulder rolls', text: 'Roll both shoulders back 10 times, then forward 10 times.', seconds: 45, picture: 'shoulders', video: null },
        { id: 's3', title: 'Hip circles', text: 'Hands on hips. Make slow, big circles. Swap direction halfway.', seconds: 60, picture: 'hips', video: null },
        { id: 's4', title: 'Calf raises', text: 'Hold the truck for balance. Rise up on your toes, then lower slowly.', seconds: 60, picture: 'calves', video: null },
        { id: 's5', title: 'Chest opener', text: 'Clasp your hands behind your back. Gently lift and open your chest.', seconds: 45, picture: 'chest', video: null },
        { id: 's6', title: 'Shake it out', text: 'Shake out your arms and legs. Take three slow breaths.', seconds: 30, picture: 'shake', video: null },
      ],
    },
    {
      id: 'seat-reset',
      name: 'Neck and shoulders, in the seat',
      area: 'move',
      where: 'seat',
      minutes: 5,
      video: null,
      steps: [
        { id: 's1', title: 'Sit tall', text: 'Feet flat. Grow tall through the top of your head. Drop your shoulders.', seconds: 30, picture: 'sit-tall', video: null },
        { id: 's2', title: 'Ear to shoulder', text: 'Slowly tip your ear towards your shoulder. Hold, then swap sides.', seconds: 60, picture: 'neck-side', video: null },
        { id: 's3', title: 'Look left, look right', text: 'Turn your head slowly to look over each shoulder. 5 times each side.', seconds: 60, picture: 'neck-turn', video: null },
        { id: 's4', title: 'Shoulder squeeze', text: 'Squeeze your shoulder blades together. Hold for 5, let go. 8 times.', seconds: 60, picture: 'squeeze', video: null },
        { id: 's5', title: 'Reach up', text: 'Link your fingers and push your palms to the roof. Hold and breathe.', seconds: 45, picture: 'reach', video: null },
        { id: 's6', title: 'Wrist circles', text: 'Circle your wrists 10 times each way. Open and close your hands.', seconds: 45, picture: 'wrists', video: null },
      ],
    },
    {
      id: 'back-reset',
      name: 'Lower back reset',
      area: 'move',
      where: 'beside',
      minutes: 5,
      video: null,
      steps: [
        { id: 's1', title: 'Stand tall', text: 'Feet apart. Soften your knees. Take three slow breaths.', seconds: 30, picture: 'stand', video: null },
        { id: 's2', title: 'Gentle back bends', text: 'Hands on your lower back. Lean back a little, then return. 8 times.', seconds: 60, picture: 'back-bend', video: null },
        { id: 's3', title: 'Knee hugs', text: 'Hold the truck. Lift one knee and hug it in. Hold, then swap.', seconds: 60, picture: 'knee-hug', video: null },
        { id: 's4', title: 'Side reach', text: 'Reach one arm overhead and lean to the side. Hold, then swap.', seconds: 60, picture: 'side-reach', video: null },
        { id: 's5', title: 'Hip hinge', text: 'Hands on thighs. Push your hips back with a flat back. Stand up. 8 times.', seconds: 60, picture: 'hinge', video: null },
        { id: 's6', title: 'Easy walk', text: 'Walk a slow lap of the truck.', seconds: 30, picture: 'walk', video: null },
      ],
    },
    {
      id: 'strong-legs',
      name: 'Strong legs',
      area: 'move',
      where: 'beside',
      minutes: 5,
      video: null,
      steps: [
        { id: 's1', title: 'Warm up', text: 'March on the spot.', seconds: 45, picture: 'march', video: null },
        { id: 's2', title: 'Squats', text: 'Hold the truck for balance. Sit back like sitting on a chair. Stand up. Go slow.', seconds: 60, picture: 'squat', video: null },
        { id: 's3', title: 'Rest', text: 'Shake out your legs. Breathe.', seconds: 30, picture: 'shake', video: null },
        { id: 's4', title: 'Calf raises', text: 'Rise up on your toes, then lower slowly.', seconds: 60, picture: 'calves', video: null },
        { id: 's5', title: 'Squats again', text: 'Same as before. Only as low as feels comfortable.', seconds: 60, picture: 'squat', video: null },
        { id: 's6', title: 'Thigh stretch', text: 'Hold the truck. Bend one knee and bring your heel towards your backside. Swap.', seconds: 45, picture: 'quad', video: null },
      ],
    },
    {
      id: 'walk-loop',
      name: '5-minute walk loop',
      area: 'move',
      where: 'beside',
      minutes: 5,
      video: null,
      steps: [
        { id: 's1', title: 'Easy pace', text: 'Walk a loop of the parking bay. Stay well clear of moving vehicles.', seconds: 60, picture: 'walk', video: null },
        { id: 's2', title: 'Pick it up', text: 'Walk a bit faster. You should still be able to talk.', seconds: 120, picture: 'walk-fast', video: null },
        { id: 's3', title: 'Swing your arms', text: 'Keep the pace. Let your arms swing.', seconds: 60, picture: 'walk-fast', video: null },
        { id: 's4', title: 'Slow down', text: 'Ease back to a stroll. Take slow breaths.', seconds: 60, picture: 'walk', video: null },
      ],
    },
    {
      id: 'brisk-bursts',
      name: 'Brisk bursts walk',
      area: 'move',
      where: 'beside',
      minutes: 5,
      video: null,
      steps: [
        { id: 's1', title: 'Easy pace', text: 'Walk a loop of the parking bay. Stay well clear of moving vehicles.', seconds: 60, picture: 'walk', video: null },
        { id: 's2', title: 'Brisk burst', text: 'Walk fast enough to feel warm. You should still be able to talk.', seconds: 40, picture: 'walk-fast', video: null },
        { id: 's3', title: 'Ease off', text: 'Slow to a stroll. Get your breath back.', seconds: 40, picture: 'walk', video: null },
        { id: 's4', title: 'Brisk burst', text: 'Pick it up again. Let your arms swing.', seconds: 40, picture: 'walk-fast', video: null },
        { id: 's5', title: 'Ease off', text: 'Slow to a stroll.', seconds: 40, picture: 'walk', video: null },
        { id: 's6', title: 'Last burst', text: 'One more. Brisk, not flat out. You can still talk.', seconds: 40, picture: 'walk-fast', video: null },
        { id: 's7', title: 'Cool down', text: 'Stroll and take slow breaths until your breathing settles.', seconds: 40, picture: 'walk', video: null },
      ],
    },
    {
      id: 'calm-breathing',
      name: 'Calm breathing',
      area: 'mind',
      where: 'seat',
      minutes: 5,
      video: null,
      steps: [
        { id: 's1', title: 'Get comfortable', text: 'Sit back. Rest your hands in your lap. Let your shoulders drop.', seconds: 30, picture: 'sit-tall', video: null },
        { id: 's2', title: 'Slow breaths', text: 'Breathe in through your nose for 4. Out through your mouth for 6.', seconds: 90, picture: 'breathe', video: null },
        { id: 's3', title: 'Notice', text: 'Notice five things you can see. Four you can hear.', seconds: 60, picture: 'notice', video: null },
        { id: 's4', title: 'Slow breaths again', text: 'In for 4. Out for 6. Let each breath out be long and easy.', seconds: 90, picture: 'breathe', video: null },
        { id: 's5', title: 'Finish', text: 'Stretch your arms. Have a sip of water.', seconds: 30, picture: 'reach', video: null },
      ],
    },
    {
      id: 'wind-down',
      name: 'Wind down for sleep',
      area: 'sleep',
      where: 'bunk',
      minutes: 5,
      video: null,
      steps: [
        { id: 's1', title: 'Set up', text: 'Curtains shut. Phone on silent. Cab cool.', seconds: 45, picture: 'bunk', video: null },
        { id: 's2', title: 'Stretch out', text: 'Lie on your back. Reach your arms overhead and point your toes. Let go.', seconds: 45, picture: 'lie-stretch', video: null },
        { id: 's3', title: 'Knees side to side', text: 'Knees bent. Let them fall gently to one side, then the other.', seconds: 60, picture: 'knee-roll', video: null },
        { id: 's4', title: 'Tense and let go', text: 'Tense your feet for 5, let go. Work up: legs, belly, hands, shoulders, face.', seconds: 90, picture: 'relax', video: null },
        { id: 's5', title: 'Slow breaths', text: 'Breathe in for 4, out for 6. Let your body go heavy.', seconds: 60, picture: 'breathe', video: null },
      ],
    },
    {
      id: 'wake-up',
      name: 'Wake up before a shift',
      area: 'sleep',
      where: 'beside',
      minutes: 5,
      video: null,
      steps: [
        { id: 's1', title: 'Light and water', text: 'Get into bright light. Drink a glass of water.', seconds: 45, picture: 'water', video: null },
        { id: 's2', title: 'March on the spot', text: 'Lift your knees. Swing your arms.', seconds: 60, picture: 'march', video: null },
        { id: 's3', title: 'Arm circles', text: 'Big slow circles forward, then back.', seconds: 45, picture: 'shoulders', video: null },
        { id: 's4', title: 'Squats', text: 'Hold the truck. Sit back and stand up, 10 times.', seconds: 60, picture: 'squat', video: null },
        { id: 's5', title: 'Brisk lap', text: 'Walk two quick laps of the truck.', seconds: 60, picture: 'walk-fast', video: null },
        { id: 's6', title: 'Check in', text: 'Still feel sleepy? Do not drive. Rest first.', seconds: 30, picture: 'stop', video: null },
      ],
    },
  ],
} as const

export type RoutineId = (typeof routines.items)[number]['id']
