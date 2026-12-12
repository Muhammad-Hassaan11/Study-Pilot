import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAnswers, applyDeleteDraft, applyDraft, applyFinish, applyPublish, applyStart, applySubmit, emptyDemo, parseDemo,
  publishStatus, resolveItem, visibleTo, workStatus, type DemoState,
} from '../src/features/lms/demo/model.ts';
import type { Attempt, LmsDraft, LmsItem, Question } from '../src/features/lms/types.ts';

const MIN = 60_000;
const T0 = 1_800_000_000_000;
const item = (o: Partial<LmsItem> = {}): LmsItem => ({
  id: 'a1', courseId: 'c1', week: 14, type: 'assignment', title: 'Assignment 3', note: '', opens: T0 - 1000, due: T0 + 10 * MIN,
  status: 'todo', published: 'live', file: null, attachment: null, marks: 10, fileTypes: ['pdf'], maxBytes: 10_485_760,
  allowLate: false, group: null, quiz: null, submission: null, ...o,
});
const q = (id: string, kind: Question['kind'] = 'truefalse'): Question => ({
  id, kind, text: id, options: kind === 'choice' ? ['x', 'y'] : [], correct: kind === 'choice' ? 'x' : 'True', marks: 1, reviewed: true,
});
const quizItem = (o: Partial<LmsItem> = {}) => item({ id: 'z1', type: 'quiz', quiz: { minutes: 20, questions: 2 }, due: T0 + 60 * MIN, ...o });
const withQuiz = (o: Partial<LmsItem> = {}): DemoState => {
  const s = emptyDemo('u1', T0);
  return { ...s, items: [quizItem(o)], questions: { z1: [q('q1'), q('q2', 'choice')] } };
};
const withItem = (o: Partial<LmsItem> = {}): DemoState => ({ ...emptyDemo('u1', T0), items: [item(o)] });
const draft = (o: Partial<LmsDraft> = {}): LmsDraft => ({
  id: 'd1', type: 'assignment', courseId: 'c1', week: 14, title: 'New one', note: '', attachment: null, opens: T0 - 1, due: T0 + 5 * MIN,
  marks: 10, fileTypes: ['pdf', 'docx'], allowLate: false, notify: false, group: null, minutes: null, questions: [], updatedAt: 0, ...o,
});

test('materials, links and notices have no work status', () => {
  for (const type of ['material', 'link', 'notice'] as const) assert.equal(workStatus(item({ type, due: null }), null, null, T0), 'none');
});

test('work status: todo, not-open, closed and the due boundary', () => {
  assert.equal(workStatus(item(), null, null, T0), 'todo');
  assert.equal(workStatus(item({ opens: T0 + 1 }), null, null, T0), 'not-open');
  assert.equal(workStatus(item({ opens: T0 }), null, null, T0), 'todo');
  assert.equal(workStatus(item(), null, null, T0 + 10 * MIN), 'todo');
  assert.equal(workStatus(item(), null, null, T0 + 10 * MIN + 1), 'closed');
  assert.equal(workStatus(item({ allowLate: true }), null, null, T0 + 11 * MIN), 'todo');
  assert.equal(workStatus(item({ due: null }), null, null, T0 + 99 * MIN), 'todo');
});

test('submitted at the due time is submitted; one millisecond later is late', () => {
  const due = T0 + 10 * MIN;
  assert.equal(workStatus(item(), { at: due, files: [] }, null, due + MIN), 'submitted');
  assert.equal(workStatus(item({ allowLate: true }), { at: due + 1, files: [] }, null, due + MIN), 'late');
  // a submission beats not-open and closed
  assert.equal(workStatus(item({ opens: T0 + 1 }), { at: T0 - 5, files: [] }, null, T0), 'submitted');
});

test('quiz status follows the attempt: in-progress, then submitted when finished or expired', () => {
  let s = applyStart(withQuiz(), 'z1', 'att1', T0);
  const it = s.items[0];
  assert.equal(workStatus(it, null, s.attempts.z1, T0 + MIN), 'in-progress');
  assert.equal(workStatus(it, null, s.attempts.z1, T0 + 20 * MIN), 'in-progress');
  assert.equal(workStatus(it, null, s.attempts.z1, T0 + 20 * MIN + 1), 'submitted');
  s = applyFinish(s, 'att1', T0 + 5 * MIN);
  assert.equal(workStatus(it, null, s.attempts.z1, T0 + 6 * MIN), 'submitted');
});

