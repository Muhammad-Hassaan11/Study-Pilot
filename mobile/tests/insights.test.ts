import test from 'node:test';
import assert from 'node:assert/strict';
import { createTracker } from '../src/features/insights/tracker.ts';
import { DAY, effortEstimate, hourLabel, median, observeDeadlines, parseDone, parseOpens, recordOpen, reminderHour, samplesFrom } from '../src/features/insights/estimate.ts';

const s = (kind: string, course: string, days: number) => ({ kind, course, days });
test('effort estimate needs 3 samples, prefers kind+course then kind', () => {
  assert.equal(effortEstimate([s('Quiz', 'a', 2), s('Quiz', 'a', 4)], 'Quiz', 'a'), null);
  assert.equal(effortEstimate([s('Quiz', 'a', 2), s('Quiz', 'a', 4), s('Quiz', 'a', 3)], 'Quiz', 'a'), 3);
  const mixed = [s('Quiz', 'a', 1), s('Quiz', 'a', 1), s('Quiz', 'b', 9), s('Quiz', 'b', 9), s('Quiz', 'b', 9)];
  assert.equal(effortEstimate(mixed, 'Quiz', 'a'), 9);
  assert.equal(effortEstimate(mixed, 'Exam', 'a'), null);
  assert.equal(effortEstimate([s('Quiz', 'a', 0.1), s('Quiz', 'a', 0.2), s('Quiz', 'a', 0.1)], 'Quiz', 'a'), 1);
  assert.equal(median([1, 2, 3, 10]), 2.5);
});
test('observeDeadlines records first sight and completion transitions', () => {
  let st = observeDeadlines({}, [{ id: 'x', done: false, type: 'Quiz', courseId: 'c' }, { id: 'old', done: true, type: 'Quiz', courseId: 'c' }], 100);
  assert.deepEqual(Object.keys(st), ['x']);
  assert.equal(observeDeadlines(st, [{ id: 'x', done: false, type: 'Quiz', courseId: 'c' }], 200), st);
  st = observeDeadlines(st, [{ id: 'x', done: true, type: 'Quiz', courseId: 'c' }], 3 * DAY + 100);
  assert.equal(st.x.completedAt, 3 * DAY + 100);
  assert.equal(observeDeadlines(st, [{ id: 'x', done: true, type: 'Quiz', courseId: 'c' }], 9 * DAY), st);
  assert.equal(samplesFrom(st, [{ id: 'x', type: 'Quiz', courseId: 'c' }])[0].days, 3);
  st = observeDeadlines(st, [{ id: 'x', done: false, type: 'Quiz', courseId: 'c' }], 10 * DAY);
  assert.equal(st.x.completedAt, undefined);
});
test('corrupt stores parse to empty', () => {
  assert.deepEqual(parseDone('{nope'), {});
  assert.deepEqual(parseDone('[1]'), {});
  assert.deepEqual(parseOpens('garbage', 0), []);
  assert.deepEqual(parseOpens('{"a":1}', 0), []);
});
test('reminder hour: most common in 30 days, min 5 opens, retention and cap', () => {
  const now = 100 * DAY;
  let o: ReturnType<typeof recordOpen> = [];
  for (let i = 0; i < 4; i++) o = recordOpen(o, now - i * DAY, 20);
  assert.equal(reminderHour(o, now), null);
  o = recordOpen(o, now - 5 * DAY, 8);
  assert.equal(reminderHour(o, now), 20);
  o = recordOpen(o, now - 40 * DAY, 3);
  assert.equal(o.some(x => x.hour === 3), true);
  o = recordOpen(o, now, 20);
  assert.equal(o.some(x => x.hour === 3), false);
  let big: typeof o = [];
  for (let i = 0; i < 500; i++) big = recordOpen(big, now - 1000 + i, 9);
  assert.ok(big.length <= 200);
  assert.equal(hourLabel(20), '8 PM');
  assert.equal(hourLabel(0), '12 AM');
});

const dl = (id: string, done: boolean, type = 'Quiz', courseId = 'c') => ({ id, done, type, courseId });
test('hour ties go to the later hour; 2.5 rounds to 3', () => {
  const now = 50 * DAY;
  const o = [8, 8, 20, 20, 14].map((hour, i) => ({ at: now - i * 1000, hour }));
  assert.equal(reminderHour(o, now), 20);
  assert.equal(effortEstimate([s('Q', 'a', 2), s('Q', 'a', 2), s('Q', 'a', 3), s('Q', 'a', 3)], 'Q', 'a'), 3);
});
test('a deleted or edited deadline keeps its sample under the kind/course it had when completed', () => {
  let st = observeDeadlines({}, [dl('x', false, 'Quiz', 'a')], 0);
  st = observeDeadlines(st, [dl('x', false, 'Exam', 'b')], DAY);
  st = observeDeadlines(st, [dl('x', true, 'Exam', 'b')], 4 * DAY);
  st = observeDeadlines(st, [dl('x', true, 'Project', 'z')], 5 * DAY); // edited after completion: frozen
  const samples = samplesFrom(st, []); // deleted from planner
  assert.deepEqual(samples, [{ kind: 'Exam', course: 'b', days: 4 }]);
  assert.deepEqual(samplesFrom(st, [], 'x'), []);
  assert.equal(samplesFrom({ old: { firstSeenAt: 0, completedAt: DAY } }, [dl('old', true, 'Quiz', 'a')])[0].kind, 'Quiz');
});
test('tracker: loads once, debounces writes, writes only on change', async () => {
  let reads = 0; const writes: string[] = []; let fire: (() => void) | null = null;
  const t = createTracker({ read: async () => { reads++; return null; }, write: async r => { writes.push(r); }, setTimer: f => { fire = f; return 1; }, clearTimer: () => {} });
  await t.observe([dl('x', false)], 1); await t.observe([dl('x', false)], 2); await t.observe([dl('y', false)], 3);
  assert.equal(reads, 1); assert.equal(writes.length, 0);
  fire!(); await t.flush();
  assert.equal(writes.length, 1); assert.deepEqual(Object.keys(JSON.parse(writes[0])).sort(), ['x', 'y']);
  await t.observe([dl('x', false)], 4); await t.flush();
  assert.equal(writes.length, 1);
});
test('tracker: a read failure never overwrites; recovers after a good read; corrupt data is empty', async () => {
  let fail = true; const writes: string[] = [];
  const t = createTracker({ read: async () => { if (fail) throw new Error('decrypt'); return JSON.stringify({ keep: { firstSeenAt: 1 } }); }, write: async r => { writes.push(r); }, setTimer: () => 1, clearTimer: () => {} });
  await t.observe([dl('x', false)], 5); await t.flush();
  assert.equal(t.failed(), true); assert.equal(writes.length, 0); assert.equal(t.snapshot(), null);
  fail = false; await t.observe([dl('x', false)], 6); await t.flush();
  assert.deepEqual(Object.keys(JSON.parse(writes[0])).sort(), ['keep', 'x']);
  const c = createTracker({ read: async () => '{bad', write: async () => {}, setTimer: () => 1, clearTimer: () => {} });
  await c.observe([], 0); assert.deepEqual(c.snapshot(), {});
});
