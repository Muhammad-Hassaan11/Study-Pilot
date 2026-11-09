import { addDays, daysBetween, isDate } from './format.ts';

export type Frequency = 'monthly' | 'weekly';
export type CategoryIcon = 'burger' | 'rickshaw' | 'books' | 'phone' | 'popcorn' | 'cap' | 'dots' | 'letter';
export type GoalIcon = 'piggy' | 'laptop' | 'phone' | 'bike' | 'plane' | 'gift' | 'book' | 'star';
export const GOAL_ICONS: GoalIcon[] = ['piggy', 'laptop', 'phone', 'bike', 'plane', 'gift', 'book', 'star'];

// payday is a day of the month (1–28) for monthly allowances, or a weekday (0 = Sunday) for weekly ones.
export type Plan = { allowance: number; frequency: Frequency; payday: number };
// opening = money left on the setup day, used instead of the allowance for the first (partial) cycle.
export type Setup = Plan & { startedOn: string; opening?: number; pending?: Plan & { from: string } };
export type Category = { id: string; name: string; icon: CategoryIcon; budget: number | null; hidden: boolean; builtin: boolean };
export type Expense = { id: string; date: string; label: string; amount: number; category: string };
export type Report = { date: string; savedAt: number; safeAtStart: number; total: number; nothing: boolean; roundUp: number };
export type Income = { id: string; date: string; label: string; amount: number };
export type Goal = { id: string; name: string; icon: GoalIcon; target: number; monthly: number | null; active: boolean; createdAt: number; doneAt?: number };
export type GoalMoveKind = 'manual' | 'roundup' | 'leftover';
export type GoalMove = { id: string; goal: string; amount: number; date: string; kind: GoalMoveKind };
export type Person = { id: string; name: string };
export type LedgerKind = 'credit' | 'debit';
export type Return = { id: string; amount: number; date: string };
export type LedgerEntry = { id: string; person: string; kind: LedgerKind; amount: number; note: string; date: string; due?: string; returns: Return[]; createdAt: number };
export type Settings = { reminder: { on: boolean; time: string }; roundUp: { on: boolean; step: 10 | 50 | 100 }; learned: Record<string, string> };

export type HisaabStore = {
  version: 1;
  owner: string;
  setup: Setup | null;
  categories: Category[];
  expenses: Expense[];
  reports: Record<string, Report>;
  incomes: Income[];
  goals: Goal[];
  goalMoves: GoalMove[];
  people: Person[];
  ledger: LedgerEntry[];
  settings: Settings;
  seenCycle?: string;
};

export const MAX_AMOUNT = 1000000;
export const MAX_GOAL = 10000000;
export const MAX_ITEMS = 30;
export const MAX_LEARNED = 200;
export const MAX_GOALS = 5;
export const MAX_CATEGORIES = 12;
export const MAX_PEOPLE = 100;
export const MAX_OPEN_ENTRIES = 500;
export const EDIT_DAYS = 6;

// Suggested share of the allowance for each default category (spec §6.10).
export const DEFAULT_CATEGORIES: (Category & { share: number })[] = [
  { id: 'canteen', name: 'Canteen', icon: 'burger', budget: null, hidden: false, builtin: true, share: 0.35 },
  { id: 'transport', name: 'Transport', icon: 'rickshaw', budget: null, hidden: false, builtin: true, share: 0.2 },
  { id: 'books', name: 'Books & prints', icon: 'books', budget: null, hidden: false, builtin: true, share: 0.1 },
  { id: 'load', name: 'Mobile load', icon: 'phone', budget: null, hidden: false, builtin: true, share: 0.08 },
  { id: 'outings', name: 'Outings', icon: 'popcorn', budget: null, hidden: false, builtin: true, share: 0.12 },
  { id: 'fees', name: 'Fees', icon: 'cap', budget: null, hidden: false, builtin: true, share: 0.05 },
  { id: 'other', name: 'Other', icon: 'dots', budget: null, hidden: false, builtin: true, share: 0 },
];
// Short names used on category chips ("Books", "Load").
export const SHORT_NAME: Record<string, string> = { books: 'Books', load: 'Load' };

export const suggestedBudget = (allowance: number, share: number) => share ? Math.floor(allowance * share / 50) * 50 : null;
export const defaultCategories = (allowance = 0): Category[] => DEFAULT_CATEGORIES.map(({ share, ...c }) => ({ ...c, budget: suggestedBudget(allowance, share) }));

