import test from 'node:test';
import assert from 'node:assert/strict';
import { nextClass, keepAnEye, laterThisWeek, greeting, dueLabel, effectiveDay } from '../src/features/overview/select.ts';
import type { Deadline, Occurrence } from '../src/features/planner/model.ts';
import type { ClubEvent } from '../src/features/clubs/model.ts';

const Z = 'UTC', at = (s: string) => Date.parse(s + ':00Z');
const now = at('2026-12-09T10:00'); // Wednesday
const occ = (id: string, start: string, end: string, extra: Partial<Occurrence> = {}) => ({ id, seriesId: 's' + id, courseId: 'c', date: start.slice(0, 10), startAt: at(start), endAt: at(end), room: '', cancelled: false, issue: '', conflict: false, ...extra }) as unknown as Occurrence;
const dl = (id: string, due: string, extra: Partial<Deadline> = {}) => ({ id, title: id, courseId: '', type: 'Task', subtype: '', date: due.slice(0, 10), time: due.slice(11), timezone: Z, fold: '', notes: '', reminders: [], due: at(due), done: false, revision: 1, reminderRevision: 1, ...extra }) as Deadline;
const ev = (id: string, s: string, e: string, extra: Partial<ClubEvent> = {}) => ({ id, club: 'k', title: id, startsAt: at(s), endsAt: at(e), timezone: Z, place: '', notes: '', cancelled: false, ...extra }) as ClubEvent;

