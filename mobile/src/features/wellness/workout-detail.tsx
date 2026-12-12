import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Brand, Button, Card, Dialog, Field, Notice, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { useWellness } from './provider';
import { entriesFor } from './catalog';
import { GroupIcon } from './icons';
import { EFFORT_LABEL, sessionTitle } from './model';
import { Emoji, FEELING_LABEL, sessionEmoji } from './emoji';
import { relative } from './overview';
import { usePlannerClock } from '@/features/planner/clock';

export function WorkoutDetailScreen() {
  const { colors } = useStudyTheme();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { getSession, updateNote, deleteSession, startDraft, setDraftExercises } = useWellness();
  const session = sessionId ? getSession(sessionId) : undefined;
  const now = usePlannerClock();
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(session?.note ?? '');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const title = useMemo(() => (session ? sessionTitle(session) : ''), [session]);
  useEffect(() => {
    if (session && !editing) setNote(session.note);
  }, [session, editing]);

  if (!session) {
    return (
      <Screen tab="Wellness">
        <Brand back />
        <View style={{ gap: 16 }}>
          <Txt variant="title">Workout not found</Txt>
          <Txt variant="muted">It may have been deleted on another device.</Txt>
          <Button title="Back to Wellness" onPress={() => router.replace({ pathname: '/wellness' as never })} />
        </View>
      </Screen>
    );
  }

  async function saveNote() {
    setError('');
    try {
      await updateNote(session!.id, note.trim());
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the note.');
    }
  }

  function repeat() {
    const picks = entriesFor(session!.exercises);
    startDraft();
    setDraftExercises(picks);
    router.replace({ pathname: '/wellness-log' as never });
  }

  async function remove() {
    try {
      await deleteSession(session!.id);
      setConfirmDelete(false);
      router.replace({ pathname: '/wellness' as never });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete the workout.');
    }
  }

  const face = sessionEmoji(session);
  const faceLabel = session.effort ? EFFORT_LABEL[session.effort] : session.feeling ? 'Felt ' + FEELING_LABEL[session.feeling].toLowerCase() : '';

  return (
    <Screen tab="Wellness">
      <Brand back />
      <View style={{ gap: 20 }}>
        <View style={{ gap: 10 }}>
          <Txt variant="title">{title}</Txt>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingVertical: 6,
                paddingHorizontal: 12,
                borderRadius: 999,
                backgroundColor: colors.completedChipBg,
              }}
            >
              <Icon name="check" size={14} color={colors.completedChipFg} />
              <Txt variant="small" style={{ color: colors.completedChipFg }}>
                Completed
              </Txt>
            </View>
            <Txt variant="small">{relative(session.startedAt, now)}</Txt>
          </View>
        </View>

        <Card style={{ padding: 18, backgroundColor: colors.mint, gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 24, alignItems: 'center' }}>
            <View style={{ gap: 2 }}>
              <Txt variant="section" style={{ fontSize: 32 }}>
                {session.exercises.length}
              </Txt>
              <Txt variant="small">exercises</Txt>
            </View>
            <View style={{ gap: 2, flex: 1 }}>
              {face && <Emoji name={face} size={30} />}
              <Txt variant="small">{faceLabel}</Txt>
            </View>
          </View>
        </Card>

        <View style={{ gap: 10 }}>
          <Txt variant="section" style={{ fontSize: 24 }}>
            Exercises
          </Txt>
          <Card style={{ padding: 0 }}>
            {session.exercises.map((ex, index) => (
              <View
                key={ex.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: 14,
                  borderTopWidth: index === 0 ? 0 : 1,
                  borderTopColor: colors.border,
                }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: colors.tileMutedBg,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <GroupIcon
                    group={ex.group}
                    size={20}
                    color={colors.tileMutedFg}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="section" style={{ fontSize: 17 }}>
                    {ex.name}
                  </Txt>
                  <Txt variant="small">
                    {ex.sets} sets × {ex.reps} reps
                  </Txt>
                </View>
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  {Array.from({ length: ex.sets }).map((_, i) => (
                    <View
                      key={i}
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 10,
                        backgroundColor: colors.success,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon name="check" size={12} color={colors.onAccent} />
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </Card>
        </View>

        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Txt variant="section" style={{ flex: 1, fontSize: 24 }}>
              Your note
            </Txt>
            {!editing && (
              <Touch
                label="Edit note"
                onPress={() => {
                  setNote(session.note);
                  setEditing(true);
                }}
                style={{
                  flexDirection: 'row',
                  gap: 6,
                  alignItems: 'center',
                  paddingVertical: 6,
                  paddingHorizontal: 12,
                  borderRadius: 999,
                  backgroundColor: colors.muted,
                }}
              >
                <Icon name="edit" size={14} />
                <Txt variant="small">Edit</Txt>
              </Touch>
            )}
          </View>
          {editing ? (
            <View style={{ gap: 10 }}>
              <Field
                label="Note"
                placeholder="Write a note about this workout…"
                value={note}
                onChangeText={setNote}
                multiline
                numberOfLines={4}
                style={{ minHeight: 100, textAlignVertical: 'top' }}
              />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Button title="Cancel" secondary onPress={() => setEditing(false)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button title="Save note" onPress={() => void saveNote()} />
                </View>
              </View>
            </View>
          ) : (
            <Card style={{ padding: 16 }}>
              <Txt variant={session.note ? 'body' : 'muted'}>
                {session.note || 'No note yet.'}
              </Txt>
            </Card>
          )}
        </View>

        <Touch
          label="Reflect in Daily Journal"
          onPress={() => router.push({ pathname: '/journal' as never })}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
            padding: 16,
            borderRadius: 16,
            backgroundColor: colors.mint,
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="book" size={20} color={colors.success} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="section" style={{ fontSize: 17 }}>
              Reflect in Daily Journal
            </Txt>
            <Txt variant="small">
              Capture how this workout made you feel, what went well, or what you want to try next.
            </Txt>
          </View>
          <Icon name="chevron" size={18} color={colors.success} />
        </Touch>

        {!!error && <Notice error>{error}</Notice>}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button title="Edit workout" secondary onPress={() => setConfirmDelete(true)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Repeat workout" onPress={repeat} />
          </View>
        </View>
      </View>

      <Dialog
        visible={confirmDelete}
        title="Delete this workout?"
        onClose={() => setConfirmDelete(false)}
        actions={
          <View style={{ gap: 10 }}>
            <Button title="Delete workout" danger onPress={() => void remove()} />
            <Button title="Keep workout" secondary onPress={() => setConfirmDelete(false)} />
          </View>
        }
      >
        It will disappear from Recent moments.
      </Dialog>
    </Screen>
  );
}