test('publish status', () => {
  assert.equal(publishStatus(item({ published: 'draft' }), T0), 'draft');
  assert.equal(publishStatus(item({ opens: T0 + 1 }), T0), 'scheduled');
  assert.equal(publishStatus(item(), T0), 'live');
  assert.equal(publishStatus(item(), T0 + 11 * MIN), 'closed');
  assert.equal(publishStatus(item({ allowLate: true }), T0 + 11 * MIN), 'live');
  assert.equal(publishStatus(item({ type: 'material', due: null }), T0 + 99 * MIN), 'live');
});

test('group visibility for students and teachers', () => {
  const proj = item({ type: 'project', group: 'Group B' });
  assert.equal(visibleTo('learn', proj, 'Group A'), false);
  assert.equal(visibleTo('learn', proj, 'Group B'), true);
  assert.equal(visibleTo('learn', item({ type: 'project', group: null }), 'Group A'), true);
  assert.equal(visibleTo('learn', item({ type: 'notice', group: 'Group B' }), 'Group A'), false);
  assert.equal(visibleTo('learn', item({ published: 'draft' }), 'Group A'), false);
  assert.equal(visibleTo('teach', item({ published: 'draft' }), 'Group A'), true);
  assert.equal(visibleTo('teach', proj, 'Group A'), true);
  // a scheduled item is visible to students, as not-open
  const sched = resolveItem(withItem(), item({ opens: T0 + MIN, published: 'live' }), T0);
  assert.equal(visibleTo('learn', sched, 'Group A'), true);
  assert.equal(sched.status, 'not-open');
  assert.equal(sched.published, 'scheduled');
});

test('double submit with the same operation id changes nothing', () => {
  const s0 = withItem();
  const s1 = applySubmit(s0, 'a1', [{ name: 'a.pdf', size: 5 }], 'op1', T0);
  assert.equal(s1.submissions.a1.at, T0);
  const s2 = applySubmit(s1, 'a1', [{ name: 'b.pdf', size: 9 }], 'op1', T0 + MIN);
  assert.equal(s2, s1);
  assert.equal(s2.submissions.a1.files[0].name, 'a.pdf');
  assert.deepEqual(s1.operations, ['op1']);
});

test('submit is refused when not open, closed, or for other types', () => {
  const f = [{ name: 'a.pdf', size: 5 }];
  assert.equal(applySubmit(withItem({ opens: T0 + 1 }), 'a1', f, 'o', T0).submissions.a1, undefined);
  const closed = withItem();
  assert.equal(applySubmit(closed, 'a1', f, 'o', T0 + 10 * MIN + 1), closed);
  assert.ok(applySubmit(closed, 'a1', f, 'o', T0 + 10 * MIN).submissions.a1);
  const late = withItem({ allowLate: true });
  const lateSub = applySubmit(late, 'a1', f, 'o', T0 + 20 * MIN);
  assert.equal(workStatus(late.items[0], lateSub.submissions.a1, null, T0 + 21 * MIN), 'late');
  assert.equal(applySubmit(withQuiz(), 'z1', f, 'o', T0).submissions.z1, undefined);
  assert.equal(applySubmit(closed, 'nope', f, 'o', T0), closed);
});

test('resolveItem fills status and submission', () => {
  const s = applySubmit(withItem(), 'a1', [{ name: 'a.pdf', size: 5 }], 'op', T0);
  const r = resolveItem(s, s.items[0], T0 + MIN);
  assert.equal(r.status, 'submitted');
  assert.equal(r.submission?.files[0].name, 'a.pdf');
});

test('start: endsAt is the time limit, or the due time if earlier', () => {
  const a = applyStart(withQuiz(), 'z1', 'att1', T0).attempts.z1;
  assert.equal(a.endsAt, T0 + 20 * MIN);
  const b = applyStart(withQuiz({ due: T0 + 5 * MIN }), 'z1', 'att1', T0).attempts.z1;
  assert.equal(b.endsAt, T0 + 5 * MIN);
});

