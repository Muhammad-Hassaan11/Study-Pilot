import test from 'node:test';
import assert from 'node:assert/strict';
import { newProfile, ROLES } from '../src/features/foundation/model.ts';
import { configFor, roleConfigs, topics } from '../src/features/role/config.ts';
import { chosenLabels, draftKey, draftName, emptyDraft, entryFor, finalValues, isNewAccount, parseDraft, reduceDraft, STEPS, type Action, type Draft } from '../src/features/onboarding/model.ts';

const run = (actions: Action[], from: Draft = emptyDraft()) => actions.reduce(reduceDraft, from);
const next: Action = { type: 'next' }, back: Action = { type: 'back' };
const tick = (id: string): Action => ({ type: 'tick', id });

test('each role has its own questions, within what the account can store', () => {
  assert.deepEqual(ROLES.map(r => [roleConfigs[r].contexts.length, roleConfigs[r].boxes.length]), [[4, 6], [4, 6], [6, 6]]);
  assert.equal(topics.length, 12);
  for (const role of ROLES) {
    const { contexts, boxes, question } = roleConfigs[role], ids = [...boxes, ...topics].map(o => o.id);
    assert.equal(new Set(ids).size, ids.length);assert.ok(ids.length <= 30);
    for (const id of [...ids, ...contexts.map(c => c.id)]) assert.match(id, /^[a-z-]{1,40}$/);
    assert.equal(/study/.test(question), role === 'student');
  }
  assert.equal(configFor(null), roleConfigs.student);
});
test('the steps go forward and back in order and stop at both ends', () => {
  let d = emptyDraft();const seen = [d.step];
  for (let i = 0; i < 5; i++) { d = reduceDraft(d, next); seen.push(d.step); }
  assert.deepEqual(seen, [...STEPS, 'done']);
  assert.equal(reduceDraft(emptyDraft(), back).step, 'name');
  assert.equal(run([next, next, back]).step, 'role');
  assert.equal(reduceDraft(d, back).step, 'done'); // the answers are already on their way
});
test('skipping saves defaults for what was not answered and keeps what was', () => {
  const all = run([next, next, next, next]);
  assert.deepEqual(finalValues(all), { role: 'student', roleContext: null, interests: [], name: '', onboarded: true });
  assert.equal(finalValues(all, 'Student A').name, 'Student A');
  const part = run([{ type: 'name', name: '  Student B ' }, next, { type: 'role', role: 'teacher' }, next, next, next]);
  assert.deepEqual(finalValues(part, 'Student A'), { role: 'teacher', roleContext: null, interests: [], name: 'Student B', onboarded: true });
  for (let skipped = 0; skipped < 4; skipped++) {
    const answers: Action[] = [{ type: 'name', name: 'A' }, { type: 'role', role: 'professional' }, { type: 'context', context: 'tech' }, tick('topic-ai')];
    const v = finalValues(run(answers.flatMap((a, i) => i === skipped ? [next] : [a, next])));
    // Skipping the role makes it a student, and "tech" is not one of a student's answers.
    assert.deepEqual([v.name, v.role, v.roleContext, v.interests], [skipped === 0 ? '' : 'A', skipped === 1 ? 'student' : 'professional', skipped === 1 || skipped === 2 ? null : 'tech', skipped === 3 ? [] : ['topic-ai']]);
  }
});
test('a new role clears its questions but keeps the name and topics; the same role keeps everything', () => {
  const d = run([{ type: 'name', name: 'A' }, { type: 'role', role: 'student' }, { type: 'context', context: 'college' }, tick('money'), tick('topic-ai')]);
  assert.deepEqual(reduceDraft(d, { type: 'role', role: 'student' }), d);
  const t = reduceDraft(d, { type: 'role', role: 'teacher' });
  assert.deepEqual([t.name, t.role, t.context, t.interests], ['A', 'teacher', null, ['topic-ai']]);
  // A person who skipped the role answered as a student.
  assert.equal(run([{ type: 'context', context: 'college' }, { type: 'role', role: 'student' }]).context, 'college');
});
test('ticks turn on and off, only for this role, and the chips follow the screen order', () => {
  const d = run([tick('topic-ai'), tick('money'), tick('classes'), tick('classes'), tick('attendance'), tick('nonsense')]);
  assert.deepEqual(d.interests, ['topic-ai', 'money']);
  assert.deepEqual(chosenLabels(d), ['Manage money', 'AI']);
});
test('a saved draft opens on the same step; broken or foreign values are dropped', () => {
  const d = run([{ type: 'name', name: 'A' }, next, { type: 'role', role: 'teacher' }, next, { type: 'context', context: 'school' }]);
  assert.deepEqual(parseDraft(JSON.stringify(d)), d);
  for (const raw of [null, '', 'broken', 'null', '[]', '{}', '{"step":"elsewhere"}']) assert.equal(parseDraft(raw), null);
  assert.deepEqual(parseDraft(JSON.stringify({ step: 'interests', name: 5, role: 'admin', context: 'tech', interests: ['money', 'money', 'attendance', 4] })),
    { step: 'interests', name: null, role: null, context: null, interests: ['money'] });
  assert.ok(draftKey('owner-1').startsWith('studypilot.') && draftKey('owner-1').endsWith('owner-1'));
});
test('the sign-in name fills the box until something is typed, also when it was emptied', () => {
  assert.equal(draftName(emptyDraft(), 'Student A'), 'Student A');
  assert.equal(draftName(run([{ type: 'name', name: '' }]), 'Student A'), '');
  assert.equal(draftName(emptyDraft(), 'x'.repeat(200)).length, 80);
});
test('only a server-checked new account sees the steps; anything unsure opens the Overview', () => {
  const fresh = { ...newProfile('a', 'UTC'), onboarded: false };
  const at = (over: Partial<Parameters<typeof entryFor>[0]>) => entryFor({ profile: fresh, draft: null, checked: true, offline: false, waited: false, ...over });
  assert.equal(at({}), 'steps');
  assert.equal(at({ draft: run([next]) }), 'steps');
  assert.equal(at({ profile: newProfile('a', 'UTC') }), 'overview'); // no columns yet, or an old cache
  assert.equal(at({ profile: { ...fresh, revision: 2 } }), 'overview');
  assert.equal(at({ profile: { ...fresh, name: 'Student A' } }), 'overview');
  assert.equal(at({ profile: null }), 'overview');
  assert.equal(at({ profile: { ...fresh, revision: 1, name: 'A' }, draft: run([next]) }), 'steps'); // begun, then the theme was changed
  assert.equal(at({ profile: newProfile('a', 'UTC'), draft: run([next]) }), 'overview'); // an existing account, whatever the phone holds
  assert.equal(at({ checked: false }), 'wait');
  assert.equal(at({ checked: false, offline: true }), 'overview');
  assert.equal(at({ checked: false, waited: true }), 'overview');
  assert.equal(isNewAccount(fresh), true);
});
test('answers that could not be saved never bring the steps back', () => {
  const fresh = { ...newProfile('a', 'UTC'), onboarded: false }, done = run([next, next, next, next]);
  const at = (profile: typeof fresh, checked = true, offline = false) => entryFor({ profile, draft: done, checked, offline, waited: false });
  assert.equal(at(fresh), 'send');
  assert.equal(at({ ...fresh, revision: 3, name: 'A' }), 'send');
  assert.equal(at({ ...fresh, onboarded: true }), 'overview');
  assert.equal(at(fresh, false, true), 'overview');
});
