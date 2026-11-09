import test from 'node:test';
import assert from 'node:assert/strict';
import { budgets, cycleOf, etaLine, lastDays, floor5, goalEta, lastCycle, ledgerTotals, missedDays, statusOf, streak, summary, toWatch, week } from '../src/features/hisaab/stats.ts';
import { addEntry, addPerson, addReturn, defaultCategories, emptyHisaab, saveReport, type HisaabStore, type Setup } from '../src/features/hisaab/model.ts';

const monthly: Setup = { allowance: 15000, frequency: 'monthly', payday: 1, startedOn: '2026-10-01' };
const base = (setup: Setup = monthly): HisaabStore => ({ ...emptyHisaab('u'), setup, categories: defaultCategories(15000) });
let n = 0;
const id = () => `id${++n}`;
const report = (s: HisaabStore, date: string, items: [string, number, string][]) =>
  saveReport(s, date, items.map(([label, amount, category]) => ({ id: id(), label, amount, category })), { savedAt: 1, safeAtStart: 0, nothing: !items.length, roundUp: null });

test('floor5 rounds down to Rs 5', () => {
  assert.equal(floor5(526.9), 525);
  assert.equal(floor5(520), 520);
  assert.equal(floor5(4), 0);
});

test('monthly cycles from payday 1 and 28', () => {
  assert.deepEqual(cycleOf(monthly, '2026-11-18'), { start: '2026-11-01', end: '2026-11-30', days: 30, dayIndex: 18, daysLeft: 13, nextPayday: '2026-12-01' });
  const p28 = { ...monthly, payday: 28 };
  assert.equal(cycleOf(p28, '2026-11-18').start, '2026-10-28');
  assert.equal(cycleOf(p28, '2026-11-18').end, '2026-11-27');
  assert.equal(cycleOf(p28, '2026-11-28').start, '2026-11-28');
  assert.equal(cycleOf(p28, '2027-02-27').start, '2027-01-28');
});

test('weekly cycles run 7 days from the payday weekday', () => {
  const weekly: Setup = { allowance: 3000, frequency: 'weekly', payday: 1, startedOn: '2026-10-01' }; // Monday
  const c = cycleOf(weekly, '2026-11-19');
  assert.deepEqual([c.start, c.end, c.days, c.dayIndex, c.daysLeft], ['2026-11-16', '2026-11-22', 7, 4, 4]);
  assert.equal(cycleOf(weekly, '2026-11-16').dayIndex, 1);
});

test('the first cycle starts on the setup day and uses the opening balance', () => {
  const s = base({ ...monthly, startedOn: '2026-11-18', opening: 5200 });
  const sum = summary(s, '2026-11-18')!;
  assert.equal(sum.cycle.start, '2026-11-18');
  assert.equal(sum.cycle.daysLeft, 13);
  assert.equal(sum.money, 5200);
  assert.equal(sum.safeToday, 400);
  // The next cycle uses the full allowance.
  assert.equal(summary(s, '2026-12-02')!.money, 15000);
});

test('summary follows the spec formulas', () => {
  let s = base();
  s = report(s, '2026-11-05', [['Canteen', 8000, 'canteen']]);
  s = report(s, '2026-11-18', [['Chai', 60, 'canteen'], ['Rickshaw', 150, 'transport'], ['Photocopy', 200, 'books']]);
  const sum = summary(s, '2026-11-18')!;
  assert.equal(sum.money, 15000);
  assert.equal(sum.spent, 8410);
  assert.equal(sum.free, 6590);
  assert.equal(sum.freeAtStart, 7000);
  assert.equal(sum.safeToday, 535); // 7000 / 13 = 538.4
  assert.equal(sum.remainingToday, 125);
  assert.equal(sum.tomorrow, 545); // 6590 / 12 = 549.1
  assert.equal(sum.pace, Math.floor(15000 * 17 / 30) - 8000); // 500 under plan
  assert.equal(sum.gaugePct, 56);
});