export const emptyHisaab = (owner: string): HisaabStore => ({
  version: 1, owner, setup: null, categories: defaultCategories(), expenses: [], reports: {}, incomes: [], goals: [], goalMoves: [], people: [], ledger: [],
  settings: { reminder: { on: true, time: '21:00' }, roundUp: { on: false, step: 10 }, learned: {} },
});

// ---------- reading and writing ----------

const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max = 80) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const amount = (v: unknown, max = MAX_AMOUNT) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max ? v : null;
const list = <T>(v: unknown, read: (x: Record<string, unknown>) => T | null) => Array.isArray(v) ? v.flatMap(x => { const r = obj(x) ? read(x) : null; return r ? [r] : []; }) : [];

function plan(v: Record<string, unknown>): Plan | null {
  const allowance = amount(v.allowance), frequency = v.frequency === 'weekly' ? 'weekly' : v.frequency === 'monthly' ? 'monthly' : null;
  const payday = typeof v.payday === 'number' && Number.isInteger(v.payday) ? v.payday : -1;
  if (!allowance || !frequency) return null;
  if (frequency === 'monthly' ? payday < 1 || payday > 28 : payday < 0 || payday > 6) return null;
  return { allowance, frequency, payday };
}

// Returns null when the document is from a newer app version, so it is never overwritten.
export function normaliseHisaab(raw: unknown, owner: string): HisaabStore | null {
  const base = emptyHisaab(owner);
  if (!obj(raw)) return base;
  if (raw.version !== 1) return null;
  const s = obj(raw.setup) ? raw.setup : null, p = s && plan(s);
  const pending = s && obj(s.pending) ? plan(s.pending) : null;
  const setup: Setup | null = p && isDate(s!.startedOn) ? { ...p, startedOn: s!.startedOn as string, ...(typeof s!.opening === 'number' && Number.isInteger(s!.opening) && s!.opening >= 0 && s!.opening <= MAX_AMOUNT ? { opening: s!.opening } : {}), ...(pending && isDate((s!.pending as Record<string, unknown>).from) ? { pending: { ...pending, from: (s!.pending as Record<string, unknown>).from as string } } : {}) } : null;
  const icons: CategoryIcon[] = ['burger', 'rickshaw', 'books', 'phone', 'popcorn', 'cap', 'dots', 'letter'];
  const categories = list<Category>(raw.categories, c => str(c.id) && str(c.name, 30) ? { id: str(c.id), name: str(c.name, 30), icon: icons.includes(c.icon as CategoryIcon) ? c.icon as CategoryIcon : 'letter', budget: amount(c.budget), hidden: c.hidden === true, builtin: c.builtin === true } : null);
  if (!categories.some(c => c.id === 'other')) categories.push(defaultCategories().find(c => c.id === 'other')!);
  const ids = new Set(categories.map(c => c.id));
  const expenses = list<Expense>(raw.expenses, e => str(e.id) && isDate(e.date) && amount(e.amount) ? { id: str(e.id), date: e.date as string, label: str(e.label, 40), amount: e.amount as number, category: ids.has(e.category as string) ? e.category as string : 'other' } : null);
  const reports: Record<string, Report> = {};
  if (obj(raw.reports)) for (const [date, r] of Object.entries(raw.reports)) {
    if (isDate(date) && obj(r) && typeof r.savedAt === 'number') reports[date] = { date, savedAt: r.savedAt, safeAtStart: Math.max(0, Number(r.safeAtStart) || 0), total: Math.max(0, Number(r.total) || 0), nothing: r.nothing === true, roundUp: Math.max(0, Number(r.roundUp) || 0) };
  }
  const incomes = list<Income>(raw.incomes, i => str(i.id) && isDate(i.date) && amount(i.amount) ? { id: str(i.id), date: i.date as string, label: str(i.label, 40), amount: i.amount as number } : null);
  const goals = list<Goal>(raw.goals, g => str(g.id) && str(g.name, 40) && amount(g.target, MAX_GOAL) ? { id: str(g.id), name: str(g.name, 40), icon: GOAL_ICONS.includes(g.icon as GoalIcon) ? g.icon as GoalIcon : 'piggy', target: g.target as number, monthly: amount(g.monthly, MAX_GOAL), active: g.active === true, createdAt: Number(g.createdAt) || 0, ...(typeof g.doneAt === 'number' ? { doneAt: g.doneAt } : {}) } : null);
  const goalIds = new Set(goals.map(g => g.id));
  const goalMoves = list<GoalMove>(raw.goalMoves, m => str(m.id) && goalIds.has(m.goal as string) && isDate(m.date) && typeof m.amount === 'number' && Number.isInteger(m.amount) && m.amount !== 0 ? { id: str(m.id), goal: m.goal as string, amount: m.amount, date: m.date as string, kind: m.kind === 'roundup' || m.kind === 'leftover' ? m.kind : 'manual' } : null);
  const people = list<Person>(raw.people, p => str(p.id) && str(p.name, 40) ? { id: str(p.id), name: str(p.name, 40) } : null);
  const personIds = new Set(people.map(p => p.id));
  const ledger = list<LedgerEntry>(raw.ledger, e => str(e.id) && personIds.has(e.person as string) && (e.kind === 'credit' || e.kind === 'debit') && amount(e.amount) && isDate(e.date) ? {
    id: str(e.id), person: e.person as string, kind: e.kind, amount: e.amount as number, note: str(e.note, 60), date: e.date as string, ...(isDate(e.due) ? { due: e.due as string } : {}),
    returns: list<Return>(e.returns, r => str(r.id) && amount(r.amount) && isDate(r.date) ? { id: str(r.id), amount: r.amount as number, date: r.date as string } : null), createdAt: Number(e.createdAt) || 0,
  } : null);
  const st = obj(raw.settings) ? raw.settings : {};
  const reminder = obj(st.reminder) ? st.reminder : {}, roundUp = obj(st.roundUp) ? st.roundUp : {};
  const learned: Record<string, string> = {};
  if (obj(st.learned)) for (const [word, cat] of Object.entries(st.learned)) if (typeof cat === 'string' && ids.has(cat)) learned[word.slice(0, 30)] = cat;
  return {
    version: 1, owner, setup, categories, expenses, reports, incomes, goals: ensureActive(goals), goalMoves, people, ledger,
    settings: {
      reminder: { on: reminder.on !== false, time: typeof reminder.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(reminder.time) ? reminder.time : '21:00' },
      roundUp: { on: roundUp.on === true, step: roundUp.step === 50 || roundUp.step === 100 ? roundUp.step : 10 },
      learned,
    },
    ...(isDate(raw.seenCycle) ? { seenCycle: raw.seenCycle as string } : {}),
  };
}

