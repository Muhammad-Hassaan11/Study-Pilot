import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Card, Notice, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { CATALOG, MUSCLE_GROUPS, catalogByGroup, entriesFor, type CatalogEntry, type MuscleGroup } from './catalog';
import { EFFORTS, EFFORT_LABEL, sessionTitle, type Effort } from './model';
import { Emoji } from './emoji';
import { GroupIcon } from './icons';
import { TitleHeader } from '@/components/title-header';
import { relative } from './overview';
import { useWellness } from './provider';
import { usePlannerClock } from '@/features/planner/clock';

const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

export function LogWorkoutScreen() {
  const { colors } = useStudyTheme();
  const { draft, sessions, startDraft, setDraftExercises, clearDraft, createSession } = useWellness();
  const now = usePlannerClock();
  const [group, setGroup] = useState<MuscleGroup>('chest');
  const [effort, setEffort] = useState<Effort>('right');
  const [query, setQuery] = useState('');
  // Inline name box for a custom exercise in the open muscle group (null when closed).
  const [custom, setCustom] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Synchronous guard: a second tap before the re-render must not save the workout twice.
  const saving = useRef(false);
  const search = useRef<TextInput>(null);

  useEffect(() => {
    if (!draft) startDraft();
  }, [draft, startDraft]);

  const selected = useMemo<CatalogEntry[]>(() => draft?.exercises ?? [], [draft]);
  const selectedIds = useMemo(() => new Set(selected.map((e) => e.id)), [selected]);
  const last = sessions[0];
  // The most recent distinct exercises across saved workouts.
  const recent = useMemo(() => {
    const seen = new Map<string, CatalogEntry>();
    for (const s of sessions) for (const e of entriesFor(s.exercises)) if (!seen.has(e.id) && seen.size < 6) seen.set(e.id, e);
    return [...seen.values()];
  }, [sessions]);
  const list = useMemo(() => [...catalogByGroup(group), ...selected.filter((e) => e.group === group && !CATALOG.some((c) => c.id === e.id))], [group, selected]);
  const key = normalize(query);
  const results = useMemo(() => {
    if (!key) return [];
    const pool = [...CATALOG, ...selected.filter((e) => !CATALOG.some((c) => c.id === e.id))];
    return pool.filter((e) => normalize(e.name).includes(key)).slice(0, 8);
  }, [key, selected]);
  const exact = results.some((e) => normalize(e.name) === key);
  const groupLabel = MUSCLE_GROUPS.find((g) => g.id === group)!.label;

  function toggle(entry: CatalogEntry) {
    setError('');
    setDraftExercises(selectedIds.has(entry.id) ? selected.filter((e) => e.id !== entry.id) : [...selected, entry]);
  }
  function addCustom(text: string) {
    const name = text.trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!name) return;
    // A name that matches a listed exercise selects that exercise instead of adding a copy.
    const entry: CatalogEntry = CATALOG.find((c) => normalize(c.name) === normalize(name)) ?? { id: `custom:${normalize(name)}`, name, group, iconKey: '' };
    if (!selectedIds.has(entry.id)) setDraftExercises([...selected, entry]);
    setError('');
    setQuery('');
    setCustom(null);
  }
  function leave() {
    clearDraft();
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/wellness' as never });
  }
  async function save() {
    if (!draft || saving.current) return;
    if (!selected.length) { setError('Tap at least one exercise you did.'); return; }
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      await createSession({
        startedAt: draft.startedAt,
        effort,
        note: '',
        exercises: selected.map((e) => ({ catalogId: e.id, name: e.name, group: e.group, sets: 3, reps: 8 })),
      });
      leave();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the workout.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const row = (entry: CatalogEntry, index: number, caption?: string) => {
    const on = selectedIds.has(entry.id);
    return (
      <Touch key={entry.id} label={`${entry.name}${on ? ', selected' : ''}`} selected={on} onPress={() => toggle(entry)} style={{ borderRadius: on ? 10 : 0, backgroundColor: on ? colors.mint : 'transparent', borderTopWidth: index && !on ? 1 : 0, borderTopColor: colors.border, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt numberOfLines={1} style={{ fontSize: 15 }}>{entry.name}</Txt>
          {!!caption && <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>{caption}</Txt>}
        </View>
        {on
          ? <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={14} color={colors.onAccent} /></View>
          : <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.secondary }} />}
      </Touch>
    );
  };

  const footer = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
        <Txt numberOfLines={1} style={{ fontSize: 13 }}>{selected.length} {selected.length === 1 ? 'exercise' : 'exercises'} · {EFFORT_LABEL[effort]}</Txt>
        {!!selected.length && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {selected.map((e) => (
              <Touch key={e.id} label={`Remove ${e.name}`} onPress={() => toggle(e)} style={{ minHeight: 32, backgroundColor: colors.mint, borderRadius: 16, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Txt numberOfLines={1} style={{ fontSize: 12, color: colors.tileMutedFg }}>{e.name}</Txt>
                <Icon name="close" size={12} color={colors.tileMutedFg} />
              </Touch>
            ))}
          </ScrollView>
        )}
      </View>
      <Touch label="Save workout" disabled={!selected.length || busy} onPress={() => void save()} style={{ backgroundColor: colors.accent, borderRadius: 14, paddingHorizontal: 20, minHeight: 50, alignItems: 'center', opacity: !selected.length ? 0.45 : 1 }}>
        <Txt style={{ color: colors.onAccent, fontSize: 15, fontFamily: fonts.display }}>{busy ? 'Saving…' : 'Save workout'}</Txt>
      </Touch>
    </View>
  );

  return (
    <Screen tab="Wellness" footer={footer}>
      <View style={{ gap: 16 }}>
        <TitleHeader
          title="Log workout"
          subtitle="Tap what you did today."
          onBack={leave}
          right={<Touch label="Cancel" onPress={leave} style={{ paddingHorizontal: 4 }}><Txt style={{ fontSize: 14, color: colors.accent, fontFamily: fonts.semibold }}>Cancel</Txt></Touch>}
        />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 14, minHeight: 50 }}>
          <Icon name="search" size={18} color={colors.secondary} />
          <TextInput
            ref={search}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => { if (key && !exact) addCustom(query); }}
            placeholder="Search or add an exercise"
            placeholderTextColor={colors.secondary}
            accessibilityLabel="Search or add an exercise"
            returnKeyType="done"
            maxLength={80}
            style={{ flex: 1, fontSize: 15, fontFamily: fonts.regular, color: colors.ink, paddingVertical: 10 }}
          />
          {!!query && <Touch label="Clear search" onPress={() => setQuery('')}><Icon name="close" size={16} color={colors.secondary} /></Touch>}
        </View>

        {key ? (
          <Card style={{ padding: 6 }}>
            {results.map((e, i) => row(e, i, MUSCLE_GROUPS.find((g) => g.id === e.group)?.label))}
            {!exact && (
              <Touch label={`Add ${query.trim()} as a custom exercise`} onPress={() => addCustom(query)} style={{ borderTopWidth: results.length ? 1 : 0, borderTopColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name="plus" size={16} color={colors.accent} />
                <Txt numberOfLines={1} style={{ flex: 1, fontSize: 15, color: colors.accent, fontFamily: fonts.semibold }}>Add “{query.trim()}”</Txt>
                <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>{groupLabel}</Txt>
              </Touch>
            )}
          </Card>
        ) : <>
          {last && (
            <View style={{ backgroundColor: colors.goldSoft, borderWidth: 1, borderColor: colors.goldLine, borderRadius: 14, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="refresh" size={20} color={colors.onAccent} /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>Repeat last workout</Txt>
                <Txt variant="label" numberOfLines={1} style={{ fontSize: 15, fontFamily: fonts.display }}>{sessionTitle(last)}</Txt>
                <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>{relative(last.startedAt, now)} · {last.exercises.length} exercises</Txt>
              </View>
              <Touch label={`Repeat ${sessionTitle(last)}`} onPress={() => setDraftExercises(entriesFor(last.exercises))} style={{ borderWidth: 1.5, borderColor: colors.accent, borderRadius: 20, paddingHorizontal: 16 }}>
                <Txt style={{ fontSize: 13, fontFamily: fonts.semibold, color: colors.accent }}>Repeat</Txt>
              </Touch>
            </View>
          )}

          {!!recent.length && (
            <View style={{ gap: 8 }}>
              <Txt variant="section" numberOfLines={1} style={{ fontSize: 17 }}>Recent</Txt>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {recent.map((e) => {
                  const on = selectedIds.has(e.id);
                  return (
                    <Touch key={e.id} label={`${e.name}${on ? ', selected' : ''}`} selected={on} onPress={() => toggle(e)} style={{ borderRadius: 14, borderWidth: 1, borderColor: on ? colors.mint : colors.border, backgroundColor: on ? colors.mint : colors.surface, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Txt numberOfLines={1} style={{ fontSize: 14 }}>{e.name}</Txt>
                      {on && <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={11} color={colors.onAccent} /></View>}
                    </Touch>
                  );
                })}
              </ScrollView>
            </View>
          )}

          <View style={{ gap: 8 }}>
            <Txt variant="section" numberOfLines={1} style={{ fontSize: 17 }}>Muscle group</Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {MUSCLE_GROUPS.map((g) => {
                const on = g.id === group;
                return (
                  <Touch key={g.id} label={`${g.label}${on ? ', selected' : ''}`} selected={on} onPress={() => setGroup(g.id)} style={{ minWidth: 76, alignItems: 'center', gap: 4, paddingVertical: 10, paddingHorizontal: 10, borderWidth: on ? 1.5 : 1, borderColor: on ? colors.accent : colors.border, backgroundColor: on ? colors.mint : colors.surface }}>
                    <GroupIcon group={g.id} size={22} color={on ? colors.tileMutedFg : colors.ink} />
                    <Txt numberOfLines={1} style={{ fontSize: 12, fontFamily: on ? fonts.bold : fonts.regular }}>{g.label}</Txt>
                  </Touch>
                );
              })}
            </ScrollView>
          </View>

          <Card style={{ padding: 8, gap: 2 }}>
            <Txt variant="section" numberOfLines={1} style={{ fontSize: 17, paddingHorizontal: 8, paddingTop: 6, paddingBottom: 4 }}>{groupLabel}</Txt>
            {list.map((e, i) => row(e, i))}
            {custom === null ? (
              <Touch label="Add custom exercise" onPress={() => setCustom('')} style={{ borderTopWidth: 1, borderTopColor: colors.border, borderRadius: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Icon name="plus" size={15} color={colors.accent} />
                <Txt style={{ fontSize: 14, color: colors.accent, fontFamily: fonts.semibold }}>Add custom exercise</Txt>
              </Touch>
            ) : (
              <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TextInput
                  autoFocus
                  value={custom}
                  onChangeText={setCustom}
                  onSubmitEditing={() => addCustom(custom)}
                  placeholder={`New ${groupLabel.toLowerCase()} exercise`}
                  placeholderTextColor={colors.secondary}
                  accessibilityLabel={`Name of the new ${groupLabel.toLowerCase()} exercise`}
                  returnKeyType="done"
                  maxLength={80}
                  style={{ flex: 1, minHeight: 44, borderWidth: 1, borderColor: colors.accent, borderRadius: 12, paddingHorizontal: 12, fontSize: 15, fontFamily: fonts.regular, color: colors.ink, backgroundColor: colors.surface }}
                />
                <Touch label="Add exercise" disabled={!custom.trim()} onPress={() => addCustom(custom)} style={{ backgroundColor: colors.accent, paddingHorizontal: 14, alignItems: 'center', opacity: custom.trim() ? 1 : 0.45 }}>
                  <Txt style={{ fontSize: 14, color: colors.onAccent, fontFamily: fonts.semibold }}>Add</Txt>
                </Touch>
                <Touch label="Cancel new exercise" onPress={() => setCustom(null)}><Icon name="close" size={16} color={colors.secondary} /></Touch>
              </View>
            )}
          </Card>
        </>}

        <View style={{ gap: 8 }}>
          <Txt variant="section" numberOfLines={1} style={{ fontSize: 17 }}>How hard was it?</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {EFFORTS.map((e) => {
              const on = e === effort;
              return (
                <Touch key={e} label={`${EFFORT_LABEL[e]}${on ? ', selected' : ''}`} selected={on} onPress={() => setEffort(e)} style={{ flex: 1, minHeight: 50, borderWidth: on ? 1.5 : 1, borderColor: on ? colors.accent : colors.border, backgroundColor: on ? colors.mint : colors.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 6 }}>
                  <Emoji name={e} size={20} />
                  <Txt numberOfLines={1} style={{ fontSize: 13, fontFamily: on ? fonts.bold : fonts.regular, color: on ? colors.tileMutedFg : colors.ink }}>{EFFORT_LABEL[e]}</Txt>
                </Touch>
              );
            })}
          </View>
        </View>

        {!!error && <Notice error>{error}</Notice>}
      </View>
    </Screen>
  );
}
