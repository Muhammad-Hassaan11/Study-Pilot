import test from 'node:test';
import assert from 'node:assert/strict';
import { Q } from '../src/features/grading/exact.ts';
import { applyGradingChange, courseCalculation, emptyGrading, exampleRules, mapGrade, parseGrading, semesterCalculation, validateAssessments, validateRule, type CourseGrading, type Rule } from '../src/features/grading/model.ts';
import { emptyAcademics, type Course } from '../src/features/courses/model.ts';

const rule: Rule = { ...exampleRules(), id: 'scale', family: 'scale', version: 1 };
const fixture = (): CourseGrading => ({ ruleId: rule.id, unsupported: false, target: { kind: 'raw', value: '80' }, assessments: [
  { id: 'quiz', title: 'Quiz', type: 'Quiz', maximum: '20', weight: '20', score: '18', increment: '1' },
  { id: 'mid', title: 'Midterm', type: 'Midterm', maximum: '50', weight: '20', score: '45', increment: '1' },
  { id: 'final', title: 'Final', type: 'Final exam', maximum: '100', weight: '60', score: '', increment: '1' },
] });
const course = (id: string, credits = '3'): Course => ({ id, credits, periodId: 'fall', name: id, code: '', color: '', archived: false });

test('MP05-AC-001/002: sufficient minima and exact 36/44/16/4 breakdown', () => {
  const c = courseCalculation(fixture(), [rule]);
  assert.deepEqual([c.earned, c.completed, c.remaining, c.lost, c.maximum].map(q => q.fixed()), ['36.00', '40.00', '60.00', '4.00', '96.00']);
  assert.equal(c.required?.fixed(2, true), '73.34');
  assert.equal(c.minimum?.fixed(), '74.00');
  assert.deepEqual(c.chart.map(t => t.value.fixed()), ['36.00', '44.00', '16.00', '4.00']);
  assert.equal(Q.of(73).mul('0.6').add(36).cmp(80), -1);
  assert.equal(Q.of(74).mul('0.6').add(36).cmp(80), 1);
});
test('MP05-AC-003/004: exact boundaries, gaps, overlaps and duplicate labels', () => {
  assert.deepEqual(['79.95','80','84.5','85','100'].map(q => mapGrade(Q.of(q), rule)?.label), ['B+', 'A−', 'A−', 'A', 'A']);
  assert.deepEqual(validateRule(exampleRules()), {});
  for (const value of ['84.99', '85.01']) {
    const draft = exampleRules(); draft.bands[0].lower = value;
    assert.ok(Object.keys(validateRule(draft)).length);
  }
  const duplicate = exampleRules(); duplicate.bands[1].label = ' a ';
  assert.ok(validateRule(duplicate)['bands.1.label']);
});
test('MP05-AC-005/008: unreachable targets and zero versus ungraded', () => {
  const d = fixture(); d.target = { kind: 'raw', value: '97' };
  let c = courseCalculation(d, [rule]);
  assert.equal(c.state, 'Target unreachable'); assert.equal(c.minimum, null);
  assert.match(c.advice, /1.00 weighted/);
  d.assessments[0].score = '0'; c = courseCalculation(d, [rule]);
  assert.equal(c.scored.length, 2); assert.equal(c.pending.length, 1);
  assert.equal(c.earned.fixed(), '18.00'); assert.equal(c.lost.fixed(), '22.00');
});
test('MP05-AC-006/007: weighted coverage and raw goal comparison before display rounding', () => {
  const data = emptyGrading('owner'); data.rules = [rule]; data.defaultRule = rule.id;
  const courses = [course('a','3'), course('b','4'), course('c','2')];
  for (const [i, score] of ['90','72','82'].entries()) data.courses[courses[i].id] = { ruleId: rule.id, unsupported: false, target: null,
    assessments: [{ ...fixture().assessments[2], score, weight: '100' }] };
  let s = semesterCalculation(data, courses, 'fall');
  assert.equal(s.quality.fixed(), '31.34'); assert.equal(s.credits.fixed(), '9.00'); assert.equal(s.gpa?.fixed(), '3.48'); assert.equal(s.complete, true);
  data.rules = [{ ...rule, bands: [{ lower: '0', upper: '80', label: 'B', points: '3.49' }, { lower: '80', upper: '100', label: 'A', points: '3.50' }] }];
  data.courses.a.assessments[0].score = '90'; data.courses.b.assessments[0].score = '70';
  data.goals.fall = { ruleId: rule.id, value: '3.50' };
  s = semesterCalculation(data, [course('a','6'),course('b','4')], 'fall');
  assert.equal(s.gpa?.fixed(3), '3.496'); assert.equal(s.gpa?.fixed(), '3.50'); assert.equal(s.targetMet, false);
  s = semesterCalculation(data, [course('a'),course('b','')], 'fall');
  assert.equal(s.complete, false); assert.equal(s.excluded[0].reason, 'Credits missing');
});
test('incomplete, secured, unsupported, removed grade and percentage-only states stay distinct', () => {
  const d = fixture(); d.assessments[2].weight = '59.99';
  assert.equal(courseCalculation(d, [rule]).valid, false);
  d.assessments[2].weight = '60'; d.target = { kind: 'raw', value: '30' };
  assert.equal(courseCalculation(d, [rule]).state, 'Target secured');
  d.unsupported = true; assert.deepEqual(courseCalculation(d, [rule]).chart, []);
  d.unsupported = false; d.target = { kind: 'grade', value: 'Removed' };
  assert.equal(courseCalculation(d, [rule]).state, 'Removed target needs review');
  d.ruleId = ''; d.target = { kind: 'raw', value: '80' };
  assert.equal(courseCalculation(d, []).required?.fixed(2, true), '73.34');
  d.assessments[2].score = '74'; const final = courseCalculation(d, []);
  assert.equal(final.final, true); assert.equal(final.grade, null); assert.equal(final.required, null);
});
test('invalid score increments and impossible scores cannot save', () => {
  for (const score of ['101', '-1', 'NaN', '1.111', '1.5']) {
    const rows = fixture().assessments; rows[2].score = score;
    assert.ok(Object.keys(validateAssessments(rows)).length);
  }
});
test('grading persistence, immutable versions, retries, stale writes and owner isolation', () => {
  const academics = emptyAcademics('owner'); academics.periods = [{id:'fall',name:'Fall',start:'',end:''}]; academics.courses = [course('math')];
  const change = { kind: 'rule' as const, id: rule.id, operation: 'first', revision: 0, draft: exampleRules(), applyTo: ['math'] };
  const saved = applyGradingChange(emptyGrading('owner'), change, academics);
  assert.equal(applyGradingChange(saved, change, academics), saved);
  assert.throws(() => applyGradingChange(saved, {...change, applyTo: []}, academics), /retry/);
  assert.throws(() => applyGradingChange(saved, {...change, operation:'stale',id:'new'}, academics), /elsewhere/);
  assert.throws(() => applyGradingChange(saved, change, {...academics,owner:'other'}), /identity/);
  assert.deepEqual(parseGrading(JSON.stringify(saved), 'owner'), saved);
  assert.throws(() => parseGrading(JSON.stringify(saved), 'other'), /not been replaced/);
  assert.throws(() => applyGradingChange(saved, {...change,operation:'overwrite',revision:1}, academics), /overwritten/);
  const next = applyGradingChange(saved, {...change,id:'v2',operation:'second',revision:1,applyTo:[]}, academics);
  assert.equal(next.rules.length,2); assert.equal(next.rules[1].version,2);
  assert.equal(next.courses.math.ruleId,rule.id);
});