test('start gives one attempt, strips the answers, and resumes', () => {
  const s1 = applyStart(withQuiz(), 'z1', 'att1', T0);
  const a = s1.attempts.z1;
  assert.equal(a.questions.length, 2);
  for (const question of a.questions) {
    assert.equal('correct' in question, false);
    assert.equal('reviewed' in question, false);
  }
  assert.equal(JSON.stringify(a).includes('"correct"'), false);
  const s2 = applyStart(s1, 'z1', 'att2', T0 + 5 * MIN);
  assert.equal(s2, s1);
  assert.equal(s2.attempts.z1.id, 'att1');
});

test('start is refused before opens, after due, for drafts and without questions', () => {
  const s = withQuiz({ opens: T0 + 1 });
  assert.equal(applyStart(s, 'z1', 'a', T0), s);
  const late = withQuiz();
  assert.equal(applyStart(late, 'z1', 'a', T0 + 61 * MIN), late);
  const d = withQuiz({ published: 'draft' });
  assert.equal(applyStart(d, 'z1', 'a', T0), d);
  const none = { ...withQuiz(), questions: {} };
  assert.equal(applyStart(none, 'z1', 'a', T0), none);
});

test('answers merge, ignore unknown questions and survive a reopen', () => {
  let s = applyStart(withQuiz(), 'z1', 'att1', T0);
  s = applyAnswers(s, 'att1', { q1: 'True' }, T0 + MIN);
  s = applyAnswers(s, 'att1', { q2: 'x', ghost: 'y' }, T0 + 2 * MIN);
  assert.deepEqual(s.attempts.z1.answers, { q1: 'True', q2: 'x' });
  const reopened = parseDemo(JSON.stringify(s), 'u1');
  assert.deepEqual(reopened?.attempts.z1.answers, { q1: 'True', q2: 'x' });
  assert.equal(applyStart(reopened!, 'z1', 'new', T0 + 3 * MIN).attempts.z1.id, 'att1');
});

test('answers at the last moment count; one millisecond after endsAt are refused', () => {
  const s = applyStart(withQuiz(), 'z1', 'att1', T0);
  const end = T0 + 20 * MIN;
  const ok = applyAnswers(s, 'att1', { q1: 'True' }, end);
  assert.equal(ok.attempts.z1.answers.q1, 'True');
  const refused = applyAnswers(ok, 'att1', { q1: 'False', q2: 'y' }, end + 1);
  assert.equal(refused, ok);
  assert.equal(refused.attempts.z1.answers.q1, 'True');
});

test('an attempt reopened after endsAt is finished with the last saved answers', () => {
  let s = applyStart(withQuiz(), 'z1', 'att1', T0);
  s = applyAnswers(s, 'att1', { q1: 'True' }, T0 + 5 * MIN);
  const later = T0 + 3 * 60 * MIN;
  assert.equal(workStatus(s.items[0], null, s.attempts.z1, later), 'submitted');
  s = applyFinish(s, 'att1', later);
  assert.equal(s.attempts.z1.finishedAt, T0 + 20 * MIN);
  assert.deepEqual(s.attempts.z1.answers, { q1: 'True' });
  assert.equal(applyAnswers(s, 'att1', { q2: 'x' }, later), s);
});

test('finish is final and idempotent', () => {
  let s = applyStart(withQuiz(), 'z1', 'att1', T0);
  s = applyFinish(s, 'att1', T0 + 3 * MIN);
  assert.equal(s.attempts.z1.finishedAt, T0 + 3 * MIN);
  assert.equal(applyFinish(s, 'att1', T0 + 4 * MIN), s);
  assert.equal(applyAnswers(s, 'att1', { q1: 'False' }, T0 + 4 * MIN), s);
  assert.equal(applyFinish(s, 'missing', T0), s);
});

