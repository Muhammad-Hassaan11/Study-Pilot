import { addDays, addMonths, daysBetween, monthName, weekStart, weekday } from './format.ts';
import { goalSaved, remaining, type Category, type Goal, type HisaabStore, type LedgerEntry, type Person, type Plan, type Setup } from './model.ts';

// Largest multiple of 5 that is not above x, so safe numbers never suggest spending money that isn't there.
export const floor5 = (x: number) => Math.floor(x / 5) * 5;

export type Cycle = { start: string; end: string; days: number; dayIndex: number; daysLeft: number; nextPayday: string };

// The plan in force today: a pending change applies from its start date.
export const planOn = (setup: Setup, today: string): Plan & { from?: string } =>
  setup.pending && daysBetween(setup.pending.from, today) >= 0 ? setup.pending : setup;

export function cycleOf(setup: Setup, today: string): Cycle {
  const plan = planOn(setup, today);
  let start: string, next: string;
  if (plan.frequency === 'weekly') {
    start = addDays(today, -((weekday(today) - plan.payday + 7) % 7));
    next = addDays(start, 7);
  } else {
    const thisMonth = `${today.slice(0, 8)}${String(plan.payday).padStart(2, '0')}`;
    start = daysBetween(thisMonth, today) >= 0 ? thisMonth : addMonths(thisMonth, -1, plan.payday);
    next = addMonths(start, 1, plan.payday);
  }
  // The first cycle after a plan change starts on the change date; the first cycle ever starts at setup.
  for (const floor of [plan.from, setup.startedOn]) if (floor && daysBetween(start, floor) > 0 && daysBetween(floor, today) >= 0) start = floor;
  const end = addDays(next, -1), days = daysBetween(start, end) + 1, dayIndex = daysBetween(start, today) + 1;
  return { start, end, days, dayIndex, daysLeft: days - dayIndex + 1, nextPayday: next };
}

const inRange = (date: string, from: string, to: string) => date >= from && date <= to;

export type Summary = {
  cycle: Cycle; money: number; allowance: number; spent: number; setAside: number; free: number; freeAtStart: number;
  safeToday: number; remainingToday: number; spentToday: number; tomorrow: number | null; pace: number | null; gaugePct: number;
};

export function summary(store: HisaabStore, today: string): Summary | null {
  if (!store.setup) return null;
  const cycle = cycleOf(store.setup, today), { start, end } = cycle;
  const allowance = planOn(store.setup, today).allowance;
  const opening = start === store.setup.startedOn && store.setup.opening !== undefined ? store.setup.opening : allowance;
  const money = opening + store.incomes.reduce((s, i) => inRange(i.date, start, end) ? s + i.amount : s, 0);
  let spent = 0, spentToday = 0, setAside = 0, roundToday = 0;
  for (const e of store.expenses) if (inRange(e.date, start, end)) { spent += e.amount; if (e.date === today) spentToday += e.amount; }
  for (const m of store.goalMoves) if (inRange(m.date, start, end)) { setAside += m.amount; if (m.date === today && m.kind === 'roundup') roundToday += m.amount; }
  const free = money - spent - setAside, freeAtStart = free + spentToday + roundToday;
  const safeToday = floor5(Math.max(0, freeAtStart) / cycle.daysLeft);
  return {
    cycle, money, allowance, spent, setAside, free, freeAtStart, safeToday, spentToday,
    remainingToday: Math.max(0, safeToday - spentToday),
    tomorrow: cycle.daysLeft > 1 ? floor5(Math.max(0, free) / (cycle.daysLeft - 1)) : null,
    pace: cycle.dayIndex > 1 ? Math.floor(money * (cycle.dayIndex - 1) / cycle.days) - (spent - spentToday) : null,
    gaugePct: money > 0 ? Math.min(999, Math.round(spent / money * 100)) : 0,
  };
}

// The share of free money still in the gullak (0–1), for the liquid level.
export const fillLevel = (s: Summary) => s.money > 0 ? Math.max(0, Math.min(1, s.free / s.money)) : 0;

