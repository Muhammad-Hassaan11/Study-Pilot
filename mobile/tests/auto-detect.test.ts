import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyDetect, gpsMeters, mergeDetect, parseDetect, resolveSuggestion, sessionsFrom, suggestionText, type Transition } from '../src/features/activities/auto-detect.ts';
import { session } from '../src/features/activities/model.ts';

const min = 60_000;
const ev = (type: Transition['type'], transition: Transition['transition'], at: number): Transition => ({ type, transition, wallTimeMs: at, elapsedRealtimeMs: at });
const T0 = 1_800_000_000_000;

test('enter then exit of the same type becomes one session', () => {
  const { sessions, open } = sessionsFrom([ev('WALKING', 'exit', T0 + 24 * min), ev('WALKING', 'enter', T0)]);
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].kind, 'Walk');
  assert.equal(sessions[0].seconds, 24 * 60);
  assert.equal(open, null);
});

test('short, unmatched, garbage and duplicate events are ignored', () => {
  const { sessions } = sessionsFrom([
    ev('RUNNING', 'enter', T0), ev('RUNNING', 'exit', T0 + 2 * min), // too short
    ev('WALKING', 'exit', T0 + 3 * min), // exit without enter
    { type: 'STILL', transition: 'enter', wallTimeMs: T0, elapsedRealtimeMs: 0 }, null, 'x',
    ev('ON_BICYCLE', 'enter', T0 + 10 * min), ev('ON_BICYCLE', 'enter', T0 + 10 * min), ev('ON_BICYCLE', 'exit', T0 + 30 * min), ev('ON_BICYCLE', 'exit', T0 + 30 * min),
  ]);
  assert.deepEqual(sessions.map((s) => [s.kind, s.seconds]), [['Cycle', 20 * 60]]);
});

test('an open enter carries over to the next drain; stale enters expire', () => {
  const first = sessionsFrom([ev('WALKING', 'enter', T0)], null, T0 + min);
  assert.equal(first.open?.type, 'WALKING');
  const second = sessionsFrom([ev('WALKING', 'exit', T0 + 15 * min)], first.open);
  assert.equal(second.sessions.length, 1);
  assert.equal(sessionsFrom([], first.open, T0 + 7 * 3600_000).open, null);
});

test('merge suppresses dismissed ids, overlaps and windows already saved', () => {
  const walk = [ev('WALKING', 'enter', T0), ev('WALKING', 'exit', T0 + 20 * min)];
  let s = mergeDetect(emptyDetect(), walk, [], null, T0 + 21 * min);
  assert.equal(s.suggestions.length, 1);
  assert.equal(mergeDetect(s, walk, [], null, T0).suggestions.length, 1); // deduped
  s = resolveSuggestion(s, s.suggestions[0].id);
  assert.equal(mergeDetect(s, walk, [], null, T0).suggestions.length, 0); // dismissed stays dismissed
  const saved = { ...session('a', 'Walk', T0 + 5 * min), seconds: 600, state: 'saved' as const };
  assert.equal(mergeDetect(emptyDetect(), walk, [saved], null, T0).suggestions.length, 0);
});

test('distance comes from a GPS draft covering the window, otherwise duration', () => {
  const draft = { ...session('d', 'Walk', T0), points: [0, 10, 20].map((m, i) => ({ lat: 0, lon: 0, accuracy: 3, time: T0 + m * min, segment: 0, meters: i * 1050, seconds: 0 })) };
  assert.equal(gpsMeters(draft, T0, T0 + 20 * min), 2100);
  assert.equal(gpsMeters({ ...draft, source: 'manual' }, T0, T0 + 20 * min), null);
  const s = mergeDetect(emptyDetect(), [ev('WALKING', 'enter', T0), ev('WALKING', 'exit', T0 + 20 * min)], [], draft, T0);
  assert.equal(suggestionText(s.suggestions[0]), 'Looks like you walked 2.1 km. Save it?');
  assert.equal(suggestionText({ ...s.suggestions[0], meters: null, seconds: 24 * 60 }), 'Looks like you walked for 24 min. Save it?');
});

test('parse tolerates corrupt storage', () => {
  assert.deepEqual(parseDetect('{bad'), emptyDetect());
  assert.deepEqual(parseDetect(null), emptyDetect());
});

test('visibleSuggestions hides suggestions overlapping saved activities or the live draft', async () => {
  const { visibleSuggestions } = await import('../src/features/activities/auto-detect.ts');
  const s = mergeDetect(emptyDetect(), [ev('WALKING', 'enter', T0), ev('WALKING', 'exit', T0 + 20 * min)], [], null, T0).suggestions;
  assert.equal(visibleSuggestions(s, [], null).length, 1);
  const saved = { ...session('a', 'Walk', T0 + 10 * min), seconds: 900, state: 'saved' as const };
  assert.equal(visibleSuggestions(s, [saved], null).length, 0);
  const draft = { ...session('d', 'Walk', T0 - min), checkpoint: T0 + 30 * min };
  assert.equal(visibleSuggestions(s, [], draft).length, 0);
  const later = { ...session('e', 'Walk', T0 + 60 * min) };
  assert.equal(visibleSuggestions(s, [], later).length, 1);
});