test('publish creates the item, removes the draft and is idempotent', () => {
  let s = applyDraft(emptyDemo('u1', T0), draft(), T0);
  assert.equal(s.drafts.length, 1);
  const r1 = applyPublish(s, draft(), 'pub1', T0);
  assert.equal(r1.item?.id, 'd1');
  assert.equal(r1.item?.status, 'todo');
  assert.equal(r1.item?.published, 'live');
  assert.equal(r1.state.drafts.length, 0);
  const r2 = applyPublish(r1.state, draft(), 'pub1', T0 + MIN);
  assert.equal(r2.state, r1.state);
  assert.equal(r2.item?.id, 'd1');
  const r3 = applyPublish(r1.state, draft(), 'pub2', T0 + MIN); // same draft, new operation
  assert.equal(r3.state, r1.state);
  assert.equal(r1.state.items.length, 1);
  assert.deepEqual(r1.state.operations, ['pub1']);
});

test('published items: scheduled, project group, notify notice, quiz questions', () => {
  const sched = applyPublish(emptyDemo('u1', T0), draft({ opens: T0 + 5 * MIN }), 'p', T0);
  assert.equal(sched.item?.status, 'not-open');
  assert.equal(sched.item?.published, 'scheduled');
  const proj = applyPublish(emptyDemo('u1', T0), draft({ type: 'project', group: 'Group B', notify: true }), 'p', T0);
  assert.equal(proj.item?.group, 'Group B');
  assert.equal(proj.state.items.length, 2);
  const notice = proj.state.items[1];
  assert.equal(notice.type, 'notice');
  assert.equal(notice.week, 0);
  assert.equal(visibleTo('learn', notice, 'Group A'), false);
  const quiz = applyPublish(emptyDemo('u1', T0), draft({ type: 'quiz', minutes: 10, questions: [q('q1')], fileTypes: [] }), 'p', T0);
  assert.deepEqual(quiz.item?.quiz, { minutes: 10, questions: 1 });
  assert.equal(quiz.state.questions.d1[0].correct, 'True');
  const started = applyStart(quiz.state, 'd1', 'att', T0 + MIN);
  assert.equal(started.attempts.d1.endsAt, T0 + 5 * MIN); // due is earlier than start + 10 min
});

test('drafts: save, update and delete', () => {
  let s = applyDraft(emptyDemo('u1', T0), draft({ title: 'one' }), T0 + 1);
  s = applyDraft(s, draft({ title: 'two' }), T0 + 2);
  assert.equal(s.drafts.length, 1);
  assert.equal(s.drafts[0].title, 'two');
  assert.equal(s.drafts[0].updatedAt, T0 + 2);
  assert.equal(applyDeleteDraft(s, 'nope'), s);
  assert.equal(applyDeleteDraft(s, 'd1').drafts.length, 0);
});

test('parseDemo: valid, corrupt, another owner, unknown version', () => {
  const s = emptyDemo('u1', T0);
  assert.deepEqual(parseDemo(JSON.stringify(s), 'u1'), s);
  assert.equal(parseDemo(JSON.stringify(s), 'u2'), null);
  assert.equal(parseDemo(JSON.stringify({ ...s, version: 2 }), 'u1'), null);
  for (const bad of ['{nope', '', 'null', '[]', '42', null, undefined, JSON.stringify({ ...s, items: 'x' }),
    JSON.stringify({ ...s, view: 'admin' }), JSON.stringify({ ...s, attempts: [] }), JSON.stringify({ ...s, items: [null] })]) {
    assert.equal(parseDemo(bad, 'u1'), null);
  }
});

test('attempt type carries no correct answers', () => {
  const a: Attempt = applyStart(withQuiz(), 'z1', 'att1', T0).attempts.z1;
  assert.equal(Object.keys(a.questions[1]).includes('correct'), false);
});

// ---- Fix round 1 ----
const full = (): DemoState => {
  let s: DemoState = { ...withQuiz(), items: [quizItem(), item(), item({ id: 'p1', type: 'project', group: 'Group A' })] };
  s = applyStart(s, 'z1', 'att1', T0);
  s = applyAnswers(s, 'att1', { q1: 'True' }, T0 + MIN);
  s = applySubmit(s, 'a1', [{ name: 'a.pdf', size: 5 }], 'op', T0);
  s = applyDraft(s, draft({ type: 'quiz', minutes: 5, questions: [q('q1')] }), T0);
  return s;
};
const mutate = (fn: (o: any) => void): string => { const o = JSON.parse(JSON.stringify(full())); fn(o); return JSON.stringify(o); };

