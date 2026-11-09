import test from 'node:test';
import assert from 'node:assert/strict';
import { allowanceIn, buildReport, change, pctSmart, periodRange, rangeLabel } from '../src/features/hisaab/report.ts';
import { MiniPDF, pdfName, pdfSafe, reportPdf } from '../src/features/hisaab/pdf.ts';
import { addEntry, addPerson, defaultCategories, emptyHisaab, saveReport, type HisaabStore, type Setup } from '../src/features/hisaab/model.ts';

const monthly: Setup = { allowance: 15000, frequency: 'monthly', payday: 1, startedOn: '2026-10-01' };
const base = (setup: Setup = monthly): HisaabStore => ({ ...emptyHisaab('u'), setup, categories: defaultCategories(15000) });
let n = 0;
const report = (s: HisaabStore, date: string, items: [string, number, string][]) =>
  saveReport(s, date, items.map(([label, amount, category]) => ({ id: `id${++n}`, label, amount, category })), { savedAt: 1, safeAtStart: 500, nothing: !items.length, roundUp: null });
const none = { start: '2026-11-01', end: '2026-11-01' };

test('periods: this week, this pay month, last pay month and custom', () => {
  const s = base({ ...monthly, payday: 5 });
  assert.deepEqual(periodRange('week', s, '2026-11-18', none), { kind: 'week', start: '2026-11-16', end: '2026-11-22', prevStart: '2026-11-09', title: 'Weekly report', label: 'This week' });
  const month = periodRange('month', s, '2026-11-18', none);
  assert.deepEqual([month.start, month.end, month.prevStart], ['2026-11-05', '2026-12-04', '2026-10-05']);
  const last = periodRange('last', s, '2026-11-18', none);
  assert.deepEqual([last.start, last.end, last.label], ['2026-10-05', '2026-11-04', 'Last month']);
  const custom = periodRange('custom', s, '2026-11-18', { start: '2026-11-10', end: '2026-11-16' });
  assert.deepEqual([custom.start, custom.end, custom.prevStart], ['2026-11-10', '2026-11-16', '2026-11-03']);
});

test('range labels', () => {
  assert.equal(rangeLabel('2026-11-01', '2026-11-30'), '1 Nov to 30 Nov 2026');
  assert.equal(rangeLabel('2026-12-20', '2027-01-05'), '20 Dec 2026 to 5 Jan 2027');
  assert.equal(rangeLabel('2026-11-03', '2026-11-03'), '3 Nov 2026');
  assert.equal(pctSmart(-0.045), '4.5%');
  assert.equal(pctSmart(0.236), '24%');
});

test('allowance arrives on paydays, with the opening balance on the setup day', () => {
  const s = base({ ...monthly, startedOn: '2026-10-18', opening: 5200 });
  assert.equal(allowanceIn(s, '2026-10-01', '2026-10-31'), 5200);
  assert.equal(allowanceIn(s, '2026-10-01', '2026-11-30'), 20200);
  assert.equal(allowanceIn(s, '2026-11-02', '2026-11-30'), 0);
});

