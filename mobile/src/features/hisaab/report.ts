import { addDays, addMonths, daysBetween, formatRs as rs, longDate, shortDate, weekStart, weekday } from './format.ts';
import type { Category, CategoryIcon, HisaabStore } from './model.ts';
import { cycleOf, planOn } from './stats.ts';

// Reports for a week, a pay month or any dates. Debit / Credit never counts here, like everywhere
// else on the spending side.

export type PeriodKind = 'week' | 'month' | 'last' | 'custom';
export type Period = { kind: PeriodKind; start: string; end: string; prevStart: string; title: string; label: string };
export const MAX_RANGE_DAYS = 366;

export function periodRange(kind: PeriodKind, store: HisaabStore, today: string, custom: { start: string; end: string }): Period {
  if (kind === 'week') {
    const start = weekStart(today);
    return { kind, start, end: addDays(start, 6), prevStart: addDays(start, -7), title: 'Weekly report', label: 'This week' };
  }
  if (kind === 'month' || kind === 'last') {
    const label = kind === 'last' ? 'Last month' : 'This month';
    // Without a plan yet, months are calendar months.
    if (!store.setup) {
      const first = `${today.slice(0, 8)}01`, start = kind === 'last' ? addMonths(first, -1, 1) : first;
      return { kind, start, end: addDays(addMonths(start, 1, 1), -1), prevStart: addMonths(start, -1, 1), title: 'Monthly report', label };
    }
    let c = cycleOf(store.setup, today);
    if (kind === 'last') c = cycleOf(store.setup, addDays(c.start, -1));
    const weekly = planOn(store.setup, c.start).frequency === 'weekly';
    return { kind, start: c.start, end: c.end, prevStart: cycleOf(store.setup, addDays(c.start, -1)).start, title: weekly ? 'Pay week report' : 'Monthly report', label };
  }
  const days = daysBetween(custom.start, custom.end) + 1;
  return { kind, start: custom.start, end: custom.end, prevStart: addDays(custom.start, -days), title: 'Custom report', label: 'Custom' };
}

// "1 Nov to 30 Nov 2026", or "3 Nov 2026" for one day.
export function rangeLabel(start: string, end: string) {
  const full = (d: string) => `${shortDate(d)} ${d.slice(0, 4)}`;
  if (start === end) return full(start);
  return start.slice(0, 4) === end.slice(0, 4) ? `${shortDate(start)} to ${full(end)}` : `${full(start)} to ${full(end)}`;
}

// 12% or 4.5% (one decimal under 10%).
export const pct = (x: number) => `${Math.round(Math.abs(x) * 100)}%`;
export function pctSmart(x: number) {
  const a = Math.abs(x) * 100;
  return `${a < 10 && a % 1 ? a.toFixed(1) : Math.round(a)}%`;
}

const inRange = (date: string, from: string, to: string) => date >= from && date <= to;
const sumOf = <T>(list: T[], f: (x: T) => number) => list.reduce((s, x) => s + f(x), 0);
const titleCase = (s: string) => s.replace(/\b([a-z])/g, m => m.toUpperCase());

// Allowance that arrived in the range: the opening balance on the setup day, then the allowance on each payday.
export function allowanceIn(store: HisaabStore, from: string, to: string) {
  const setup = store.setup;
  if (!setup) return 0;
  let total = 0;
  for (let d = from < setup.startedOn ? setup.startedOn : from; d <= to; d = addDays(d, 1)) {
    if (cycleOf(setup, d).start !== d) continue;
    total += d === setup.startedOn && setup.opening !== undefined ? setup.opening : planOn(setup, d).allowance;
  }
  return total;
}

function totals(store: HisaabStore, from: string, to: string) {
  const income = allowanceIn(store, from, to) + sumOf(store.incomes.filter(i => inRange(i.date, from, to)), i => i.amount);
  const spent = sumOf(store.expenses.filter(e => inRange(e.date, from, to)), e => e.amount);
  const saved = sumOf(store.goalMoves.filter(m => inRange(m.date, from, to)), m => m.amount);
  return { income, spent, saved, left: income - spent - saved };
}

export type ReportDay = { date: string; spent: number; future: boolean; reported: boolean };
export type ReportCategory = { category: Category; spent: number; count: number; share: number };
export type InsightTone = 'good' | 'warn' | 'info';
export type Insight = { tone: InsightTone; text: string; icon: 'chart' | 'calendar' | 'sparkle' | 'refresh' | 'target' | 'sun' | { category: CategoryIcon } };
export type ReportEntry = { id: string; date: string; kind: 'expense' | 'income' | 'saved' | 'allowance'; label: string; detail: string; amount: number };

export type PeriodReport = {
  start: string; end: string; days: number; elapsed: number;
  income: number; spent: number; saved: number; left: number;
  prev: { income: number; spent: number; saved: number; left: number; has: boolean; start: string; end: string };
  daily: ReportDay[]; byCategory: ReportCategory[]; avg: number; noSpend: number; reported: number;
  biggest: ReportDay | null; insights: Insight[]; entries: ReportEntry[];
};

