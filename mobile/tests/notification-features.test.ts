import test from 'node:test';
import assert from 'node:assert/strict';
import { allFeaturesOn, defaultPreferences, filterPlanner, parsePreferences, resolveFeatures, withFeature } from '../src/features/rooms/notification-model.ts';

const desired = [
  { id: 'planning:u:c1:r:a', target: 'series1:2026-01-01' },
  { id: 'planning:u:d1:r:b', target: 'd1' },
  { id: 'planning:u:d2:r:c', target: 'd2' },
];
const deadlines = new Set(['d1', 'd2']);

test('all features are on by default and for older settings', () => {
  assert.deepEqual(resolveFeatures(), allFeaturesOn());
  assert.deepEqual(resolveFeatures({ workout: false }), { ...allFeaturesOn(), workout: false });
  assert.equal(parsePreferences(JSON.stringify(defaultPreferences(1)), 1).features, undefined);
});

test('features are stored, completed and validated', () => {
  const stored = { ...defaultPreferences(1), features: { clubs: false } };
  assert.deepEqual(parsePreferences(JSON.stringify(stored), 1).features, { ...allFeaturesOn(), clubs: false });
  for (const features of [null, [], { clubs: 'no' }, 3]) assert.throws(() => parsePreferences(JSON.stringify({ ...defaultPreferences(1), features }), 1), /not been replaced/);
});

test('planner reminders are filtered per feature', () => {
  const on = allFeaturesOn();
  assert.equal(filterPlanner(desired, on, deadlines).length, 3);
  assert.deepEqual(filterPlanner(desired, { ...on, classes: false }, deadlines).map(r => r.target), ['d1', 'd2']);
  assert.deepEqual(filterPlanner(desired, { ...on, deadlines: false }, deadlines).map(r => r.target), ['series1:2026-01-01']);
  assert.deepEqual(filterPlanner(desired, { ...on, classes: false, deadlines: false }, deadlines), []);
});

test('withFeature merges one switch without touching the rest', () => {
  const base = defaultPreferences(1);
  const off = withFeature(base, 'workout', false);
  assert.deepEqual(off.features, { ...allFeaturesOn(), workout: false });
  const both = withFeature(off, 'clubs', false);
  assert.deepEqual(both.features, { ...allFeaturesOn(), workout: false, clubs: false });
  assert.deepEqual(withFeature(both, 'workout', true).features, { ...allFeaturesOn(), clubs: false });
  assert.deepEqual({ ...off, features: undefined }, { ...base, features: undefined });
});
