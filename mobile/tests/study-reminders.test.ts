import test from 'node:test';
import assert from 'node:assert/strict';
import { createReminderQueue } from '../src/features/study/reminder-queue.ts';

test('pause and sign-out cancel an in-flight schedule before the next account schedules', async () => {
  const calls: string[] = [];
  let release!: () => void;
  let started!: () => void;
  const scheduled = new Promise<void>(resolve => { started = resolve; });
  const pending = new Promise<void>(resolve => { release = resolve; });
  const queue = createReminderQueue(async owner => { calls.push(`cancel:${owner}`); }, async (owner, expiry) => {
    calls.push(`schedule:${owner}:${expiry}`);
    if (owner === 'a') { started(); await pending; }
  });
  const first = queue('a', 1500000);
  await scheduled;
  const pause = queue('a', null);
  const signOut = queue('a', null);
  const nextAccount = queue('b', 2000000);
  release();
  await Promise.all([first, pause, signOut, nextAccount]);
  assert.deepEqual(calls, ['cancel:a', 'schedule:a:1500000', 'cancel:a', 'cancel:a', 'cancel:b', 'schedule:b:2000000']);
});

test('superseded effects skip scheduling and a failed native call does not block later cleanup', async () => {
  const calls: string[] = [];
  let fail = true;
  const queue = createReminderQueue(async owner => {
    calls.push(`cancel:${owner}`);
    if (fail) { fail = false; throw new Error('Native failure'); }
  }, async () => { calls.push('schedule'); });
  await assert.rejects(queue('a', 1), /Native failure/);
  await queue('a', 2, () => false);
  await queue('a', null);
  assert.deepEqual(calls, ['cancel:a', 'cancel:a', 'cancel:a']);
});