export type BudgetStatus = 'none' | 'ok' | 'near' | 'over';
export type BudgetRow = { category: Category; spent: number; budget: number | null; left: number; pct: number; status: BudgetStatus };

export function statusOf(spent: number, budget: number | null): BudgetStatus {
  if (!budget) return 'none';
  const pct = spent / budget;
  return pct > 1 ? 'over' : pct >= 0.8 ? 'near' : 'ok';
}

const ORDER: Record<BudgetStatus, number> = { over: 0, near: 1, ok: 2, none: 3 };

export function budgets(store: HisaabStore, today: string): BudgetRow[] {
  if (!store.setup) return [];
  const { start, end } = cycleOf(store.setup, today);
  const spentBy = new Map<string, number>();
  for (const e of store.expenses) if (inRange(e.date, start, end)) spentBy.set(e.category, (spentBy.get(e.category) ?? 0) + e.amount);
  return store.categories.filter(c => !c.hidden).map(category => {
    const spent = spentBy.get(category.id) ?? 0, budget = category.budget;
    return { category, spent, budget, left: budget ? budget - spent : 0, pct: budget ? spent / budget : 0, status: statusOf(spent, budget) };
  }).sort((a, b) => ORDER[a.status] - ORDER[b.status] || b.pct - a.pct || b.spent - a.spent);
}

export const toWatch = (store: HisaabStore, today: string) =>
  budgets(store, today).filter(r => r.budget).sort((a, b) => b.pct - a.pct || b.spent - a.spent).slice(0, 3);

export const budgetTotal = (store: HisaabStore) => store.categories.reduce((s, c) => s + (c.budget ?? 0), 0);

export function streak(store: HisaabStore, today: string) {
  let date = store.reports[today] ? today : addDays(today, -1), count = 0;
  while (store.reports[date]) { count++; date = addDays(date, -1); }
  return count;
}

// Dates in the last 6 days (not today) without a report, newest first. Only counts days since setup.
export function missedDays(store: HisaabStore, today: string) {
  if (!store.setup) return [];
  return Array.from({ length: 6 }, (_, i) => addDays(today, -i - 1)).filter(d => d >= store.setup!.startedOn && !store.reports[d]);
}

export type WeekDay = { date: string; total: number; isToday: boolean; future: boolean };
export function week(store: HisaabStore, today: string, offset = 0) {
  const monday = addDays(weekStart(today), offset * 7);
  const totals = new Map<string, number>();
  for (const e of store.expenses) totals.set(e.date, (totals.get(e.date) ?? 0) + e.amount);
  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    return { date, total: totals.get(date) ?? 0, isToday: date === today, future: date > today };
  });
  const byCategory = new Map<string, number>();
  for (const e of store.expenses) if (inRange(e.date, monday, addDays(monday, 6))) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
  const top = [...byCategory].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, total]) => ({ category: store.categories.find(c => c.id === id), total }));
  return { start: monday, end: addDays(monday, 6), days, total: days.reduce((s, d) => s + d.total, 0), top };
}

export function goalEta(goal: Goal, saved: number, today: string): { remaining: number; month: string | null; done: boolean } {
  const left = Math.max(0, goal.target - saved);
  if (!left) return { remaining: 0, month: null, done: true };
  if (!goal.monthly) return { remaining: left, month: null, done: false };
  const months = Math.ceil(left / goal.monthly), when = addMonths(today, months, 1);
  return { remaining: left, month: months >= 12 ? `${monthName(when)} ${when.slice(0, 4)}` : monthName(when), done: false };
}

export function etaLine(goal: Goal, saved: number, today: string) {
  const eta = goalEta(goal, saved, today);
  if (eta.done) return 'Goal reached! 🎉';
  if (eta.month) return `Rs ${goal.monthly!.toLocaleString('en-US')} a month gets you there by ${eta.month}`;
  return `Rs ${eta.remaining.toLocaleString('en-US')} to go`;
}

export const activeGoal = (store: HisaabStore) => store.goals.find(g => g.active && !g.doneAt) ?? null;
export const savedIn = goalSaved;

