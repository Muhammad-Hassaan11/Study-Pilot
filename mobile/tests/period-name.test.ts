import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTerm, termName, termYears } from '../src/features/courses/period-name.ts';

test('periods are Fall or Spring with a year; older names are guessed from dates', () => {
  assert.deepEqual(parseTerm('Spring 2027', ''), { term: 'Spring', year: 2027 });
  assert.deepEqual(parseTerm('pakistan studies', '2026-09-01'), { term: 'Fall', year: 2026 });
  assert.deepEqual(parseTerm('Semester 2', '2027-02-10'), { term: 'Spring', year: 2027 });
  assert.deepEqual(parseTerm('', '', new Date('2026-10-31T12:00:00')), { term: 'Fall', year: 2026 });
  assert.equal(termName('Fall', 2026), 'Fall 2026');
  assert.deepEqual(termYears(new Date('2026-10-31T12:00:00')), [2025, 2026, 2027, 2028]);
  assert.deepEqual(termYears(new Date('2026-10-31T12:00:00'), 2020), [2020, 2025, 2026, 2027, 2028]);
});
