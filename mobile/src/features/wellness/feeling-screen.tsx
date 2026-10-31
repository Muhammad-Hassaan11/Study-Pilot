import { useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Brand, Button, Card, Field, Notice, Screen, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { FEELINGS, type Feeling } from './model';
import { FeelingPill } from './components/feeling-pill';
import { SelectedChips } from './components/selected-chips';
import { useWellness } from './provider';

export function FeelingScreen() {
  const { colors } = useStudyTheme();
  const { draft, createSession, clearDraft } = useWellness();
  const [feeling, setFeeling] = useState<Feeling | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Synchronous guard: a second tap before the re-render must not save the workout twice.
  const saving = useRef(false);

  const selected = draft?.exercises ?? [];

  if (!draft || selected.length === 0) {
    return (
      <Screen tab="More">
        <Brand back />
        <View style={{ gap: 16 }}>
          <Txt variant="title">No workout in progress</Txt>
          <Txt variant="muted">Choose some exercises first.</Txt>
          <Button title="Pick exercises" onPress={() => router.replace({ pathname: '/wellness-log' as never })} />
        </View>
      </Screen>
    );
  }

  async function save() {
    if (!feeling) {
      setError('Pick how you felt to finish the workout.');
      return;
    }
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      const session = await createSession({
        startedAt: draft!.startedAt,
        feeling,
        note: note.trim(),
        exercises: selected.map((entry) => ({
          catalogId: entry.id,
          name: entry.name,
          group: entry.group,
          sets: 3,
          reps: 8,
        })),
      });
      clearDraft();
      router.replace({ pathname: '/wellness-session/[sessionId]' as never, params: { sessionId: session.id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the workout.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen tab="More">
      <Brand back />
      <View style={{ gap: 20 }}>
        <View style={{ gap: 6 }}>
          <Txt variant="small" style={{ letterSpacing: 3, color: colors.success }}>
            FINAL STEP
          </Txt>
          <Txt variant="title">How are you feeling?</Txt>
          <Txt variant="muted" style={{ fontSize: 17 }}>
            Choose one feeling to finish your workout.
          </Txt>
        </View>

        <Card style={{ padding: 16, gap: 10 }}>
          <Txt variant="section">
            Today’s workout · <Txt style={{ color: colors.success }}>{selected.length} exercises</Txt>
          </Txt>
          <SelectedChips selected={selected} readOnly />
        </Card>

        <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'space-between' }}>
          {FEELINGS.map((f) => (
            <FeelingPill
              key={f}
              feeling={f}
              selected={feeling === f}
              onPress={() => setFeeling(f)}
            />
          ))}
        </View>

        <Field
          label="Anything you want to remember?"
          hint="Optional"
          placeholder="Write a note about this workout…"
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={4}
          style={{ minHeight: 100, textAlignVertical: 'top' }}
        />

        <Txt variant="small" style={{ color: colors.secondary }}>
          Your workout will appear in Recent moments.
        </Txt>

        {!!error && <Notice error>{error}</Notice>}

        <Button
          title="Save workout"
          disabled={!feeling || busy}
          busy={busy}
          onPress={() => void save()}
        />
      </View>
    </Screen>
  );
}
