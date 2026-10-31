import test from 'node:test';
import assert from 'node:assert/strict';
import { alertForScheduled, roomAlertId, roomReminderSchedule, ROOM_ALERT_LIMIT } from '../src/features/rooms/reminder-alerts.ts';
import { createReminderReconciler } from '../src/features/planner/reminder-reconciler.ts';
import type { Reminder } from '../src/features/rooms/collaboration.ts';
import type { RoomTask } from '../src/features/rooms/model.ts';

const now = Date.parse('2026-11-01T10:00:00Z');
const task = (id: string, patch: Partial<RoomTask> = {}): RoomTask => ({ id, title: 'T', due: now, timezone: 'UTC', owner: null, status: 'To do', revision: 1, completedAt: null, completedBy: null, creditedOwner: null, deletedAt: null, ...patch });
const reminder = (id: string, patch: Partial<Reminder> = {}): Reminder => ({ id, room_id: 'room-a', kind: 'Meeting', title: 'Private title', due: '2026-11-01T12:00:00Z', timezone: 'UTC', task_id: null, notes: '', location: '', url: '', revision: 1, cancelled: false, author: 'x', editor: 'x', at: '', edited_at: '', assignees: [], completed_at: null, ...patch });
const rooms = [{ id: 'room-a', tasks: [task('open'), task('done', { status: 'Done' }), task('gone', { deletedAt: now })] }];

test('room reminders follow the server alert rules and carry no room content', () => {
  const list = roomReminderSchedule('me', rooms, [
    reminder('ok'), reminder('past', { due: '2026-11-01T09:00:00Z' }), reminder('cancelled', { cancelled: true }),
    reminder('completed', { completed_at: '2026-11-01T09:30:00Z' }), reminder('mine', { assignees: ['me'] }), reminder('theirs', { assignees: ['other'] }),
    reminder('open-task', { task_id: 'open' }), reminder('done-task', { task_id: 'done' }), reminder('deleted-task', { task_id: 'gone' }),
    reminder('missing-task', { task_id: 'unknown' }), reminder('left-room', { room_id: 'room-b' }),
  ], now);
  assert.deepEqual(list.map(r => r.target).sort(), ['mine', 'ok', 'open-task']);
  for (const r of list) { assert.ok(r.id.startsWith('room:me:')); assert.ok(!JSON.stringify(r).includes('Private title')); }
});

test('an edit gets a new identity and the nearest reminders win the capped slots', () => {
  const edited = roomReminderSchedule('me', rooms, [reminder('ok', { revision: 2 })], now)[0];
  assert.equal(edited.id, 'room:me:ok:2');assert.equal(roomAlertId({ id: 'ok', revision: 2 }), 'room:ok:2');
  assert.equal(alertForScheduled(edited.id), roomAlertId({ id: 'ok', revision: 2 }));
  const many = Array.from({ length: 15 }, (_, i) => reminder(`r${i}`, { due: new Date(now + (15 - i) * 60000).toISOString() }));
  const list = roomReminderSchedule('me', rooms, many, now);
  assert.equal(list.length, ROOM_ALERT_LIMIT);assert.equal(list[0].target, 'r14');
});

test('room and planner schedules keep to their own identifier family', async () => {
  const scheduled = new Map<string, number>([['planning:me:p1', 1], ['room:old:x:1', 1]]);
  const rooms = createReminderReconciler({ family: 'room', limit: ROOM_ALERT_LIMIT, now: () => now,
    list: async () => [...scheduled.keys()].map(identifier => ({ identifier })), cancel: async id => { scheduled.delete(id); },
    schedule: async (_owner, r) => { scheduled.set(r.id, r.at); } });
  const result = await rooms.reconcile('me', [{ id: 'room:me:a:1', target: 'a', at: now + 60000, title: '', timezone: 'UTC' }], () => true);
  assert.deepEqual([...scheduled.keys()].sort(), ['planning:me:p1', 'room:me:a:1']);
  assert.deepEqual(result.scheduled, ['room:me:a:1']);
  await rooms.reconcile('me', [], () => true);
  assert.deepEqual([...scheduled.keys()], ['planning:me:p1']);
});

test('a due reminder keeps its pending alarm until Android delivers it', async () => {
  const scheduled = new Set(['room:me:due:1', 'room:me:gone:1']);
  const worker = createReminderReconciler({ family: 'room', limit: ROOM_ALERT_LIMIT, now: () => now,
    list: async () => [...scheduled].map(identifier => ({ identifier })), cancel: async id => { scheduled.delete(id); }, schedule: async (_o, r) => { scheduled.add(r.id); } });
  const listed = roomReminderSchedule('me', rooms, [reminder('due', { due: new Date(now - 60000).toISOString() }), reminder('stale', { due: new Date(now - 3600000).toISOString() })], now);
  assert.deepEqual(listed.map(r => r.target), ['due']);
  await worker.reconcile('me', listed, () => true);
  assert.deepEqual([...scheduled], ['room:me:due:1']);
});