export function parseHisaab(raw: string | null, owner: string): HisaabStore {
  if (!raw) return emptyHisaab(owner);
  const value = JSON.parse(raw) as { owner?: unknown };
  if (value.owner !== owner) throw new Error('Hisaab data belongs to another account.');
  const store = normaliseHisaab(value, owner);
  if (!store) throw new Error('This Hisaab data was saved by a newer version of StudyPilot. Update the app to open it.');
  return store;
}

export const serialiseHisaab = (store: HisaabStore) => JSON.stringify(store);

// ---------- changes (pure; the provider supplies ids and times) ----------

export const canEditDate = (date: string, today: string) => daysBetween(date, today) >= 0 && daysBetween(date, today) <= EDIT_DAYS;

export function completeSetup(store: HisaabStore, setup: Setup, categories: Category[], goal?: Goal): HisaabStore {
  return { ...store, setup, categories, goals: goal ? ensureActive([...store.goals, goal]) : store.goals };
}

export function changePlan(store: HisaabStore, next: Plan, from: string | null): HisaabStore {
  if (!store.setup) return store;
  // from = the next payday: the plan applies from the next cycle. null = apply now.
  if (from) return { ...store, setup: { ...store.setup, pending: { ...next, from } } };
  const { pending: _pending, ...rest } = store.setup;
  return { ...store, setup: { ...rest, ...next } };
}

export type ItemInput = { id: string; label: string; amount: number; category: string };
export function saveReport(store: HisaabStore, date: string, items: ItemInput[], meta: { savedAt: number; safeAtStart: number; nothing: boolean; roundUp: { goal: string; amount: number; id: string } | null }): HisaabStore {
  if (items.length > MAX_ITEMS) throw new Error(`One report can hold up to ${MAX_ITEMS} items.`);
  for (const i of items) if (!Number.isInteger(i.amount) || i.amount < 1 || i.amount > MAX_AMOUNT) throw new Error('Every item needs an amount from Rs 1 to Rs 1,000,000.');
  const ids = new Set(store.categories.map(c => c.id));
  const expenses = [...store.expenses.filter(e => e.date !== date), ...items.map(i => ({ id: i.id, date, label: i.label.trim().slice(0, 40), amount: i.amount, category: ids.has(i.category) ? i.category : 'other' }))];
  const goalMoves = store.goalMoves.filter(m => !(m.kind === 'roundup' && m.date === date));
  if (meta.roundUp && meta.roundUp.amount > 0) goalMoves.push({ id: meta.roundUp.id, goal: meta.roundUp.goal, amount: meta.roundUp.amount, date, kind: 'roundup' });
  const total = items.reduce((s, i) => s + i.amount, 0);
  return { ...store, expenses, goalMoves, reports: { ...store.reports, [date]: { date, savedAt: meta.savedAt, safeAtStart: meta.safeAtStart, total, nothing: meta.nothing && !items.length, roundUp: meta.roundUp?.amount ?? 0 } } };
}

