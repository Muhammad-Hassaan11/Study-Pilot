import test from 'node:test';
import assert from 'node:assert/strict';
import { sessionGroups, sessionTitle, validateDraft, type SessionDraft } from '../src/features/wellness/model.ts';

const ex = (group: 'chest' | 'back' | 'legs' | 'triceps' | 'biceps') => ({ catalogId: group, name: group, group, sets: 3, reps: 8 });

test('workouts are named after their muscle groups, most-trained first', () => {
  assert.equal(sessionTitle({ exercises: [] }), 'Workout');
  assert.equal(sessionTitle({ exercises: [ex('legs'), ex('legs')].map((e, i) => ({ ...e, id: String(i), position: i })) }), 'Legs day');
  const mixed = [ex('triceps'), ex('chest'), ex('chest')].map((e, i) => ({ ...e, id: String(i), position: i }));
  assert.deepEqual(sessionGroups({ exercises: mixed }), ['chest', 'triceps']);
  assert.equal(sessionTitle({ exercises: mixed }), 'Chest & triceps');
  assert.equal(sessionTitle({ exercises: [...mixed, { ...ex('back'), id: 'b', position: 3 }] }), 'Full body');
});

test('a workout needs exercises and an effort level', () => {
  const draft: SessionDraft = { startedAt: 1, effort: 'right', note: '', exercises: [ex('chest')] };
  assert.doesNotThrow(() => validateDraft(draft));
  assert.throws(() => validateDraft({ ...draft, exercises: [] }));
  assert.throws(() => validateDraft({ ...draft, effort: 'hard' as never }));
});
