import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import type { MuscleGroup } from './catalog';

type MciName = ComponentProps<typeof MaterialCommunityIcons>['name'];

// Verified MaterialCommunityIcons names. Shared families are intentional:
// MCI doesn't have a unique glyph for every lift, so motion-families repeat
// (e.g. all presses share `weight-lifter`, all curls share `arm-flex`).

const EXERCISE_ICON: Record<string, MciName> = {
  'bench-press': 'dumbbell',
  'incline-press': 'dumbbell',
  'chest-fly': 'arm-flex-outline',
  'push-ups': 'human-handsdown',
  'cable-crossover': 'close',
  'dumbbell-press': 'dumbbell',
  'dips': 'arrow-down-bold',
  'pec-deck': 'seat',

  'pull-ups': 'human-handsup',
  'lat-pulldown': 'arrow-down-bold',
  'seated-cable-row': 'rowing',
  'bent-over-row': 'weight-lifter',
  'single-arm-dumbbell-row': 'dumbbell',
  'face-pull': 'face-man-outline',
  'straight-arm-pulldown': 'arrow-down-bold-outline',
  'back-extension': 'human',

  'overhead-press': 'weight-lifter',
  'lateral-raise': 'arrow-expand-horizontal',
  'front-raise': 'arrow-up-bold',
  'rear-delt-fly': 'arrow-expand',
  'arnold-press': 'weight-lifter',
  'upright-row': 'arrow-up-bold-outline',
  'shrugs': 'human-greeting',

  'squat': 'weight-lifter',
  'leg-press': 'seat-recline-extra',
  'lunges': 'run',
  'romanian-deadlift': 'weight',
  'leg-extension': 'seat-legroom-extra',
  'leg-curl': 'seat-flat',
  'calf-raise': 'foot-print',
  'step-ups': 'stairs',

  'barbell-curl': 'weight-lifter',
  'dumbbell-curl': 'arm-flex',
  'hammer-curl': 'hammer',
  'preacher-curl': 'arm-flex-outline',
  'concentration-curl': 'arm-flex',
  'cable-curl': 'arm-flex',
  'incline-curl': 'arm-flex-outline',
  'reverse-curl': 'arm-flex',

  'triceps-pushdown': 'arrow-down-bold',
  'overhead-extension': 'arrow-up-bold',
  'skull-crushers': 'skull-outline',
  'close-grip-bench-press': 'dumbbell',
  'bench-dips': 'seat-outline',
  'rope-pushdown': 'arrow-down-bold-outline',
  'single-arm-extension': 'arm-flex-outline',
  'diamond-push-ups': 'rhombus-outline',

  'plank': 'minus',
  'crunches': 'yoga',
  'leg-raises': 'arrow-up-bold',
  'russian-twists': 'rotate-3d-variant',
  'bicycle-crunches': 'bike',
  'dead-bug': 'bug-outline',
  'mountain-climbers': 'image-filter-hdr',
  'side-plank': 'triangle-outline',
};

const GROUP_ICON: Record<MuscleGroup, MciName> = {
  chest: 'dumbbell',
  back: 'human-handsup',
  shoulders: 'arrow-expand-horizontal',
  legs: 'run',
  biceps: 'arm-flex',
  triceps: 'arm-flex-outline',
  core: 'yoga',
};

export function ExerciseIcon({ iconKey, size = 28, color }: { iconKey: string; size?: number; color: string }) {
  const name = EXERCISE_ICON[iconKey] ?? 'dumbbell';
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}

export function GroupIcon({ group, size = 22, color }: { group: MuscleGroup; size?: number; color: string }) {
  return <MaterialCommunityIcons name={GROUP_ICON[group]} size={size} color={color} />;
}