test('nextClass: later today, running, ended, none', () => {
  const list = [occ('a', '2026-12-09T08:00', '2026-12-09T09:00'), occ('b', '2026-12-09T09:30', '2026-12-09T10:30'), occ('c', '2026-12-09T13:00', '2026-12-09T14:00')];
  const run = nextClass(list, now, Z)!;
  assert.equal(run.occurrence.id, 'b'); assert.equal(run.running, true); assert.equal(run.minutesUntil, 0); assert.equal(run.label, 'NEXT CLASS');
  const later = nextClass(list, at('2026-12-09T10:45'), Z)!;
  assert.equal(later.occurrence.id, 'c'); assert.equal(later.running, false); assert.equal(later.minutesUntil, 135);
  assert.equal(nextClass([], now, Z), null);
  assert.equal(nextClass(list.slice(0, 1), now, Z), null);
  assert.equal(nextClass([occ('x', '2026-12-09T11:00', '2026-12-09T12:00', { cancelled: true })], now, Z), null);
});
test('nextClass: first class of the next class day gets TOMORROW or a weekday label', () => {
  const evening = at('2026-12-09T18:00');
  assert.equal(nextClass([occ('a', '2026-12-09T08:00', '2026-12-09T09:00'), occ('t2', '2026-12-10T11:00', '2026-12-10T12:00'), occ('t1', '2026-12-10T09:00', '2026-12-10T10:00')], evening, Z)!.occurrence.id, 't1');
  assert.equal(nextClass([occ('t', '2026-12-10T09:00', '2026-12-10T10:00')], evening, Z)!.label, 'TOMORROW');
  assert.equal(nextClass([occ('f', '2026-12-11T09:00', '2026-12-11T10:00')], evening, Z)!.label, 'FRIDAY');
});
test('keepAnEye picks the next exam, tonight deadline and club event, and excludes the rest', () => {
  const exams = [dl('far', '2026-12-20T09:00', { type: 'Exam' }), dl('soon', '2026-12-12T09:00', { type: 'Exam' }), dl('gone', '2026-12-09T09:00', { type: 'Exam' }), dl('dn', '2026-12-10T09:00', { type: 'Exam', done: true })];
  const deadlines = [dl('late', '2026-12-09T22:00'), dl('early', '2026-12-09T15:00'), dl('past', '2026-12-09T08:00'), dl('tmr', '2026-12-10T09:00'), dl('x', '2026-12-09T12:00', { done: true }), dl('ex', '2026-12-09T11:00', { type: 'Exam' })];
  const clubEvents = [ev('later', '2026-12-09T19:00', '2026-12-09T20:00'), ev('soon', '2026-12-09T16:00', '2026-12-09T17:00'), ev('over', '2026-12-09T08:00', '2026-12-09T09:00'), ev('cx', '2026-12-09T12:00', '2026-12-09T13:00', { cancelled: true }), ev('tmr', '2026-12-10T12:00', '2026-12-10T13:00')];
  const r = keepAnEye({ deadlines, exams, clubEvents, now, zone: Z });
  assert.equal(r.exam!.deadline.id, 'soon'); assert.equal(r.exam!.daysLeft, 3); assert.equal(r.exam!.filled, 4); assert.equal(r.exam!.bars, 7);
  assert.equal(r.dueTonight!.id, 'ex'); assert.equal(r.club!.id, 'soon');
  assert.deepEqual(keepAnEye({ deadlines: [], exams: [], clubEvents: [], now, zone: Z }), {});
  assert.equal(keepAnEye({ deadlines: [], exams: [dl('e', '2026-12-09T15:00', { type: 'Exam' })], clubEvents: [], now, zone: Z }).exam!.filled, 7);
  assert.equal(keepAnEye({ deadlines: [], exams: [dl('e', '2026-12-30T15:00', { type: 'Exam' })], clubEvents: [], now, zone: Z }).exam!.filled, 0);
});
test('laterThisWeek: window, limit 3, sort, exclusion and tone boundaries', () => {
  const day = (n: number, id = 'd' + n) => dl(id, `2026-12-${String(9 + n).padStart(2, "0")}T09:00`);
  const items = [day(8), day(7), day(6), day(5), day(4), day(3), day(2), day(1), day(0), dl('none', '2026-12-12T09:00', { dueKind: 'none' }), dl('done', '2026-12-11T09:00', { done: true })];
  assert.deepEqual(laterThisWeek(items, now, Z, new Set()).map(x => x.deadline.id), ['d1', 'd2', 'd3']);
  assert.deepEqual(laterThisWeek(items, now, Z, new Set(['d1', 'd2'])).map(x => x.deadline.id), ['d3', 'd4', 'd5']);
  const toneOf = Object.fromEntries(laterThisWeek(items, now, Z, new Set()).map(x => [x.daysLeft, x.tone]));
  assert.deepEqual(toneOf, { 1: 'danger', 2: 'danger', 3: 'danger' });
  for (const [n, tone] of [[3, 'danger'], [4, 'amber'], [5, 'amber'], [6, 'focus'], [7, 'focus']] as const)
    assert.equal(laterThisWeek([day(n)], now, Z, new Set())[0].tone, tone);
  assert.deepEqual(laterThisWeek([day(0), day(8)], now, Z, new Set()), []);
});
test('greeting boundaries', () => {
  assert.equal(greeting(at('2026-12-09T11:59'), Z), 'Good morning');
  assert.equal(greeting(at('2026-12-09T12:00'), Z), 'Good afternoon');
  assert.equal(greeting(at('2026-12-09T16:59'), Z), 'Good afternoon');
  assert.equal(greeting(at('2026-12-09T17:00'), Z), 'Good evening');
  assert.equal(greeting(at('2026-12-09T13:00'), 'Asia/Karachi'), 'Good evening');
});
test('dueLabel: midnight reads as the previous night at 11:59 PM', () => {
  const l = (due: string, zone = Z) => dueLabel(dl('x', due), zone);
  assert.equal(l('2026-12-14T00:00'), 'Sun night · 11:59 PM');
  assert.equal(l('2026-12-14T00:01'), 'Mon · 12:01 AM');
  assert.equal(l('2026-12-14T15:30'), 'Mon · 3:30 PM');
  assert.equal(l('2026-12-13T19:00', 'Asia/Karachi'), 'Sun night · 11:59 PM');
  assert.equal(dueLabel(dl('x', '2026-12-30T10:00'), Z, now), 'Wed 30 Dec · 10:00 AM');
});
test('dueLabel: date-only has no time and no 1970', () => {
  const d = dl('d', '2026-12-14T00:00', { dueKind: 'date', due: 0 });
  assert.equal(dueLabel(d, Z), 'Mon · Date only');
  assert.equal(dueLabel(dl('n', '2026-12-14T00:00', { dueKind: 'none', due: 0 }), Z), 'No due date');
});
test('effectiveDay: 00:00 local belongs to the previous day; midnight-due buckets as Sunday', () => {
  const mid = dl('mid', '2026-12-14T00:00'), sunNow = at('2026-12-13T10:00');
  assert.equal(effectiveDay(mid, Z), '2026-12-13');
  assert.equal(effectiveDay(dl('d', '2026-12-14T00:00', { dueKind: 'date', due: 0 }), Z), '2026-12-14');
  assert.equal(keepAnEye({ deadlines: [mid], exams: [], clubEvents: [], now: sunNow, zone: Z }).dueTonight!.id, 'mid');
  assert.deepEqual(laterThisWeek([mid], sunNow, Z, new Set()), []);
  const wed = laterThisWeek([mid], now, Z, new Set())[0]; // Wed Dec 9 -> due Sunday night = 4 days
  assert.equal(wed.daysLeft, 4); assert.equal(wed.tone, 'amber');
});
test('non-UTC zones: today boundary follows the study zone', () => {
  const khi = 'Asia/Karachi', late = at('2026-12-09T18:30'); // 23:30 Wed in Karachi, 18:30 UTC
  const ny = 'America/New_York', nyNow = at('2026-12-10T03:00'); // 22:00 Wed in New York
  const d = dl('k', '2026-12-09T18:45'); // 23:45 Karachi
  assert.equal(keepAnEye({ deadlines: [d], exams: [], clubEvents: [], now: late, zone: khi }).dueTonight!.id, 'k');
  assert.equal(keepAnEye({ deadlines: [dl('n', '2026-12-10T04:00')], exams: [], clubEvents: [], now: nyNow, zone: ny }).dueTonight!.id, 'n');
  assert.deepEqual(laterThisWeek([dl('n', '2026-12-10T04:00')], nyNow, ny, new Set()), []);
  assert.equal(laterThisWeek([dl('f', '2026-12-10T04:00')], late, khi, new Set())[0].daysLeft, 1);
  const c = nextClass([occ('a', '2026-12-09T18:45', '2026-12-09T19:45')], late, khi)!;
  assert.equal(c.label, 'NEXT CLASS'); assert.equal(c.minutesUntil, 15);
  assert.equal(nextClass([occ('a', '2026-12-09T19:30', '2026-12-09T20:30')], late, khi)!.label, 'TOMORROW'); // 00:30 Karachi
});
test('DST transition day (New York, 2026-03-08): daysLeft counts calendar days', () => {
  const ny = 'America/New_York', n = Date.parse('2026-03-07T20:00:00Z'); // Sat 15:00 EST
  const r = laterThisWeek([dl('x', '2026-03-09T14:00', { timezone: ny })], n, ny, new Set());
  assert.equal(r[0].daysLeft, 2);
  assert.equal(keepAnEye({ deadlines: [], exams: [dl('e', '2026-03-15T14:00', { type: 'Exam' })], clubEvents: [], now: n, zone: ny }).exam!.daysLeft, 8);
});
test('nextClass: running across midnight, weekend gap, issue-flagged, rounding', () => {
  const night = at('2026-12-09T23:30');
  const r = nextClass([occ('n', '2026-12-09T23:00', '2026-12-10T01:00')], night, Z)!;
  assert.equal(r.running, true); assert.equal(r.label, 'NEXT CLASS');
  const fri = at('2026-12-11T18:00');
  assert.equal(nextClass([occ('m', '2026-12-14T09:00', '2026-12-14T10:00')], fri, Z)!.label, 'MONDAY');
  assert.equal(nextClass([occ('far', '2026-12-21T09:00', '2026-12-21T10:00')], fri, Z)!.label, 'MON 21 DEC');
  assert.equal(nextClass([occ('bad', '2026-12-09T11:00', '2026-12-09T12:00', { issue: 'x' }), occ('ok', '2026-12-09T12:00', '2026-12-09T13:00')], now, Z)!.occurrence.id, 'ok');
  assert.equal(nextClass([occ('r', '2026-12-09T10:00:01'.slice(0, 16), '2026-12-09T11:00')], at('2026-12-09T09:59') + 1000, Z)!.minutesUntil, 1);
});
test('date-only deadlines and ties', () => {
  const dOnly = (id: string, date: string) => dl(id, date + 'T00:00', { dueKind: 'date', due: 0 });
  assert.equal(keepAnEye({ deadlines: [dOnly('today', '2026-12-09')], exams: [], clubEvents: [], now, zone: Z }).dueTonight!.id, 'today');
  assert.deepEqual(keepAnEye({ deadlines: [dOnly('yday', '2026-12-08')], exams: [], clubEvents: [], now, zone: Z }), {});
  assert.deepEqual(laterThisWeek([dOnly('b', '2026-12-12'), dOnly('a', '2026-12-12'), dOnly('c', '2026-12-11')], now, Z, new Set()).map(x => x.deadline.id), ['c', 'a', 'b']);
  assert.equal(keepAnEye({ deadlines: [], exams: [dOnly('e', '2026-12-16')], clubEvents: [], now, zone: Z }).exam!.filled, 0);
});
test('a second exam due today shows as dueTonight; running club event counts', () => {
  const exams = [dl('e1', '2026-12-09T14:00', { type: 'Exam' }), dl('e2', '2026-12-09T16:00', { type: 'Exam' })];
  const r = keepAnEye({ deadlines: exams, exams, clubEvents: [ev('run', '2026-12-08T23:00', '2026-12-09T11:00')], now, zone: Z });
  assert.equal(r.exam!.deadline.id, 'e1'); assert.equal(r.dueTonight!.id, 'e2'); assert.equal(r.club!.id, 'run');
});