test('extra income and goal set-asides change free money', () => {
  let s = base();
  s = { ...s, incomes: [{ id: 'i', date: '2026-11-10', label: 'Eid', amount: 2000 }], goals: [{ id: 'g', name: 'Laptop', icon: 'laptop', target: 60000, monthly: 4200, active: true, createdAt: 0 }], goalMoves: [{ id: 'm', goal: 'g', amount: 1000, date: '2026-11-11', kind: 'manual' }] };
  const sum = summary(s, '2026-11-18')!;
  assert.equal(sum.money, 17000);
  assert.equal(sum.free, 16000);
  // Income from another cycle is ignored.
  assert.equal(summary({ ...s, incomes: [{ id: 'i', date: '2026-10-10', label: 'x', amount: 2000 }] }, '2026-11-18')!.money, 15000);
});

test('negative free money gives zero safe numbers', () => {
  const s = report(base(), '2026-11-10', [['Fees', 16000, 'fees']]);
  const sum = summary(s, '2026-11-18')!;
  assert.equal(sum.free, -1000);
  assert.equal(sum.safeToday, 0);
  assert.equal(sum.tomorrow, 0);
});

test('the last day of a cycle has no tomorrow, and day 1 has no pace', () => {
  assert.equal(summary(base(), '2026-11-30')!.tomorrow, null);
  assert.equal(summary(base(), '2026-11-01')!.pace, null);
});

test('budget status thresholds', () => {
  assert.equal(statusOf(799, 1000), 'ok');
  assert.equal(statusOf(800, 1000), 'near');
  assert.equal(statusOf(1000, 1000), 'near');
  assert.equal(statusOf(1001, 1000), 'over');
  assert.equal(statusOf(500, null), 'none');
});

test('budgets sort over, near, then by use; to-watch shows at most 3', () => {
  let s = base();
  // Budgets from 15,000: canteen 5,250, transport 3,000, books 1,500, load 1,200, outings 1,800, fees 750.
  s = report(s, '2026-11-10', [['Canteen', 5300, 'canteen'], ['Bus', 2500, 'transport'], ['Copy', 100, 'books'], ['Load', 1100, 'load']]);
  const rows = budgets(s, '2026-11-18');
  assert.deepEqual(rows.slice(0, 4).map(r => [r.category.id, r.status]), [['canteen', 'over'], ['load', 'near'], ['transport', 'near'], ['books', 'ok']]);
  assert.equal(rows[0].left, -50);
  assert.equal(rows.at(-1)!.category.id, 'other'); // no budget → last
  const watch = toWatch(s, '2026-11-18');
  assert.deepEqual(watch.map(r => r.category.id), ['canteen', 'load', 'transport']);
});

test('streak counts from yesterday when today has no report, and resets on a gap', () => {
  let s = base();
  for (const d of ['2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17']) s = report(s, d, []);
  assert.equal(streak(s, '2026-11-18'), 4);
  s = report(s, '2026-11-18', [['Chai', 60, 'canteen']]);
  assert.equal(streak(s, '2026-11-18'), 5);
  assert.equal(streak(s, '2026-11-20'), 0);
  assert.deepEqual(missedDays(s, '2026-11-20'), ['2026-11-19']);
});

test('week bars run Monday to Sunday', () => {
  const s = report(report(base(), '2026-11-16', [['Chai', 60, 'canteen']]), '2026-11-18', [['Bus', 50, 'transport']]);
  const w = week(s, '2026-11-18');
  assert.equal(w.start, '2026-11-16');
  assert.deepEqual(w.days.map(d => d.total), [60, 0, 50, 0, 0, 0, 0]);
  assert.deepEqual(w.days.map(d => d.isToday), [false, false, true, false, false, false, false]);
  assert.equal(w.days[3].future, true);
  assert.equal(w.total, 110);
  assert.equal(week(s, '2026-11-18', -1).start, '2026-11-09');
});

test('goal ETA', () => {
  const goal = { id: 'g', name: 'Laptop', icon: 'laptop' as const, target: 60000, monthly: 4200, active: true, createdAt: 0 };
  assert.deepEqual(goalEta(goal, 18500, '2026-11-18'), { remaining: 41500, month: 'September', done: false });
  assert.equal(goalEta(goal, 0, '2026-11-18').month, 'February 2028'); // 15 months away shows the year
  assert.equal(etaLine(goal, 18500, '2026-11-18'), 'Rs 4,200 a month gets you there by September');
  assert.equal(etaLine({ ...goal, monthly: null }, 18500, '2026-11-18'), 'Rs 41,500 to go');
  assert.equal(goalEta(goal, 60000, '2026-11-18').done, true);
});

