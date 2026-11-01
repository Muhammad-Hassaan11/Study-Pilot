import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import type { MuscleGroup } from './catalog';

export type MciName = ComponentProps<typeof MaterialCommunityIcons>['name'];

// One icon per muscle group. Exercises are shown by name only, since no icon set draws each lift.
// The font is loaded with the app fonts in app/_layout.tsx, so these never appear blank.
const GROUP_ICON: Record<MuscleGroup, MciName> = {
  chest: 'dumbbell',
  back: 'human-handsdown',
  shoulders: 'human-handsup',
  legs: 'run',
  biceps: 'arm-flex-outline',
  triceps: 'arm-flex',
  core: 'stomach',
};

export function GroupIcon({ group, size = 22, color }: { group: MuscleGroup; size?: number; color: string }) {
  return <MaterialCommunityIcons name={GROUP_ICON[group]} size={size} color={color} />;
}

export function Mci({ name, size = 22, color }: { name: MciName; size?: number; color: string }) {
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}