export function buildReport(store: HisaabStore, start: string, end: string, today: string, prevStart = addDays(start, -(daysBetween(start, end) + 1))): PeriodReport {
  const days = daysBetween(start, end) + 1;
  const last = end < today ? end : today < start ? start : today;
  const elapsed = daysBetween(start, last) + 1;
  const now = totals(store, start, end);
  const expenses = store.expenses.filter(e => inRange(e.date, start, end));

  const byDay = new Map<string, number>();
  for (const e of expenses) byDay.set(e.date, (byDay.get(e.date) ?? 0) + e.amount);
  const daily: ReportDay[] = Array.from({ length: days }, (_, i) => {
    const date = addDays(start, i);
    return { date, spent: byDay.get(date) ?? 0, future: date > today, reported: !!store.reports[date] };
  });

  const byCategory = store.categories.map(category => {
    const list = expenses.filter(e => e.category === category.id);
    return { category, spent: sumOf(list, e => e.amount), count: list.length, share: 0 };
  }).filter(c => c.spent > 0).sort((a, b) => b.spent - a.spent).map(c => ({ ...c, share: now.spent ? c.spent / now.spent : 0 }));

  // The same number of days at the start of the period before, so a half-done month compares fairly.
  const prevEnd = addDays(prevStart, elapsed - 1);
  const prev = { ...totals(store, prevStart, prevEnd), has: !!store.setup && prevEnd >= store.setup.startedOn, start: prevStart, end: prevEnd };

  const past = daily.filter(d => !d.future);
  // A no spend day is one with an evening report and nothing spent.
  const noSpend = past.filter(d => d.spent === 0 && d.reported).length;
  const reported = past.filter(d => d.reported).length;
  const biggest = past.reduce<ReportDay | null>((b, d) => d.spent > (b ? b.spent : 0) ? d : b, null);
  const avg = now.spent / Math.max(1, elapsed);

  const groups = new Map<string, { label: string; count: number; total: number }>();
  for (const e of expenses) {
    const key = e.label.trim().toLowerCase();
    const g = groups.get(key) ?? { label: e.label.trim(), count: 0, total: 0 };
    g.count++; g.total += e.amount; groups.set(key, g);
  }
  const repeat = [...groups.values()].sort((a, b) => b.count - a.count || b.total - a.total)[0];
  const weekend = past.filter(d => [0, 6].includes(weekday(d.date))), weekdays = past.filter(d => ![0, 6].includes(weekday(d.date)));
  const weekendAvg = weekend.length ? sumOf(weekend, d => d.spent) / weekend.length : 0;
  const weekdayAvg = weekdays.length ? sumOf(weekdays, d => d.spent) / weekdays.length : 0;

  const insights: Insight[] = [];
  const top = byCategory[0];
  if (top) insights.push({ tone: 'info', icon: { category: top.category.icon }, text: `${top.category.name} led your spending at ${pct(top.share)} (${rs(top.spent)}).` });
  if (prev.has && prev.spent > 0 && now.spent > 0) {
    const ch = (now.spent - prev.spent) / prev.spent;
    if (Math.abs(ch) >= 0.02) insights.push({ tone: ch < 0 ? 'good' : 'warn', icon: 'chart', text: `You spent ${pctSmart(ch)} ${ch < 0 ? 'less' : 'more'} than the same days last period.` });
  }
  if (biggest && elapsed > 1) insights.push({ tone: 'info', icon: 'calendar', text: `Biggest day was ${longDate(biggest.date)} at ${rs(biggest.spent)}.` });
  if (noSpend > 0) insights.push({ tone: 'good', icon: 'sparkle', text: `${noSpend} no spend day${noSpend > 1 ? 's' : ''}. Each one quietly adds up.` });
  if (repeat && repeat.count >= 3) insights.push({ tone: 'info', icon: 'refresh', text: `${titleCase(repeat.label)} showed up ${repeat.count} times and cost ${rs(repeat.total)} in total.` });
  if (now.income > 0 && now.saved > 0) insights.push({ tone: now.saved / now.income >= 0.15 ? 'good' : 'info', icon: 'target', text: `You saved ${pct(now.saved / now.income)} of what came in.` });
  if (weekend.length && weekdays.length >= 2 && weekendAvg > weekdayAvg * 1.25) insights.push({ tone: 'info', icon: 'sun', text: `Weekends cost ${pctSmart(weekendAvg / Math.max(1, weekdayAvg) - 1)} more per day than weekdays.` });

  const catName = (id: string) => store.categories.find(c => c.id === id)?.name ?? 'Other';
  const goalName = (id: string) => store.goals.find(g => g.id === id)?.name ?? 'a goal';
  const paydays: ReportEntry[] = [];
  if (store.setup) for (let d = start < store.setup.startedOn ? store.setup.startedOn : start; d <= end && d <= today; d = addDays(d, 1)) {
    const amount = allowanceIn(store, d, d);
    if (amount) paydays.push({ id: `pay-${d}`, date: d, kind: 'allowance', label: d === store.setup.startedOn ? 'Money at the start' : 'Pocket money', detail: 'Allowance', amount });
  }
  const entries: ReportEntry[] = [
    ...expenses.map(e => ({ id: e.id, date: e.date, kind: 'expense' as const, label: e.label, detail: catName(e.category), amount: e.amount })),
    ...store.incomes.filter(i => inRange(i.date, start, end)).map(i => ({ id: i.id, date: i.date, kind: 'income' as const, label: i.label, detail: 'Money in', amount: i.amount })),
    ...store.goalMoves.filter(m => inRange(m.date, start, end)).map(m => ({ id: m.id, date: m.date, kind: 'saved' as const, label: m.kind === 'roundup' ? 'Round up' : m.kind === 'leftover' ? 'Left over moved' : 'Added to goal', detail: goalName(m.goal), amount: m.amount })),
    ...paydays,
  ].sort((a, b) => b.date.localeCompare(a.date));

  return { start, end, days, elapsed, ...now, prev, daily, byCategory, avg, noSpend, reported, biggest, insights, entries };
}

// Change against the same days before: null when there's nothing to compare.
export function change(value: number, before: number, has: boolean) {
  return has && before ? (value - before) / before : null;
}
