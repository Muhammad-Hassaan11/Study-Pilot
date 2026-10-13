import test from 'node:test';
import assert from 'node:assert/strict';
import { examCountdown, examSchedule } from '../src/features/exams/model.ts';
import { emptyPlanner, type Deadline } from '../src/features/planner/model.ts';
import type { Course } from '../src/features/courses/model.ts';

const now = Date.parse('2026-10-10T12:00:00Z');
const exam = (id: string, overrides: Partial<Deadline> = {}): Deadline => ({
  id, title: id, courseId: '', type: 'Exam', subtype: '', date: '2026-10-10', time: '12:00',
  timezone: 'UTC', fold: '', notes: '', reminders: [], due: now, done: false, revision: 1, reminderRevision: 1, ...overrides,
});
test('exam projection keeps boundaries, undated and completed records separate', () => {
  const data = { ...emptyPlanner('owner'), deadlines: [exam('start'), exam('past', { due: now - 60000 }),
    exam('date', { dueKind: 'date', due: 0 }), exam('undated', { dueKind: 'none', due: 0 }),
    exam('done', { done: true }), exam('task', { type: 'Task' })] };
  const result = examSchedule(data, [], now, 'UTC');
  assert.deepEqual(result.upcoming.map(item => item.id), ['date', 'start']);
  assert.deepEqual(result.past.map(item => item.id), ['past']);
  assert.deepEqual(result.unscheduled.map(item => item.id), ['undated']);
  assert.deepEqual(result.completed.map(item => item.id), ['done']);
  assert.deepEqual(examSchedule(data, [], now + 1, 'UTC').upcoming.map(item => item.id), ['date']);
});
test('archive filtering preserves unassigned exams and uses stable tie ordering', () => {
  const courses: Course[] = [{ id: 'archived', periodId: 'fall', name: 'Physics', code: '', credits: '', color: '', archived: true }];
  const data = { ...emptyPlanner('owner'), deadlines: [exam('z'), exam('a'), exam('hidden', { courseId: 'archived' })] };
  assert.deepEqual(examSchedule(data, courses, now, 'UTC').upcoming.map(item => item.id), ['a', 'z']);
  assert.equal(data.deadlines.length, 3);
});
test('date-only exams and countdown follow calendar dates across timezone and year boundaries', () => {
  const data = { ...emptyPlanner('owner'), deadlines: [exam('date', { date: '2026-10-09', dueKind: 'date', due: 0 })] };
  assert.equal(examSchedule(data, [], Date.parse('2026-10-10T01:00:00Z'), 'America/Los_Angeles').upcoming.length, 1);
  assert.equal(examSchedule(data, [], Date.parse('2026-10-10T01:00:00Z'), 'UTC').past.length, 1);
  assert.equal(examCountdown('2027-01-01', '2026-12-31'), 'Tomorrow');
  assert.equal(examCountdown('2026-10-10', '2026-10-10'), 'Today');
  assert.equal(examCountdown('2028-03-01', '2028-02-28'), 'In 2 days');
});
