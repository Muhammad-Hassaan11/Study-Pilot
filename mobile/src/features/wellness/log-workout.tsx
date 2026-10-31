import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Brand, Button, Notice, Screen, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { catalogByGroup, type CatalogEntry, type MuscleGroup } from './catalog';
import { MuscleGroupTabs } from './components/muscle-group-tabs';
import { ExerciseTile } from './components/exercise-tile';
import { SelectedChips } from './components/selected-chips';
import { useWellness } from './provider';

export function LogWorkoutScreen() {
  const { colors } = useStudyTheme();
  const { draft, startDraft, setDraftExercises } = useWellness();
  const [group, setGroup] = useState<MuscleGroup>('chest');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!draft) startDraft();
  }, [draft, startDraft]);

  const selected = useMemo<CatalogEntry[]>(() => draft?.exercises ?? [], [draft]);
  const selectedIds = useMemo(() => new Set(selected.map((e) => e.id)), [selected]);
  const entries = useMemo(() => catalogByGroup(group), [group]);

  function toggle(entry: CatalogEntry) {
    const next = selectedIds.has(entry.id)
      ? selected.filter((e) => e.id !== entry.id)
      : [...selected, entry];
    setDraftExercises(next);
  }

  function remove(id: string) {
    setDraftExercises(selected.filter((e) => e.id !== id));
  }

  function next() {
    if (!selected.length) {
      setError('Add at least one exercise before finishing.');
      return;
    }
    setError('');
    router.push({ pathname: '/wellness-feeling' as never });
  }

  return (
    <Screen tab="More">
      <Brand back />
      <View style={{ gap: 20 }}>
        <View style={{ gap: 6 }}>
          <Txt variant="title">Build your workout</Txt>
          <Txt variant="muted" style={{ fontSize: 17 }}>
            Tap the exercises you did. We’ll keep the rest simple.
          </Txt>
        </View>

        <MuscleGroupTabs active={group} onChange={setGroup} />

        <Txt variant="section" style={{ fontSize: 26 }}>
          {labelFor(group)} exercises
        </Txt>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, rowGap: 20 }}>
          {entries.map((entry) => (
            <ExerciseTile
              key={entry.id}
              entry={entry}
              selected={selectedIds.has(entry.id)}
              onToggle={() => toggle(entry)}
            />
          ))}
        </View>

        <SelectedChips selected={selected} onRemove={remove} />

        <Txt variant="small" style={{ color: colors.secondary }}>
          Sets, reps and weight are optional.
        </Txt>

        {!!error && <Notice error>{error}</Notice>}

        <Button
          title="Finish workout"
          disabled={selected.length === 0}
          onPress={next}
        />
        <Button
          title="+ Add custom exercise"
          secondary
          onPress={() => setError('Custom exercises are coming soon.')}
        />
      </View>
    </Screen>
  );
}

function labelFor(group: MuscleGroup): string {
  return group.charAt(0).toUpperCase() + group.slice(1);
}
