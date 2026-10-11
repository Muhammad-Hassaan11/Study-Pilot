import test from 'node:test';
import assert from 'node:assert/strict';
import { applyChange, courseTotals, emptyAcademics, parseAcademics, validateCourse, validatePeriod, type AcademicData, type Change } from '../src/features/courses/model.ts';

function period(state = emptyAcademics('device-a'), id = 'fall'): AcademicData {
  return applyChange(state, { kind: 'period', id, revision: state.revision, operation: 'period-' + id, draft: { name: id, start: '', end: '' } });
}
function course(state: AcademicData, id: string, credits = '', periodId = 'fall') {
  return applyChange(state, { kind: 'course', id, revision: state.revision, operation: 'course-' + id, draft: { periodId, name: 'Calculus II', code: '', credits, color: '' } });
}
test('name-only courses keep unknown fields and stable identity through persistence', () => {
  const state = course(period(), 'math');
  const loaded = parseAcademics(JSON.stringify(state), 'device-a');
  assert.equal(loaded.courses[0].credits, '');
  assert.equal(loaded.courses[0].color, '');
  assert.deepEqual(courseTotals(loaded.courses), { count: 1, credits: '0', missing: 1 });
  assert.throws(() => parseAcademics(JSON.stringify(state), 'device-b'), /could not be read/);
});
test('credit totals are exact and identify partial coverage', () => {
  let state = period();
  for (const [id, credit] of [['math', '3'], ['db', '4'], ['physics', '2']]) state = course(state, id, credit);
  assert.deepEqual(courseTotals(state.courses), { count: 3, credits: '9', missing: 0 });
  state = course(state, 'unknown');
  assert.deepEqual(courseTotals(state.courses), { count: 4, credits: '9', missing: 1 });
  assert.equal(courseTotals([{ ...state.courses[0], credits: '0.1' }, { ...state.courses[1], credits: '0.2' }]).credits, '0.3');
});
test('dates reject invalid calendar days, support leap days, and preserve unknown boundaries', () => {
  assert.deepEqual(validatePeriod({ name: 'Fall', start: '', end: '' }), {});
  assert.deepEqual(validatePeriod({ name: 'Leap term', start: '2028-02-29', end: '2028-02-29' }), {});
  assert.ok(validatePeriod({ name: 'Fall', start: '2026-02-29', end: '' }).start);
  assert.ok(validatePeriod({ name: 'Fall', start: '2026-10-10', end: '2026-10-09' }).end);
});
test('invalid credits and missing ownership context never save', () => {
  const state = period(); const base = { periodId: 'fall', name: 'Math', code: '', color: '', credits: '' };
  for (const credits of ['0','-1','Infinity','NaN','1e2','1.234','1000',' ']) assert.ok(validateCourse({ ...base, credits }, state.periods).credits, credits);
  assert.ok(validateCourse({ ...base, periodId: 'foreign' }, state.periods).periodId);
  assert.ok(validateCourse({ ...base, name: 'x'.repeat(161) }, state.periods).name);
});
test('retakes and duplicate names remain separate instances and period scopes', () => {
  let state = period(period(), 'spring');
  state = course(course(state, 'first', '3'), 'retake', '4', 'spring');
  assert.equal(state.courses.length, 2);
  assert.equal(courseTotals(state.courses.filter(c => c.periodId === 'fall')).credits, '3');
  assert.throws(() => applyChange(state, { kind: 'course', id: 'first', operation: 'move', revision: state.revision, draft: { ...state.courses[0], periodId: 'spring' } }), /original period/);
});
test('lost-response retry creates one course; stale and altered retries are rejected', () => {
  const state = period();
  const change: Change = { kind: 'course', id: 'new', operation: 'one-op', revision: state.revision, draft: { periodId: 'fall', name: 'Math', code: '', credits: '', color: '' } };
  const saved = applyChange(state, change);
  assert.equal(applyChange(saved, change), saved);
  assert.throws(() => applyChange(saved, { ...change, operation: 'stale' }), /changed elsewhere/);
  assert.throws(() => applyChange(saved, { ...change, draft: { ...change.draft, name: 'Different' } }), /different data/);
});
test('archive and restore preserve records while active totals change', () => {
  const state = course(period(), 'math', '3');
  const archived = applyChange(state, { kind: 'archive', id: 'math', archived: true, revision: state.revision, operation: 'archive' });
  assert.equal(archived.courses.length, 1);
  assert.equal(courseTotals(archived.courses.filter(c => !c.archived)).count, 0);
  const restored = applyChange(archived, { kind: 'archive', id: 'math', archived: false, revision: archived.revision, operation: 'restore' });
  assert.deepEqual(restored.courses, state.courses);
});
test('corrupt storage is never treated as an empty workspace', () => {
  assert.throws(() => parseAcademics('{', 'device-a'));
  const state = course(period(), 'math');
  assert.throws(() => parseAcademics(JSON.stringify({ ...state, courses: [...state.courses, ...state.courses] }), 'device-a'));
});
