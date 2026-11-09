import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addGoal, canEditDate, changePlan, defaultCategories, emptyHisaab, finishGoal, goalSaved, learnWord, moveGoalMoney, normaliseHisaab, parseHisaab,
  removeExpense, removeGoal, removePerson, addPerson, addEntry, roundUps, saveCategories, saveReport, serialiseHisaab, setActiveGoal, updateExpense, MAX_LEARNED,
  type Goal, type HisaabStore,
} from '../src/features/hisaab/model.ts';

const setup = { allowance: 15000, frequency: 'monthly' as const, payday: 1, startedOn: '2026-11-01' };
const store = (): HisaabStore => ({ ...emptyHisaab('u'), setup, categories: defaultCategories(15000) });
const goal = (id: string, extra: Partial<Goal> = {}): Goal => ({ id, name: id, icon: 'piggy', target: 10000, monthly: 1000, active: false, createdAt: 0, ...extra });
const meta = { savedAt: 1, safeAtStart: 500, nothing: false, roundUp: null };

test('a saved store reads back the same', () => {
  let s = saveReport(store(), '2026-11-18', [{ id: 'a', label: 'Chai', amount: 60, category: 'canteen' }], meta);
  s = addGoal(s, goal('g'));
  assert.deepEqual(parseHisaab(serialiseHisaab(s), 'u'), s);
  assert.deepEqual(parseHisaab(null, 'u'), emptyHisaab('u'));
});

test('another account or a newer version is never read', () => {
  assert.throws(() => parseHisaab(serialiseHisaab(store()), 'someone-else'), /another account/);
  assert.throws(() => parseHisaab(JSON.stringify({ ...store(), version: 2 }), 'u'), /newer version/);
  assert.equal(normaliseHisaab({ version: 2 }, 'u'), null);
});

test('corrupt rows are dropped', () => {
  const raw = { ...store(), expenses: [{ id: 'ok', date: '2026-11-18', label: 'Chai', amount: 60, category: 'canteen' }, { id: 'bad', date: 'yesterday', amount: 60 }, { id: 'neg', date: '2026-11-18', amount: -5 }, 'junk'], goalMoves: [{ id: 'm', goal: 'missing', amount: 50, date: '2026-11-18' }] };
  const s = normaliseHisaab(raw, 'u')!;
  assert.deepEqual(s.expenses.map(e => e.id), ['ok']);
  assert.equal(s.goalMoves.length, 0);
});

test('saving a report twice for one date replaces its items', () => {
  let s = saveReport(store(), '2026-11-18', [{ id: 'a', label: 'Chai', amount: 60, category: 'canteen' }, { id: 'b', label: 'Bus', amount: 50, category: 'transport' }], meta);
  s = saveReport(s, '2026-11-18', [{ id: 'c', label: 'Chai', amount: 80, category: 'canteen' }], meta);
  assert.deepEqual(s.expenses.map(e => e.id), ['c']);
  assert.equal(s.reports['2026-11-18'].total, 80);
  assert.throws(() => saveReport(s, '2026-11-18', [{ id: 'd', label: 'x', amount: 0, category: 'other' }], meta));
});

test('a "nothing" report saves Rs 0', () => {
  const s = saveReport(store(), '2026-11-18', [], { ...meta, nothing: true });
  assert.deepEqual([s.reports['2026-11-18'].total, s.reports['2026-11-18'].nothing], [0, true]);
});

test('editing and deleting an item updates the report total', () => {
  let s = saveReport(store(), '2026-11-18', [{ id: 'a', label: 'Chai', amount: 60, category: 'canteen' }, { id: 'b', label: 'Bus', amount: 50, category: 'transport' }], meta);
  s = updateExpense(s, 'a', { amount: 100 });
  assert.equal(s.reports['2026-11-18'].total, 150);
  s = removeExpense(s, 'b');
  assert.equal(s.reports['2026-11-18'].total, 100);
});

test('only today and the 6 days before can be edited', () => {
  assert.equal(canEditDate('2026-11-18', '2026-11-18'), true);
  assert.equal(canEditDate('2026-11-12', '2026-11-18'), true);
  assert.equal(canEditDate('2026-11-11', '2026-11-18'), false);
  assert.equal(canEditDate('2026-11-19', '2026-11-18'), false);
});

