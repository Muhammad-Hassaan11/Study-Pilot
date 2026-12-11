import test from 'node:test';
import assert from 'node:assert/strict';
import { fullDate, matchCourse } from '../src/features/exams/import-model.ts';
import { parseExams } from '../src/features/timetable-import/schema.ts';

const course = (id: string, name: string, code = '', archived = false) => ({ id, periodId: 'p', name, code, credits: '3', color: '#000', archived });

test('a date without a year becomes the next matching date', () => {
  assert.equal(fullDate('12-10', '2026-12-01'), '2026-12-10');
  assert.equal(fullDate('01-15', '2026-12-01'), '2027-01-15');
  assert.equal(fullDate('2026-12-20', '2026-12-01'), '2026-12-20');
  assert.equal(fullDate(null, '2026-12-01'), '');
});

test('scanned course names match by code first, then by name; archived courses are skipped', () => {
  const list = [course('a', 'Calculus I', 'MATH-101'), course('b', 'Data Structures', 'CS-201'), course('c', 'Old Course', 'OLD-1', true)];
  assert.equal(matchCourse('MATH-101 Final', list)?.id, 'a');
  assert.equal(matchCourse('data structures', list)?.id, 'b');
  assert.equal(matchCourse('Old Course', list), null);
  assert.equal(matchCourse(null, list), null);
});

test('exam rows missing course or date are flagged for review; bad dates are rejected', () => {
  const ok = parseExams({ datesheet_found: true, exams: [{ course: null, date: '12-10', start: '09:00', end: '12:00', room: null, needs_review: false, review_reason: null }] });
  assert.equal(ok.exams[0].needs_review, true);
  assert.throws(() => parseExams({ datesheet_found: true, exams: [{ course: 'X', date: '2026-13-40', start: null, end: null, room: null, needs_review: false, review_reason: null }] }));
});