export function updateExpense(store: HisaabStore, id: string, patch: Partial<Pick<Expense, 'label' | 'amount' | 'category'>>): HisaabStore {
  if (patch.amount !== undefined && !amount(patch.amount)) throw new Error('Enter an amount from Rs 1 to Rs 1,000,000.');
  const expenses = store.expenses.map(e => e.id === id ? { ...e, ...patch } : e);
  return withTotals({ ...store, expenses }, store.expenses.find(e => e.id === id)?.date);
}
export function removeExpense(store: HisaabStore, id: string): HisaabStore {
  return withTotals({ ...store, expenses: store.expenses.filter(e => e.id !== id) }, store.expenses.find(e => e.id === id)?.date);
}
function withTotals(store: HisaabStore, date?: string): HisaabStore {
  const report = date && store.reports[date];
  if (!report) return store;
  return { ...store, reports: { ...store.reports, [date]: { ...report, total: store.expenses.filter(e => e.date === date).reduce((s, e) => s + e.amount, 0) } } };
}

// Learn the main word of a label for a category. Oldest learned words are dropped past the limit.
export function learnWord(store: HisaabStore, word: string, category: string): HisaabStore {
  const key = word.trim().toLowerCase();
  if (!key || key.length > 30) return store;
  const learned = { ...store.settings.learned };
  delete learned[key];
  learned[key] = category;
  const keys = Object.keys(learned);
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_LEARNED))) delete learned[old];
  return { ...store, settings: { ...store.settings, learned } };
}
export function forgetWord(store: HisaabStore, word: string): HisaabStore {
  const learned = { ...store.settings.learned };
  delete learned[word];
  return { ...store, settings: { ...store.settings, learned } };
}

export const addIncome = (store: HisaabStore, income: Income): HisaabStore => {
  if (!amount(income.amount)) throw new Error('Enter an amount from Rs 1 to Rs 1,000,000.');
  return { ...store, incomes: [...store.incomes, income] };
};
export const removeIncome = (store: HisaabStore, id: string): HisaabStore => ({ ...store, incomes: store.incomes.filter(i => i.id !== id) });

// Categories
export function saveCategories(store: HisaabStore, categories: Category[]): HisaabStore {
  if (categories.filter(c => !c.hidden).length > MAX_CATEGORIES) throw new Error(`Keep up to ${MAX_CATEGORIES} visible categories.`);
  if (!categories.some(c => c.id === 'other')) throw new Error('The Other category cannot be removed.');
  const ids = new Set(categories.map(c => c.id));
  if (store.expenses.some(e => !ids.has(e.category))) throw new Error('Move this category’s spending to another category first.');
  return { ...store, categories };
}
export function moveCategory(store: HisaabStore, from: string, to: string): HisaabStore {
  return { ...store, expenses: store.expenses.map(e => e.category === from ? { ...e, category: to } : e) };
}

// Goals
function ensureActive(goals: Goal[]): Goal[] {
  const open = goals.filter(g => !g.doneAt);
  const active = open.find(g => g.active)?.id ?? open[0]?.id;
  return goals.map(g => ({ ...g, active: g.id === active }));
}
export function addGoal(store: HisaabStore, goal: Goal): HisaabStore {
  if (store.goals.filter(g => !g.doneAt).length >= MAX_GOALS) throw new Error(`You can save for up to ${MAX_GOALS} goals at a time.`);
  if (!amount(goal.target, MAX_GOAL)) throw new Error('Enter a target from Rs 1 to Rs 10,000,000.');
  return { ...store, goals: ensureActive([...store.goals, goal]) };
}
export const updateGoal = (store: HisaabStore, id: string, patch: Partial<Pick<Goal, 'name' | 'icon' | 'target' | 'monthly'>>): HisaabStore =>
  ({ ...store, goals: store.goals.map(g => g.id === id ? { ...g, ...patch } : g) });
export const setActiveGoal = (store: HisaabStore, id: string): HisaabStore =>
  ({ ...store, goals: ensureActive(store.goals.map(g => ({ ...g, active: g.id === id && !g.doneAt }))) });
export const finishGoal = (store: HisaabStore, id: string, at: number): HisaabStore =>
  ({ ...store, goals: ensureActive(store.goals.map(g => g.id === id ? { ...g, doneAt: at, active: false } : g)) });