test('a month report: totals, days so far, categories and the same days before', () => {
  let s = base();
  s = report(s, '2026-10-02', [['Chai', 100, 'canteen']]);
  s = report(s, '2026-11-01', [['Samosa', 120, 'canteen'], ['Rickshaw', 150, 'transport']]);
  s = report(s, '2026-11-02', []);
  s = report(s, '2026-11-03', [['Zinger', 400, 'canteen']]);
  s = { ...s, incomes: [{ id: 'i', date: '2026-11-02', label: 'Eid', amount: 2000 }], goals: [{ id: 'g', name: 'Laptop', icon: 'laptop', target: 60000, monthly: null, active: true, createdAt: 0 }], goalMoves: [{ id: 'm', goal: 'g', amount: 2550, date: '2026-11-03', kind: 'manual' }] };
  const p = periodRange('month', s, '2026-11-03', none);
  const r = buildReport(s, p.start, p.end, '2026-11-03', p.prevStart);
  assert.deepEqual([r.days, r.elapsed], [30, 3]);
  assert.deepEqual([r.income, r.spent, r.saved, r.left], [17000, 670, 2550, 13780]);
  assert.equal(r.daily.length, 30);
  assert.equal(r.daily[3].future, true);
  assert.deepEqual(r.byCategory.map(c => [c.category.id, c.spent]), [['canteen', 520], ['transport', 150]]);
  // 1–3 Oct: the October allowance and one chai.
  assert.deepEqual([r.prev.start, r.prev.end, r.prev.income, r.prev.spent, r.prev.has], ['2026-10-01', '2026-10-03', 15000, 100, true]);
  assert.equal(r.noSpend, 1);
  assert.equal(r.reported, 3);
  assert.equal(Math.round(r.avg), 223);
  assert.equal(r.biggest?.date, '2026-11-03');
  assert.ok(r.insights.some(i => i.text === 'Canteen led your spending at 78% (Rs 520).'));
  assert.ok(r.insights.some(i => i.text === 'You saved 15% of what came in.' && i.tone === 'good'));
  assert.ok(r.insights.some(i => i.text === 'You spent 570% more than the same days last period.' && i.tone === 'warn'));
  // Every entry: newest first, with pocket money and the goal move.
  assert.deepEqual(r.entries.map(e => e.kind), ['expense', 'saved', 'income', 'expense', 'expense', 'allowance']);
});

test('nothing to compare before setup, and changes', () => {
  const s = base({ ...monthly, startedOn: '2026-11-01' });
  const p = periodRange('month', s, '2026-11-03', none);
  assert.equal(buildReport(s, p.start, p.end, '2026-11-03', p.prevStart).prev.has, false);
  assert.equal(change(110, 100, true), 0.1);
  assert.equal(change(110, 0, true), null);
  assert.equal(change(110, 100, false), null);
});

test('Debit / Credit never shows in reports', () => {
  const before = report(base(), '2026-11-02', [['Chai', 60, 'canteen']]);
  let after = addPerson(before, { id: 'ali', name: 'Ali' });
  after = addEntry(after, { id: 'e1', person: 'ali', kind: 'credit', amount: 5000, note: '', date: '2026-11-02', returns: [], createdAt: 1 });
  after = addEntry(after, { id: 'e2', person: 'ali', kind: 'debit', amount: 700, note: '', date: '2026-11-02', returns: [], createdAt: 1 });
  assert.deepEqual(buildReport(after, '2026-11-01', '2026-11-30', '2026-11-03'), buildReport(before, '2026-11-01', '2026-11-30', '2026-11-03'));
});

test('the PDF is a valid file with every section, and long periods run to more pages', () => {
  let s = base();
  for (let d = 1; d <= 30; d++) s = report(s, `2026-11-${String(d).padStart(2, '0')}`, [['Chai', 60, 'canteen'], ['Rickshaw (uni)', 150, 'transport'], ['Photocopies', 40, 'books']]);
  const p = periodRange('month', s, '2026-11-30', none);
  const r = buildReport(s, p.start, p.end, '2026-11-30', p.prevStart);
  const bytes = reportPdf(s, r, { period: p, range: rangeLabel(p.start, p.end), name: 'Hassaan' }, '2026-11-30');
  const text = new TextDecoder('latin1').decode(bytes);
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  for (const part of ['Monthly report', 'Where the money went', 'Day to day spending', 'Every entry', 'Evening reports', 'Rickshaw \\(uni\\)']) assert.ok(text.includes(part), part);
  const pages = Number(/\/Count (\d+)/.exec(text)![1]);
  assert.ok(pages >= 3);
  assert.ok(text.includes(`Page ${pages} of ${pages}`));
  // The xref offset points at the xref table.
  const xref = Number(/startxref\n(\d+)/.exec(text)![1]);
  assert.equal(text.slice(xref, xref + 4), 'xref');
  assert.equal(pdfName(p), 'Hisaab_Monthly_report_2026-11-01_to_2026-11-30.pdf');
});

test('PDF text drops characters Helvetica cannot show and shortens to fit', () => {
  assert.equal(pdfSafe('Chai ☕ − 60\nRs'), 'Chai - 60 Rs');
  const pdf = new MiniPDF();
  pdf.text('A very long item name that will not fit', 0, 10, { max: 60 });
  assert.match(pdf.ops.at(-1)!, /\.\.\.\) Tj/);
});
