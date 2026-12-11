// Money saved (spec mobile/025, requirements R-$1..R-$5): only from "Didn't buy" entries the student logs. Pure.
import type { Saving, WardrobeStore } from './model.ts';

export const MAX_SAVINGS = 500;

export function checkSaving(what: string, price: string, date: string): { ok: true; value: { what: string; price: number; date: string } } | { ok: false; error: string } {
  const name = what.trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!name) return { ok: false, error: 'Say what you didn’t buy.' };
  const n = Number(price.replace(/[^\d]/g, ''));
  if (!Number.isInteger(n) || n < 1 || n > 10000000) return { ok: false, error: 'Enter the price in rupees.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: 'Choose a date.' };
  return { ok: true, value: { what: name, price: n, date } };
}

export function addSaving(s: WardrobeStore, entry: Saving): WardrobeStore {
  if (s.savings.some(x => x.id === entry.id)) return s;   // counted once (R-$5)
  return { ...s, savings: [entry, ...s.savings].slice(0, MAX_SAVINGS) };
}
export function updateSaving(s: WardrobeStore, id: string, patch: Partial<Omit<Saving, 'id'>>): WardrobeStore {
  return { ...s, savings: s.savings.map(x => x.id === id ? { ...x, ...patch } : x) };
}
export const removeSaving = (s: WardrobeStore, id: string): WardrobeStore => ({ ...s, savings: s.savings.filter(x => x.id !== id) });

// Totals for a period (inclusive dates). No entries → null, so the UI never shows an invented figure (R-$4).
export function moneySaved(savings: Saving[], from = '0000-01-01', to = '9999-12-31') {
  const list = savings.filter(x => x.date >= from && x.date <= to);
  if (!list.length) return null;
  return { total: list.reduce((a, x) => a + x.price, 0), count: list.length };
}
export const rupees = (n: number) => 'PKR ' + n.toLocaleString('en-US');
