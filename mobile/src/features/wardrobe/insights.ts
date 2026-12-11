// Wardrobe insights (spec mobile/025, FR-I1..I6). Pure; no invented money figures.
import { colorName } from './colors.ts';
import { CATEGORIES, GROUPS, type Item, type WardrobeStore } from './model.ts';
import { ruleOutfits } from './scoring.ts';

export function groupCounts(items: Item[]) {
  const out = Object.fromEntries(GROUPS.map(g => [g, 0])) as Record<typeof GROUPS[number], number>;
  for (const i of items) out[CATEGORIES[i.category]?.group ?? 'Accessories']++;
  return out;
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);

// Colour share of everything worn in the period (by item wears).
export function wornColors(s: WardrobeStore, from: string, to: string) {
  const counts: Record<string, number> = {};
  let total = 0;
  for (const w of s.wears) if (w.date >= from && w.date <= to) for (const id of w.items) {
    const item = s.items.find(i => i.id === id); if (!item) continue;
    const name = item.colorName || colorName(item.colorHex);
    counts[name] = (counts[name] ?? 0) + 1; total++;
  }
  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const top = ranked.slice(0, 4).map(([name, n]) => ({ name, share: Math.round(n / total * 100) }));
  const rest = total ? 100 - top.reduce((x, c) => x + c.share, 0) : 0;
  return { total, colors: rest > 0 ? [...top, { name: 'Other', share: rest }] : top };
}

export function outfitsCreated(s: WardrobeStore, from: number) { return s.outfits.filter(o => o.createdAt >= from).length; }
export const mostWorn = (items: Item[], n = 5) => [...items].filter(i => i.wornCount > 0).sort((a, b) => b.wornCount - a.wornCount).slice(0, n);
export const leastWorn = (items: Item[], n = 5) => [...items].sort((a, b) => a.wornCount - b.wornCount || a.createdAt - b.createdAt).slice(0, n);

// Not worn for 60+ days (or never, and added 60+ days ago).
export function unworn(items: Item[], today: string, days = 60) {
  return items.filter(i => {
    const since = i.lastWorn || new Date(i.createdAt).toISOString().slice(0, 10);
    return daysBetween(since, today) >= days;
  });
}

// How many valid outfits each item can be part of (FR-I5).
export function versatility(items: Item[]) {
  const counts: Record<string, number> = {};
  for (const o of ruleOutfits(items, '', [], 1000)) for (const id of o.items) counts[id] = (counts[id] ?? 0) + 1;
  return items.map(i => ({ item: i, outfits: counts[i.id] ?? 0 })).sort((a, b) => b.outfits - a.outfits);
}

// Cost per wear only for items with a price (FR-I6).
export function costPerWear(items: Item[]) {
  return items.filter(i => i.price !== null).map(i => ({ item: i, perWear: i.wornCount ? Math.round(i.price! / i.wornCount) : i.price! })).sort((a, b) => b.perWear - a.perWear);
}