export type PersonRow = { person: Person; net: number; credit: number; debit: number; open: LedgerEntry[]; latest: LedgerEntry | null; due: string | null; returned: number; total: number; lastActivity: string };

export function ledgerTotals(store: HisaabStore) {
  let credit = 0, debit = 0;
  const rows: PersonRow[] = store.people.map(person => {
    const entries = store.ledger.filter(e => e.person === person.id);
    const open = entries.filter(e => remaining(e) > 0);
    const c = open.filter(e => e.kind === 'credit').reduce((s, e) => s + remaining(e), 0);
    const d = open.filter(e => e.kind === 'debit').reduce((s, e) => s + remaining(e), 0);
    credit += c; debit += d;
    const latest = [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)[0] ?? null;
    const due = open.map(e => e.due).filter((x): x is string => !!x).sort()[0] ?? null;
    const activity = entries.flatMap(e => [e.date, ...e.returns.map(r => r.date)]).sort().pop() ?? '';
    return { person, net: c - d, credit: c, debit: d, open, latest, due, returned: open.reduce((s, e) => s + e.amount - remaining(e), 0), total: open.reduce((s, e) => s + e.amount, 0), lastActivity: activity };
  });
  rows.sort((a, b) => Number(!a.open.length) - Number(!b.open.length) || b.lastActivity.localeCompare(a.lastActivity));
  return { credit, debit, rows };
}

// The timeline for one person, newest first: entries and returns.
export function timeline(store: HisaabStore, person: string) {
  const items = store.ledger.filter(e => e.person === person).flatMap(e => [
    { id: e.id, kind: e.kind, type: 'entry' as const, amount: e.amount, date: e.date, note: e.note, due: e.due, at: e.createdAt },
    ...e.returns.map(r => ({ id: r.id, kind: e.kind, type: 'return' as const, amount: r.amount, date: r.date, note: e.note, due: undefined, at: e.createdAt + 1 })),
  ]);
  return items.sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
}

// Last cycle's result, for the "New month" card.
export function lastCycle(store: HisaabStore, today: string) {
  if (!store.setup) return null;
  const now = cycleOf(store.setup, today);
  const prevDay = addDays(now.start, -1);
  if (prevDay < store.setup.startedOn) return null;
  const s = summary(store, prevDay);
  return s ? { start: s.cycle.start, left: s.free } : null;
}

// Frequent items from the last 14 days, for quick add chips.
export function frequentItems(store: HisaabStore, today: string, limit = 4) {
  const from = addDays(today, -14), counts = new Map<string, { label: string; amounts: number[]; category: string }>();
  for (const e of store.expenses) if (e.date >= from && e.date < today) {
    const key = e.label.toLowerCase(), item = counts.get(key) ?? { label: e.label, amounts: [], category: e.category };
    item.amounts.push(e.amount); counts.set(key, item);
  }
  return [...counts.values()].sort((a, b) => b.amounts.length - a.amounts.length).slice(0, limit).map(i => {
    const sorted = [...i.amounts].sort((a, b) => a - b);
    return { label: i.label, amount: sorted[Math.floor(sorted.length / 2)], category: i.category };
  });
}

// Home's "Last 3 days": spending and extra income per day, newest day first.
// Debit / Credit stays out, like everywhere else on the spending side.
export type DayLog = { date: string; spent: number; count: number; entries: ({ kind: 'expense'; category: Category | undefined } & { id: string; label: string; amount: number } | { kind: 'income'; id: string; label: string; amount: number })[] };
export function lastDays(store: HisaabStore, today: string, n = 3): DayLog[] {
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(today, -i);
    const expenses = store.expenses.filter(e => e.date === date).map(e => ({ kind: 'expense' as const, id: e.id, label: e.label, amount: e.amount, category: store.categories.find(c => c.id === e.category) }));
    const incomes = store.incomes.filter(x => x.date === date).map(x => ({ kind: 'income' as const, id: x.id, label: x.label, amount: x.amount }));
    const entries = [...expenses, ...incomes];
    return { date, spent: expenses.reduce((a, e) => a + e.amount, 0), count: entries.length, entries };
  });
}
