import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSnapshot, clampPage, nextPage, parseSnapshot, widgetCards, widgetState, widgetWhen, type WidgetItem } from '../src/features/widget/model.ts';
import type { Deadline } from '../src/features/planner/model.ts';

const now = Date.parse('2026-12-20T09:00:00Z');
const item = (id: string, date: string, time = '23:59', kind: 'datetime' | 'date' | 'none' = 'datetime', done = false) => ({ id, title: 'Task ' + id, courseId: 'c1', date, time, timezone: 'UTC', dueKind: kind, due: kind === 'datetime' ? Date.parse(`${date}T${time}:00Z`) : 0, done }) as Deadline;
const courses = [{ id: 'c1', name: 'Course A' }];
const w = (date: string, time = '23:59', kind: 'date' | 'datetime' = 'datetime'): WidgetItem => ({ id: 'x', title: 'x', course: '', kind, date: kind === 'date' ? date : '', due: kind === 'datetime' ? Date.parse(`${date}T${time}:00Z`) : 0 });

test('pending dated deadlines only, late first then soonest, at most five', () => {
  const list = [item('later', '2026-12-30'), item('done', '2026-12-19', '10:00', 'datetime', true), item('none', '', '', 'none'), item('late', '2026-12-19'), item('day', '2026-12-20', '', 'date'), item('tonight', '2026-12-20', '22:00'), item('a', '2026-12-24'), item('b', '2026-12-25')];
  const s = buildSnapshot('u1', list, courses, 'UTC');
  assert.deepEqual(s.items.map(i => i.id), ['late', 'tonight', 'day', 'a', 'b']);
  assert.equal(s.items[0].course, 'Course A');
  assert.deepEqual(Object.keys(s.items[0]).sort(), ['course', 'date', 'due', 'id', 'kind', 'title']);
});
test('states follow the day count', () => {
  assert.deepEqual([w('2026-12-19'), w('2026-12-20', '08:00'), w('2026-12-20'), w('2026-12-21'), w('2026-12-22'), w('2026-12-24'), w('2026-12-25'), w('2027-01-10')].map(i => widgetState(i, now, 'UTC')),
    ['late', 'late', 'soon', 'soon', 'amber', 'amber', 'green', 'green']);
});
test('a date-only deadline is due when its day ends; midnight belongs to the day before', () => {
  assert.equal(widgetState(w('2026-12-20', '', 'date'), now, 'UTC'), 'soon');
  assert.equal(widgetState(w('2026-12-19', '', 'date'), now, 'UTC'), 'late');
  assert.equal(widgetState(w('2026-12-25', '00:00'), now, 'UTC'), 'amber');
});
test('the study time zone decides the day', () => {
  // 19:30 UTC on the 20th is 00:30 on the 21st in Karachi: tomorrow there, tonight in UTC.
  const i = w('2026-12-20', '19:30');
  assert.equal(widgetWhen(i, now, 'Asia/Karachi').replace(/\u202f/g, ' '), 'Tomorrow 12:30 AM');
  assert.equal(widgetWhen(i, now, 'UTC').replace(/\u202f/g, ' '), 'Tonight 7:30 PM');
});
test('colours move on as time passes, without the app', () => {
  const i = w('2026-12-25', '12:00');
  assert.equal(widgetState(i, now, 'UTC'), 'green');
  assert.equal(widgetState(i, Date.parse('2026-12-22T09:00:00Z'), 'UTC'), 'amber');
  assert.equal(widgetState(i, Date.parse('2026-12-24T09:00:00Z'), 'UTC'), 'soon');
  assert.equal(widgetState(i, Date.parse('2026-12-25T12:01:00Z'), 'UTC'), 'late');
});
test('words', () => {
  assert.deepEqual([w('2026-12-19'), w('2026-12-17'), w('2026-12-20', '08:00'), w('2026-12-20', '', 'date'), w('2026-12-21'), w('2026-12-23'), w('2026-12-26'), w('2027-01-03')].map(i => widgetWhen(i, now, 'UTC').replace(/\u202f/g, ' ')),
    ['1 day late', '3 days late', 'Late', 'Today', 'Tomorrow 11:59 PM', 'In 3 days', 'Saturday, in 6 days', '3 Jan 2027']);
});
test('cards link to the deadline editor', () => {
  const cards = widgetCards(buildSnapshot('u1', [item('a b', '2026-12-22')], courses, 'UTC'), now);
  assert.equal(cards[0].uri, 'studypilot://deadline-editor?id=a%20b');
  assert.equal(cards[0].sub, 'Course A · In 2 days');
});
test('broken or signed-out snapshots read as signed out', () => {
  for (const raw of [null, '', '{', '{"v":1,"owner":null,"items":[]}', '{"v":2,"owner":"u","items":[]}']) assert.equal(parseSnapshot(raw).owner, null);
  const ok = parseSnapshot(JSON.stringify({ v: 1, owner: 'u', zone: 'UTC', items: [{ id: '1', title: 't', course: 'c', due: 5, date: '', kind: 'datetime', extra: 'secret' }, { id: 2 }] }));
  assert.deepEqual(ok.items, [{ id: '1', title: 't', course: 'c', due: 5, date: '', kind: 'datetime' }]);
});
test('the next card wraps after five', () => {
  assert.deepEqual([nextPage(0, 3), nextPage(2, 3), nextPage(4, 9), nextPage(0, 0), clampPage(7, 3), clampPage(-1, 3)], [1, 0, 0, 0, 1, 0]);
});