test('parseDemo accepts a full valid state and round-trips it', () => {
  assert.deepEqual(parseDemo(JSON.stringify(full()), 'u1'), full());
});

test('parseDemo rejects every nested corrupt shape', () => {
  const cases: [string, (o: any) => void][] = [
    ['null attempt', (o) => { o.attempts.z1 = null; }],
    ['attempt questions not array', (o) => { o.attempts.z1.questions = 'x'; }],
    ['attempt question without id', (o) => { o.attempts.z1.questions[0] = {}; }],
    ['attempt endsAt string', (o) => { o.attempts.z1.endsAt = 'soon'; }],
    ['attempt answers array', (o) => { o.attempts.z1.answers = []; }],
    ['attempt answer not string', (o) => { o.attempts.z1.answers.q1 = 5; }],
    ['submission without files', (o) => { o.submissions.a1 = { at: 1 }; }],
    ['submission at NaN-ish', (o) => { o.submissions.a1.at = null; }],
    ['question bank not array', (o) => { o.questions.z1 = {}; }],
    ['bank question no options', (o) => { delete o.questions.z1[0].options; }],
    ['draft without questions', (o) => { delete o.drafts[0].questions; }],
    ['draft without fileTypes', (o) => { delete o.drafts[0].fileTypes; }],
    ['draft bad type', (o) => { o.drafts[0].type = 'material'; }],
    ['item without fileTypes', (o) => { delete o.items[0].fileTypes; }],
    ['item bad type', (o) => { o.items[0].type = 'video'; }],
    ['item bad published', (o) => { o.items[0].published = 'maybe'; }],
    ['quiz item quiz object', (o) => { o.items[0].quiz = 3; }],
    ['item undefined quiz', (o) => { delete o.items[1].quiz; }],
    ['item null entry', (o) => { o.items[1] = null; }],
    ['downloads not strings', (o) => { o.downloads = [1]; }],
  ];
  for (const [name, fn] of cases) assert.equal(parseDemo(mutate(fn), 'u1'), null, name);
});

test('parsed state never makes a reducer throw', () => {
  const s = parseDemo(JSON.stringify(full()), 'u1')!;
  assert.doesNotThrow(() => {
    applyAnswers(s, 'att1', { q1: 'x' }, T0 + MIN); applyFinish(s, 'att1', T0); applyStart(s, 'z1', 'n', T0);
    applySubmit(s, 'a1', [{ name: 'x', size: 1 }], 'o2', T0); applyPublish(s, draft({ id: 'new' }), 'p', T0);
  });
});

test('parseDemo strips correct from stored attempt questions', () => {
  const s = parseDemo(mutate((o) => { o.attempts.z1.questions.forEach((x: any) => { x.correct = 'True'; x.reviewed = true; }); }), 'u1')!;
  assert.equal(JSON.stringify(s.attempts.z1).includes('correct'), false);
  assert.equal(JSON.stringify(s.attempts.z1).includes('reviewed'), false);
  assert.equal(s.questions.z1[0].correct, 'True'); // the bank keeps it
});

test('operations are capped at the newest 200; a recent repeat is ignored', () => {
  let s = withItem({ allowLate: true });
  for (let i = 0; i < 250; i++) s = applySubmit(s, 'a1', [{ name: 'a.pdf', size: 1 }], `op${i}`, T0);
  assert.equal(s.operations.length, 200);
  assert.equal(s.operations[199], 'op249');
  assert.equal(applySubmit(s, 'a1', [{ name: 'b.pdf', size: 1 }], 'op249', T0 + 1), s);
});

test('resubmit is allowed until due, never after; a first late submission is late', () => {
  const f = [{ name: 'a.pdf', size: 5 }];
  const due = T0 + 10 * MIN;
  let s = applySubmit(withItem({ allowLate: true }), 'a1', f, 'o1', T0);
  s = applySubmit(s, 'a1', [{ name: 'b.pdf', size: 6 }], 'o2', due);
  assert.equal(s.submissions.a1.files[0].name, 'b.pdf');
  const refused = applySubmit(s, 'a1', f, 'o3', due + 1);
  assert.equal(refused, s);
  assert.equal(workStatus(s.items[0], s.submissions.a1, null, due + 5 * MIN), 'submitted');
  const first = applySubmit(withItem({ allowLate: true }), 'a1', f, 'o1', due + 1);
  assert.equal(workStatus(first.items[0], first.submissions.a1, null, due + 2), 'late');
});

