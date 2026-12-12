import assert from 'node:assert/strict';
import test from 'node:test';
import { canPull, onPull, refreshAll } from '../src/lib/refresh.ts';
import { coverPage, goesBack, isBackSwipe, pageCovered } from '../src/lib/swipe.ts';

test('a pull runs every load once; a failed or slow one never blocks the rest', async () => {
  const done: string[] = [];
  const off = [onPull(() => { done.push('a'); }), onPull(async () => { throw new Error('x'); }), onPull(() => { throw new Error('now'); }), onPull(() => new Promise(() => {})), onPull(async () => { done.push('b'); })];
  const start = Date.now(); await refreshAll(60);
  assert.deepEqual(done, ['a', 'b']); assert.ok(Date.now() - start < 1000);
  off.forEach(stop => stop()); await refreshAll(60); assert.equal(done.length, 2);
});
test('pages where something is written do not refresh', () => {
  for (const path of ['/overview', '/timetable', '/deadlines', '/notes', '/club', '/clubs', '/hisaab', '/hisaab-reports', '/course/1', '/activities/history', '/lms/courses', '/career', '/cv-list']) assert.ok(canPull(path), path);
  for (const path of ['/deadline-editor', '/course-note', '/journal-entry', '/timetable-import', '/hisaab-report', '/hisaab-setup', '/club-post', '/join-room', '/lms/quiz/7', '/lms/create-quiz', '/activities/live', '/onboarding/role', '/sign-in', '/cv-builder']) assert.ok(!canPull(path), path);
});
test('only a clear swipe from the left edge goes back', () => {
  assert.ok(isBackSwipe(10, 30, 5)); assert.ok(!isBackSwipe(80, 60, 0)); assert.ok(!isBackSwipe(10, 20, 30)); assert.ok(!isBackSwipe(10, -40, 0)); assert.ok(!isBackSwipe(10, 8, 0));
  assert.deepEqual([goesBack(120, 0), goesBack(50, 0.9), goesBack(50, 0.1), goesBack(20, 2)], [true, true, false, false]);
});

test('an open sheet stops the swipe until every sheet is closed', () => {
  const a = coverPage(), b = coverPage();
  a(); a(); assert.equal(pageCovered(), true);
  b(); assert.equal(pageCovered(), false);
});