test('learned words are capped, oldest dropped first', () => {
  let s = store();
  for (let i = 0; i < MAX_LEARNED + 5; i++) s = learnWord(s, `w${i}`, 'canteen');
  const keys = Object.keys(s.settings.learned);
  assert.equal(keys.length, MAX_LEARNED);
  assert.equal(keys[0], 'w5');
  s = learnWord(s, 'w5', 'transport');
  assert.equal(Object.keys(s.settings.learned).at(-1), 'w5');
});

test('round-ups to the next step', () => {
  assert.equal(roundUps([120, 150, 140], 10), 0);
  assert.equal(roundUps([125, 148], 10), 7);
  assert.equal(roundUps([125, 148], 50), 27);
  let s = addGoal(store(), goal('g'));
  s = saveReport(s, '2026-11-18', [{ id: 'a', label: 'x', amount: 125, category: 'other' }], { ...meta, roundUp: { goal: 'g', amount: 5, id: 'r1' } });
  s = saveReport(s, '2026-11-18', [{ id: 'b', label: 'x', amount: 148, category: 'other' }], { ...meta, roundUp: { goal: 'g', amount: 2, id: 'r2' } });
  assert.equal(goalSaved(s, 'g'), 2); // the second save replaces the first round-up
  assert.equal(s.reports['2026-11-18'].roundUp, 2);
});

test('one open goal is always active', () => {
  let s = addGoal(store(), goal('a'));
  assert.equal(s.goals.find(g => g.active)!.id, 'a');
  s = addGoal(s, goal('b'));
  s = setActiveGoal(s, 'b');
  assert.deepEqual(s.goals.map(g => g.active), [false, true]);
  s = finishGoal(s, 'b', 5);
  assert.equal(s.goals.find(g => g.active)!.id, 'a');
  s = removeGoal(s, 'a');
  assert.equal(s.goals.some(g => g.active), false);
  for (const id of ['1', '2', '3', '4', '5']) s = addGoal(s, goal(id));
  assert.throws(() => addGoal(s, goal('6')), /up to 5/);
});

test('taking money out of a goal cannot go below zero', () => {
  let s = addGoal(store(), goal('g'));
  s = moveGoalMoney(s, { id: 'm', goal: 'g', amount: 500, date: '2026-11-18', kind: 'manual' });
  assert.throws(() => moveGoalMoney(s, { id: 'n', goal: 'g', amount: -600, date: '2026-11-18', kind: 'manual' }), /Only Rs 500/);
});

test('a plan change can wait for the next cycle', () => {
  const s = changePlan(store(), { allowance: 20000, frequency: 'monthly', payday: 1 }, '2026-12-01');
  assert.deepEqual(s.setup!.pending, { allowance: 20000, frequency: 'monthly', payday: 1, from: '2026-12-01' });
  assert.equal(changePlan(s, { allowance: 18000, frequency: 'monthly', payday: 1 }, null).setup!.pending, undefined);
});

test('categories keep Other and cannot drop one that has spending', () => {
  const s = saveReport(store(), '2026-11-18', [{ id: 'a', label: 'Chai', amount: 60, category: 'canteen' }], meta);
  assert.throws(() => saveCategories(s, s.categories.filter(c => c.id !== 'other')), /Other/);
  assert.throws(() => saveCategories(s, s.categories.filter(c => c.id !== 'canteen')), /Move this/);
});

test('a person can be deleted only when settled', () => {
  let s = addPerson(store(), { id: 'ali', name: ' Ali ' });
  assert.equal(s.people[0].name, 'Ali');
  s = addEntry(s, { id: 'e', person: 'ali', kind: 'credit', amount: 100, note: '', date: '2026-11-18', returns: [], createdAt: 0 });
  assert.throws(() => removePerson(s, 'ali'), /Settle/);
  assert.throws(() => addEntry(s, { id: 'f', person: 'ali', kind: 'debit', amount: 100, note: '', date: '2026-11-18', due: '2026-11-10', returns: [], createdAt: 0 }), /due date/);
});
