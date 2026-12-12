import assert from 'node:assert/strict';
import test from 'node:test';
import { deadlineGroups, dueWhen, timeUsed } from '../src/features/planner/deadline-groups.ts';
import type { Deadline } from '../src/features/planner/model.ts';

const now = Date.parse('2026-12-12T15:00:00Z');
const item = (id: string, date: string, time = '23:59', kind: 'datetime' | 'date' | 'none' = 'datetime') => ({ id, title: id, date, time, timezone: 'UTC', dueKind: kind, due: kind === 'datetime' ? Date.parse(`${date}T${time}:00Z`) : 0, done: false }) as Deadline;

test('late, today, the next six days, later and no date, each sorted and empty groups left out', () => {
  const list = [item('later', '2026-12-28'), item('sun', '2026-12-13'), item('tonight', '2026-12-12'), item('morning', '2026-12-12', '09:00'), item('old', '2026-12-01'), item('fri', '2026-12-18'), item('sat', '2026-12-19'), item('none', '', '', 'none'), item('day', '2026-12-12', '', 'date')];
  assert.deepEqual(deadlineGroups(list, now, 'UTC').map(g => [g.title, g.late, g.items.map(d => d.id)]), [
    ['Late', true, ['old', 'morning']], ['Today', false, ['tonight', 'day']], ['This week', false, ['sun', 'fri']], ['Later', false, ['sat', 'later']], ['No date', false, ['none']],
  ]);
  assert.deepEqual(deadlineGroups([], now, 'UTC'), []);
});
test('the day follows the study timezone', () => {
  assert.equal(deadlineGroups([item('x', '2026-12-12', '20:00')], now, 'Asia/Karachi')[0].title, 'This week');
});
test('short due words', () => {
  const words = (date: string, time?: string, kind?: 'date' | 'none') => dueWhen(item('x', date, time, kind), now, 'UTC').replace(/ /g, ' ');
  assert.deepEqual([words('2026-12-12'), words('2026-12-12', '', 'date'), words('2026-12-13'), words('2026-12-16'), words('2026-12-28'), words('2027-01-03'), words('2026-12-11'), words('2026-12-01'), words('', '', 'none')],
    ['11:59 PM', 'Today', 'Tomorrow', 'Wednesday', '28 Dec', '3 Jan 2027', 'Yesterday', '1 Dec', '']);
});
test('the line fills during the last two weeks', () => {
  const used = (date: string, time?: string, kind?: 'date' | 'none') => { const u = timeUsed(item('x', date, time, kind), now, 'UTC'); return u && [Number(u.share.toFixed(2)), u.tone]; };
  assert.deepEqual([used('2026-12-30'), used('2026-12-19', '15:00'), used('2026-12-15', '15:00'), used('2026-12-13', '15:00'), used('2026-12-11'), used('', '', 'none')], [[0, 'calm'], [0.5, 'calm'], [0.79, 'soon'], [0.93, 'now'], [1, 'now'], null]);
  assert.deepEqual(used('2026-12-12', '', 'date'), [0.97, 'now']);
});