test('submit and start refuse items the demo student cannot see', () => {
  const f = [{ name: 'a.pdf', size: 5 }];
  const drafts = withItem({ published: 'draft' });
  assert.equal(applySubmit(drafts, 'a1', f, 'o', T0), drafts);
  const other = withItem({ type: 'project', group: 'Group B' });
  assert.equal(applySubmit(other, 'a1', f, 'o', T0), other);
  const mine = withItem({ type: 'project', group: 'Group A' });
  assert.ok(applySubmit(mine, 'a1', f, 'o', T0).submissions.a1);
  const quizOther = withQuiz({ group: 'Group B' });
  assert.equal(applyStart(quizOther, 'z1', 'a', T0), quizOther);
  const zero = withQuiz({ quiz: { minutes: 0, questions: 2 } });
  assert.equal(applyStart(zero, 'z1', 'a', T0), zero);
});

test('publish stores neutral derived fields; resolveItem computes them on read', () => {
  const r = applyPublish(emptyDemo('u1', T0), draft({ opens: T0 + 5 * MIN, due: T0 + 9 * MIN }), 'p', T0);
  assert.equal(r.state.items[0].status, 'todo');
  assert.equal(r.state.items[0].published, 'live');
  assert.equal(resolveItem(r.state, r.state.items[0], T0).status, 'not-open');
  assert.equal(resolveItem(r.state, r.state.items[0], T0).published, 'scheduled');
  assert.equal(resolveItem(r.state, r.state.items[0], T0 + 20 * MIN).published, 'closed');
});

test('reducers do not mutate their input or alias the draft', () => {
  const s = full();
  const snap = JSON.stringify(s);
  const d = draft({ type: 'quiz', minutes: 5, questions: [q('q9', 'choice')] });
  const s2 = applyDraft(s, d, T0 + 5);
  applyPublish(s2, d, 'pp', T0); applySubmit(s, 'a1', [{ name: 'z', size: 1 }], 'zz', T0); applyFinish(s, 'att1', T0 + 1);
  assert.equal(JSON.stringify(s), snap);
  d.questions[0].options.push('mutated'); d.fileTypes.push('zip');
  assert.equal(s2.drafts.find((x) => x.id === 'd1')!.questions[0].options.length, 2);
  assert.equal(s2.drafts.find((x) => x.id === 'd1')!.fileTypes.includes('zip'), false);
});

test('boundaries: publish at opens is live; start exactly at due is refused only after', () => {
  assert.equal(publishStatus(item({ opens: T0 }), T0), 'live');
  assert.equal(publishStatus(item({ opens: T0 + 1 }), T0), 'scheduled');
  const s = withQuiz({ due: T0 + 30 * MIN });
  assert.ok(applyStart(s, 'z1', 'a', T0 + 30 * MIN).attempts.z1);
  assert.equal(applyStart(s, 'z1', 'a', T0 + 30 * MIN + 1), s);
});

test('a quiz closes after its due time even if late work is allowed, unless an attempt was made', () => {
  const state = withQuiz({ allowLate: true }), z = state.items[0], due = z.due!;
  assert.deepEqual([workStatus(z, null, null, due), publishStatus(z, due)], ['todo', 'live']);
  assert.deepEqual([workStatus(z, null, null, due + 1), publishStatus(z, due + 1)], ['closed', 'closed']);
  // The status agrees with what can be done at the same moment.
  assert.notEqual(applyStart(state, 'z1', 't', due), state);
  assert.equal(applyStart(state, 'z1', 't', due + 1), state);
  const started = applyStart(state, 'z1', 't', due - MIN); // ends at the due time
  assert.equal(resolveItem(started, z, due).status, 'in-progress');
  assert.equal(resolveItem(started, z, due + 1).status, 'submitted');
});
