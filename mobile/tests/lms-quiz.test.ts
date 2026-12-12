import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  answeredText, clockText, createSaver, finishWords, isAnswered, nextTick, optionsOf, resumeAt, saveDelay, timeLabel, timeWarning,
} from '../src/features/lms/quiz.ts';
import type { AttemptQuestion } from '../src/features/lms/types.ts';

const MIN = 60_000;
const q = (id: string, kind: AttemptQuestion['kind'] = 'short'): AttemptQuestion => ({ id, kind, text: id, options: kind === 'choice' ? ['a', 'b'] : [], marks: 1 });

test('the time left as a clock, and as a label that changes once a minute', () => {
  assert.deepEqual([582_000, 581_001, 60_000, 1, 0, -5, 65 * MIN].map(clockText), ['09:42', '09:42', '01:00', '00:01', '00:00', '00:00', '1:05:00']);
  assert.deepEqual([582_000, 541_000, 60_000, 59_999].map(timeLabel), ['9 minutes left', '9 minutes left', '1 minute left', 'Less than 1 minute left']);
});

test('the next tick is just after the shown time changes, and just after the end', () => {
  for (const left of [10_000, 9_999, 9_001, 1, 0]) {
    const after = left - nextTick(left);
    assert.ok(nextTick(left) >= 1 && nextTick(left) <= 1000);
    assert.equal(clockText(after), clockText(Math.floor(left / 1000) * 1000), String(left));
  }
  assert.equal(0 - nextTick(0), -1); // an attempt has ended only after endsAt
});

test('5 minutes and 1 minute are announced once, with the real time after the phone slept', () => {
  assert.equal(timeWarning(5 * MIN + 1, 5 * MIN), '5 minutes left');
  assert.equal(timeWarning(5 * MIN, 5 * MIN - 1000), null);
  assert.equal(timeWarning(MIN + 1, MIN - 5), '1 minute left');
  assert.equal(timeWarning(8 * MIN, 190_000), '4 minutes left');
  assert.equal(timeWarning(8 * MIN, 20_000), '1 minute left');
  assert.equal(timeWarning(8 * MIN, -1), null);
  assert.equal(timeWarning(3 * MIN, 3 * MIN), null); // a short quiz
});

test('answers: options, counting, where to resume and the last question', () => {
  assert.deepEqual(optionsOf(q('x', 'truefalse')), ['True', 'False']);
  assert.deepEqual(optionsOf(q('x', 'choice')), ['a', 'b']);
  const questions = [q('1'), q('2'), q('3')];
  assert.equal(isAnswered({ 1: '  ' }, '1'), false);
  assert.equal(answeredText({ questions, answers: { 1: 'a', 2: ' ', ghost: 'x' } }), '1 of 3 answered');
  assert.equal(resumeAt(questions, { 1: 'a' }), 1);
  assert.equal(resumeAt(questions, { 1: 'a', 2: 'b', 3: 'c' }), 2);
  assert.match(finishWords(0), /^You cannot/);
  assert.match(finishWords(1), /^1 question is not answered\./);
  assert.match(finishWords(2), /^2 questions are not answered\./);
});

/** A clock with timers, and a source whose saves can fail or wait. */
function bench(endsAt = 100_000) {
  const b = { now: 0, stored: {} as Record<string, string>, calls: 0, fail: false, hold: null as Promise<void> | null, states: [] as string[] };
  let timers: { at: number; run: () => void }[] = [];
  const saver = createSaver({
    endsAt, now: () => b.now, onState: (s) => b.states.push(s),
    async save(answers) {
      b.calls++;
      const at = b.now; // like the source, which takes the time of the call
      await b.hold;
      if (b.fail || at > endsAt) throw new Error('no');
      Object.assign(b.stored, answers);
    },
    after(ms, run) { const t = { at: b.now + ms, run }; timers.push(t); return () => { timers = timers.filter((x) => x !== t); }; },
  });
  const settle = () => new Promise<void>((done) => setImmediate(done));
  async function pass(ms: number) {
    const end = b.now + ms;
    await settle();
    for (;;) {
      const next = timers.filter((t) => t.at <= end).sort((x, y) => x.at - y.at)[0];
      if (!next) break;
      b.now = next.at; timers = timers.filter((t) => t !== next); next.run(); await settle();
    }
    b.now = end; await settle();
  }
  return Object.assign(b, { saver, pass, settle, timers: () => timers.length });
}

test('a choice is saved at once; typing after 800 ms of rest; "saved" comes only after the save', async () => {
  const b = bench();
  b.saver.set('1', 'a', false);
  assert.deepEqual([b.calls, b.states], [1, ['waiting']]);
  await b.settle();
  assert.deepEqual([b.stored, b.states], [{ 1: 'a' }, ['waiting', 'saved']]);
  b.saver.set('2', 'lo', true); await b.pass(700);
  b.saver.set('2', 'loop', true); await b.pass(799);
  assert.equal(b.calls, 1);
  await b.pass(1);
  assert.deepEqual([b.calls, b.stored['2']], [2, 'loop']);
});

test('an answer given during a save is saved next, and never reported early', async () => {
  const b = bench();
  let open = () => {};
  b.hold = new Promise((done) => { open = done; });
  b.saver.set('1', 'a', false);
  b.saver.set('1', 'b', false);
  open(); b.hold = null;
  assert.equal(await b.saver.flush(), true);
  assert.deepEqual([b.stored, b.states], [{ 1: 'b' }, ['waiting', 'waiting', 'saved']]);
});

test('a failed save is kept and tried again, slower each time, until it works', async () => {
  const b = bench();
  b.fail = true;
  b.saver.set('1', 'a', false);
  await b.pass(6000);
  assert.equal(b.calls, 3); // at 0, 2 and 6 seconds
  assert.equal(b.states.at(-1), 'failed');
  assert.equal(await b.saver.flush(), false);
  b.fail = false;
  await b.pass(10_000);
  assert.deepEqual([b.stored, b.states.at(-1), b.timers()], [{ 1: 'a' }, 'saved', 0]);
});

test('words typed in the last second still arrive; after the end nothing is tried again', async () => {
  assert.deepEqual([10_000, 1000, 400].map(saveDelay), [800, 500, 0]);
  const b = bench(1000);
  b.now = 100;
  b.saver.set('1', 'last', true);
  await b.pass(900);
  assert.deepEqual(b.stored, { 1: 'last' });
  b.now = 1001;
  b.saver.set('1', 'too late', true);
  await b.settle();
  assert.deepEqual([b.stored, b.timers(), await b.saver.flush()], [{ 1: 'last' }, 0, false]);
});

test('closing saves what is waiting once and never tries again', async () => {
  const b = bench();
  b.saver.set('1', 'a', true);
  b.saver.close();
  await b.settle();
  assert.deepEqual([b.stored, b.timers()], [{ 1: 'a' }, 0]);
  const c = bench();
  c.fail = true;
  c.saver.set('1', 'a', true);
  c.saver.close();
  await c.pass(60_000);
  assert.deepEqual([c.calls, c.timers()], [1, 0]);
});

test('with nothing to save, nothing is written or said', async () => {
  const b = bench();
  assert.equal(await b.saver.flush(), true);
  assert.deepEqual([b.calls, b.states], [0, []]);
});

test('storage that works again shortly before the end still gets the answer', async () => {
  const b = bench(20_000);
  b.fail = true;
  b.saver.set('1', 'a', false);
  await b.pass(15_000);
  b.fail = false;
  await b.pass(5_000);
  assert.deepEqual(b.stored, { 1: 'a' });
});