test('ledger totals, partial returns and settling', () => {
  let s = base();
  s = addPerson(addPerson(s, { id: 'ali', name: 'Ali' }), { id: 'sara', name: 'Sara' });
  s = addEntry(s, { id: 'e1', person: 'ali', kind: 'credit', amount: 1500, note: 'canteen', date: '2026-11-12', due: '2026-11-20', returns: [], createdAt: 1 });
  s = addEntry(s, { id: 'e2', person: 'sara', kind: 'debit', amount: 800, note: 'rickshaw', date: '2026-11-13', returns: [], createdAt: 2 });
  let t = ledgerTotals(s);
  assert.deepEqual([t.credit, t.debit], [1500, 800]);
  assert.equal(t.rows.find(r => r.person.id === 'ali')!.net, 1500);
  assert.equal(t.rows.find(r => r.person.id === 'sara')!.net, -800);
  s = addReturn(s, 'ali', 'credit', 500, '2026-11-14', id);
  t = ledgerTotals(s);
  assert.equal(t.credit, 1000);
  assert.equal(t.rows.find(r => r.person.id === 'ali')!.returned, 500);
  assert.throws(() => addReturn(s, 'ali', 'credit', 1001, '2026-11-15', id), /Only Rs 1,000/);
  s = addReturn(s, 'sara', 'debit', 800, '2026-11-15', id);
  t = ledgerTotals(s);
  assert.equal(t.debit, 0);
  assert.equal(t.rows[t.rows.length - 1].person.id, 'sara'); // settled people last
});

test('Debit and Credit never change spending numbers', () => {
  const before = base();
  let after = addPerson(before, { id: 'ali', name: 'Ali' });
  after = addEntry(after, { id: 'e1', person: 'ali', kind: 'credit', amount: 5000, note: '', date: '2026-11-12', returns: [], createdAt: 1 });
  after = addEntry(after, { id: 'e2', person: 'ali', kind: 'debit', amount: 700, note: '', date: '2026-11-12', returns: [], createdAt: 1 });
  assert.deepEqual(summary(after, '2026-11-18'), summary(before, '2026-11-18'));
  assert.deepEqual(budgets(after, '2026-11-18'), budgets(before, '2026-11-18'));
  assert.deepEqual(week(after, '2026-11-18'), week(before, '2026-11-18'));
  assert.equal(streak(after, '2026-11-18'), streak(before, '2026-11-18'));
});

test('last cycle result for the new-month card', () => {
  const s = report(base(), '2026-10-05', [['Canteen', 12000, 'canteen']]);
  assert.deepEqual(lastCycle(s, '2026-11-02'), { start: '2026-10-01', left: 3000 });
  assert.equal(lastCycle(base({ ...monthly, startedOn: '2026-11-01' }), '2026-11-02'), null);
});

test('last 3 days lists spending and income per day, newest first, without Debit / Credit', () => {
  let s = report(base(), '2026-11-18', [['Chai', 60, 'canteen'], ['Bus', 50, 'transport']]);
  s = { ...s, incomes: [{ id: 'i', date: '2026-11-16', label: 'Eid', amount: 2000 }] };
  s = addEntry(addPerson(s, { id: 'ali', name: 'Ali' }), { id: 'e1', person: 'ali', kind: 'credit', amount: 900, note: '', date: '2026-11-17', returns: [], createdAt: 1 });
  const days = lastDays(s, '2026-11-18');
  assert.deepEqual(days.map(d => [d.date, d.spent, d.count]), [['2026-11-18', 110, 2], ['2026-11-17', 0, 0], ['2026-11-16', 0, 1]]);
  assert.equal(days[0].entries[0].kind === 'expense' && days[0].entries[0].category?.id, 'canteen');
  assert.equal(days[2].entries[0].kind, 'income');
});
