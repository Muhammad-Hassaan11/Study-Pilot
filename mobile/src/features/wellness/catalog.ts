export type MuscleGroup = 'chest' | 'back' | 'shoulders' | 'legs' | 'biceps' | 'triceps' | 'core';

export type CatalogEntry = {
  id: string;
  name: string;
  group: MuscleGroup;
  iconKey: string;
};

export const MUSCLE_GROUPS: { id: MuscleGroup; label: string; iconKey: string }[] = [
  { id: 'chest', label: 'Chest', iconKey: 'chest' },
  { id: 'back', label: 'Back', iconKey: 'back' },
  { id: 'shoulders', label: 'Shoulders', iconKey: 'shoulders' },
  { id: 'legs', label: 'Legs', iconKey: 'legs' },
  { id: 'biceps', label: 'Biceps', iconKey: 'biceps' },
  { id: 'triceps', label: 'Triceps', iconKey: 'triceps' },
  { id: 'core', label: 'Core', iconKey: 'core' },
];

export const CATALOG: CatalogEntry[] = [
  { id: 'chest-bench-press', name: 'Bench press', group: 'chest', iconKey: 'bench-press' },
  { id: 'chest-incline-press', name: 'Incline press', group: 'chest', iconKey: 'incline-press' },
  { id: 'chest-chest-fly', name: 'Chest fly', group: 'chest', iconKey: 'chest-fly' },
  { id: 'chest-push-ups', name: 'Push-ups', group: 'chest', iconKey: 'push-ups' },
  { id: 'chest-cable-crossover', name: 'Cable crossover', group: 'chest', iconKey: 'cable-crossover' },
  { id: 'chest-dumbbell-press', name: 'Dumbbell press', group: 'chest', iconKey: 'dumbbell-press' },
  { id: 'chest-dips', name: 'Dips', group: 'chest', iconKey: 'dips' },
  { id: 'chest-pec-deck', name: 'Pec deck', group: 'chest', iconKey: 'pec-deck' },

  { id: 'back-pull-ups', name: 'Pull-ups', group: 'back', iconKey: 'pull-ups' },
  { id: 'back-lat-pulldown', name: 'Lat pulldown', group: 'back', iconKey: 'lat-pulldown' },
  { id: 'back-seated-cable-row', name: 'Seated cable row', group: 'back', iconKey: 'seated-cable-row' },
  { id: 'back-bent-over-row', name: 'Bent-over row', group: 'back', iconKey: 'bent-over-row' },
  { id: 'back-single-arm-dumbbell-row', name: 'Single-arm dumbbell row', group: 'back', iconKey: 'single-arm-dumbbell-row' },
  { id: 'back-face-pull', name: 'Face pull', group: 'back', iconKey: 'face-pull' },
  { id: 'back-straight-arm-pulldown', name: 'Straight-arm pulldown', group: 'back', iconKey: 'straight-arm-pulldown' },
  { id: 'back-back-extension', name: 'Back extension', group: 'back', iconKey: 'back-extension' },

  { id: 'shoulders-overhead-press', name: 'Overhead press', group: 'shoulders', iconKey: 'overhead-press' },
  { id: 'shoulders-lateral-raise', name: 'Lateral raise', group: 'shoulders', iconKey: 'lateral-raise' },
  { id: 'shoulders-front-raise', name: 'Front raise', group: 'shoulders', iconKey: 'front-raise' },
  { id: 'shoulders-rear-delt-fly', name: 'Rear delt fly', group: 'shoulders', iconKey: 'rear-delt-fly' },
  { id: 'shoulders-arnold-press', name: 'Arnold press', group: 'shoulders', iconKey: 'arnold-press' },
  { id: 'shoulders-upright-row', name: 'Upright row', group: 'shoulders', iconKey: 'upright-row' },
  { id: 'shoulders-face-pull', name: 'Face pull', group: 'shoulders', iconKey: 'face-pull' },
  { id: 'shoulders-shrugs', name: 'Shrugs', group: 'shoulders', iconKey: 'shrugs' },

  { id: 'legs-squat', name: 'Squat', group: 'legs', iconKey: 'squat' },
  { id: 'legs-leg-press', name: 'Leg press', group: 'legs', iconKey: 'leg-press' },
  { id: 'legs-lunges', name: 'Lunges', group: 'legs', iconKey: 'lunges' },
  { id: 'legs-romanian-deadlift', name: 'Romanian deadlift', group: 'legs', iconKey: 'romanian-deadlift' },
  { id: 'legs-leg-extension', name: 'Leg extension', group: 'legs', iconKey: 'leg-extension' },
  { id: 'legs-leg-curl', name: 'Leg curl', group: 'legs', iconKey: 'leg-curl' },
  { id: 'legs-calf-raise', name: 'Calf raise', group: 'legs', iconKey: 'calf-raise' },
  { id: 'legs-step-ups', name: 'Step-ups', group: 'legs', iconKey: 'step-ups' },

  { id: 'biceps-barbell-curl', name: 'Barbell curl', group: 'biceps', iconKey: 'barbell-curl' },
  { id: 'biceps-dumbbell-curl', name: 'Dumbbell curl', group: 'biceps', iconKey: 'dumbbell-curl' },
  { id: 'biceps-hammer-curl', name: 'Hammer curl', group: 'biceps', iconKey: 'hammer-curl' },
  { id: 'biceps-preacher-curl', name: 'Preacher curl', group: 'biceps', iconKey: 'preacher-curl' },
  { id: 'biceps-concentration-curl', name: 'Concentration curl', group: 'biceps', iconKey: 'concentration-curl' },
  { id: 'biceps-cable-curl', name: 'Cable curl', group: 'biceps', iconKey: 'cable-curl' },
  { id: 'biceps-incline-curl', name: 'Incline curl', group: 'biceps', iconKey: 'incline-curl' },
  { id: 'biceps-reverse-curl', name: 'Reverse curl', group: 'biceps', iconKey: 'reverse-curl' },

  { id: 'triceps-triceps-pushdown', name: 'Triceps pushdown', group: 'triceps', iconKey: 'triceps-pushdown' },
  { id: 'triceps-overhead-extension', name: 'Overhead extension', group: 'triceps', iconKey: 'overhead-extension' },
  { id: 'triceps-skull-crushers', name: 'Skull crushers', group: 'triceps', iconKey: 'skull-crushers' },
  { id: 'triceps-close-grip-bench-press', name: 'Close-grip bench press', group: 'triceps', iconKey: 'close-grip-bench-press' },
  { id: 'triceps-bench-dips', name: 'Bench dips', group: 'triceps', iconKey: 'bench-dips' },
  { id: 'triceps-rope-pushdown', name: 'Rope pushdown', group: 'triceps', iconKey: 'rope-pushdown' },
  { id: 'triceps-single-arm-extension', name: 'Single-arm extension', group: 'triceps', iconKey: 'single-arm-extension' },
  { id: 'triceps-diamond-push-ups', name: 'Diamond push-ups', group: 'triceps', iconKey: 'diamond-push-ups' },

  { id: 'core-plank', name: 'Plank', group: 'core', iconKey: 'plank' },
  { id: 'core-crunches', name: 'Crunches', group: 'core', iconKey: 'crunches' },
  { id: 'core-leg-raises', name: 'Leg raises', group: 'core', iconKey: 'leg-raises' },
  { id: 'core-russian-twists', name: 'Russian twists', group: 'core', iconKey: 'russian-twists' },
  { id: 'core-bicycle-crunches', name: 'Bicycle crunches', group: 'core', iconKey: 'bicycle-crunches' },
  { id: 'core-dead-bug', name: 'Dead bug', group: 'core', iconKey: 'dead-bug' },
  { id: 'core-mountain-climbers', name: 'Mountain climbers', group: 'core', iconKey: 'mountain-climbers' },
  { id: 'core-side-plank', name: 'Side plank', group: 'core', iconKey: 'side-plank' },
];

export function catalogByGroup(group: MuscleGroup): CatalogEntry[] {
  return CATALOG.filter((entry) => entry.group === group);
}

export function catalogLookup(id: string): CatalogEntry | undefined {
  return CATALOG.find((entry) => entry.id === id);
}

// Picks for repeating a saved workout. Custom exercises are not in the catalog, so they are rebuilt.
export function entriesFor(exercises: { catalogId: string; name: string; group: MuscleGroup }[]): CatalogEntry[] {
  return exercises.map((ex) => catalogLookup(ex.catalogId) ?? { id: ex.catalogId, name: ex.name, group: ex.group, iconKey: '' });
}
