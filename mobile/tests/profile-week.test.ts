import test from 'node:test';
import assert from 'node:assert/strict';
import { activeApplications, activeDays, countClasses, focusMinutes, formatFocus, profileLine, weekRange } from '../src/features/profile/week-stats.ts';

test('weekRange runs Monday to Sunday', () => {
  assert.deepEqual(weekRange('2026-12-11'), { from: '2026-12-07', to: '2026-12-13' });
  assert.deepEqual(weekRange('2026-12-07'), { from: '2026-12-07', to: '2026-12-13' });
  assert.deepEqual(weekRange('2026-12-13'), { from: '2026-12-07', to: '2026-12-13' });
});

test('countClasses skips cancelled, issues and other weeks', () => {
  const list = [
    { date: '2026-12-07' }, { date: '2026-12-08', cancelled: true }, { date: '2026-12-09', issue: 'gap' },
    { date: '2026-12-06' }, { date: '2026-12-13' },
  ];
  assert.equal(countClasses(list, '2026-12-07', '2026-12-13'), 2);
  assert.equal(countClasses([], '2026-12-07', '2026-12-13'), 0);
});

test('focusMinutes sums credits inside the week', () => {
  const credits = [{ date: '2026-12-07', seconds: 1500 }, { date: '2026-12-10', seconds: 1500 }, { date: '2026-12-06', seconds: 1500 }];
  assert.equal(focusMinutes(credits, '2026-12-07', '2026-12-13'), 50);
  assert.equal(focusMinutes([], '2026-12-07', '2026-12-13'), 0);
});

test('activeDays counts distinct days', () => {
  assert.equal(activeDays(['2026-12-07', '2026-12-07', '2026-12-09', '2026-12-01'], '2026-12-07', '2026-12-13'), 2);
});

test('activeApplications excludes archived, deleted, rejected and withdrawn', () => {
  const apps = [
    { status: 'Applied', archived: false }, { status: 'Interview', archived: false }, { status: 'Saved', archived: true },
    { status: 'Rejected', archived: false }, { status: 'Withdrawn', archived: false }, { status: 'Offer', archived: false, deleted: true }, { status: 'Applied', archived: false, draft: true },
  ];
  assert.equal(activeApplications(apps), 2);
});

test('formatFocus and profileLine', () => {
  assert.equal(formatFocus(0), '0m');
  assert.equal(formatFocus(45), '45m');
  assert.equal(formatFocus(120), '2h');
  assert.equal(formatFocus(200), '3h 20m');
  assert.equal(profileLine('BS Computer Science', 5), 'BS Computer Science · Semester 5');
  assert.equal(profileLine(null, 5), 'Semester 5');
  assert.equal(profileLine('  BS  ', null), 'BS');
  assert.equal(profileLine(null, null), '');
});