export const removeGoal = (store: HisaabStore, id: string): HisaabStore =>
  ({ ...store, goals: ensureActive(store.goals.filter(g => g.id !== id)), goalMoves: store.goalMoves.filter(m => m.goal !== id) });
export const goalSaved = (store: HisaabStore, id: string) => store.goalMoves.reduce((s, m) => m.goal === id ? s + m.amount : s, 0);
export function moveGoalMoney(store: HisaabStore, move: GoalMove): HisaabStore {
  if (!Number.isInteger(move.amount) || move.amount === 0) throw new Error('Enter an amount.');
  if (move.amount < 0 && goalSaved(store, move.goal) + move.amount < 0) throw new Error(`Only Rs ${goalSaved(store, move.goal).toLocaleString('en-US')} is saved in this goal.`);
  return { ...store, goalMoves: [...store.goalMoves, move] };
}

// Round-ups: each item rounded up to the next multiple of the step.
export const roundUps = (amounts: number[], step: number) => amounts.reduce((s, a) => s + (Math.ceil(a / step) * step - a), 0);

// Debit / Credit
export const remaining = (entry: LedgerEntry) => entry.amount - entry.returns.reduce((s, r) => s + r.amount, 0);
export function addPerson(store: HisaabStore, person: Person): HisaabStore {
  if (!person.name.trim()) throw new Error('Enter a name.');
  if (store.people.length >= MAX_PEOPLE) throw new Error(`Hisaab keeps up to ${MAX_PEOPLE} people.`);
  return { ...store, people: [...store.people, { id: person.id, name: person.name.trim().slice(0, 40) }] };
}
export const renamePerson = (store: HisaabStore, id: string, name: string): HisaabStore => {
  if (!name.trim()) throw new Error('Enter a name.');
  return { ...store, people: store.people.map(p => p.id === id ? { ...p, name: name.trim().slice(0, 40) } : p) };
};
export function removePerson(store: HisaabStore, id: string): HisaabStore {
  if (store.ledger.some(e => e.person === id && remaining(e) > 0)) throw new Error('Settle every entry with this person first.');
  return { ...store, people: store.people.filter(p => p.id !== id), ledger: store.ledger.filter(e => e.person !== id) };
}
export function addEntry(store: HisaabStore, entry: LedgerEntry): HisaabStore {
  if (!store.people.some(p => p.id === entry.person)) throw new Error('Choose a person.');
  if (!amount(entry.amount)) throw new Error('Enter an amount from Rs 1 to Rs 1,000,000.');
  if (entry.due && daysBetween(entry.date, entry.due) < 0) throw new Error('The due date can’t be before the entry date.');
  if (store.ledger.filter(e => remaining(e) > 0).length >= MAX_OPEN_ENTRIES) throw new Error(`Hisaab keeps up to ${MAX_OPEN_ENTRIES} open entries.`);
  return { ...store, ledger: [...store.ledger, { ...entry, note: entry.note.trim().slice(0, 60) }] };
}
export const removeEntry = (store: HisaabStore, id: string): HisaabStore => ({ ...store, ledger: store.ledger.filter(e => e.id !== id) });

// A return for a person is applied to their oldest open entries of that kind first.
export function addReturn(store: HisaabStore, person: string, kind: LedgerKind, total: number, date: string, newId: () => string): HisaabStore {
  const open = store.ledger.filter(e => e.person === person && e.kind === kind && remaining(e) > 0).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  const left = open.reduce((s, e) => s + remaining(e), 0);
  if (!Number.isInteger(total) || total < 1) throw new Error('Enter an amount.');
  if (total > left) throw new Error(`Only Rs ${left.toLocaleString('en-US')} is left on this entry.`);
  let rest = total;
  const paid = new Map<string, number>();
  for (const e of open) { if (!rest) break; const part = Math.min(rest, remaining(e)); paid.set(e.id, part); rest -= part; }
  return { ...store, ledger: store.ledger.map(e => paid.has(e.id) ? { ...e, returns: [...e.returns, { id: newId(), amount: paid.get(e.id)!, date }] } : e) };
}

export const updateSettings = (store: HisaabStore, patch: Partial<Omit<Settings, 'learned'>>): HisaabStore => ({ ...store, settings: { ...store.settings, ...patch } });
export const markCycleSeen = (store: HisaabStore, start: string): HisaabStore => ({ ...store, seenCycle: start });

// The newest dates the student can still add a report for (today and the 6 days before).
export const editableDates = (today: string) => Array.from({ length: EDIT_DAYS + 1 }, (_, i) => addDays(today, -i));
