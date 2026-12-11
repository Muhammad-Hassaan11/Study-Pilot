// Outfit scores (spec mobile/025, FR-R4, plan §4). Pure: computed from item attributes, never invented.
import { checkColors } from './colors.ts';
import { CATEGORIES, slotOf, type Item, type Slot } from './model.ts';

export type OutfitScore = { score: number; harmony: number; occasionFit: number; formality: number; label: string; contrast: string; type: string; explanation: string };
const ALSO: Record<string, string[]> = { University: ['Casual'], Date: ['Casual', 'Party'], Office: ['Formal'], Formal: ['Office', 'Wedding'], Party: ['Casual'] };

export function occasionFit(items: Item[], occasion: string) {
  if (!occasion || !items.length) return 1;
  const ok = items.filter(i => !i.occasions.length || i.occasions.includes(occasion as never) || (ALSO[occasion] ?? []).some(o => i.occasions.includes(o as never)));
  return ok.length / items.length;
}
export function formalityConsistency(items: Item[]) {
  const ranks = items.filter(i => ['top', 'bottom', 'shoes', 'outer'].includes(slotOf(i.category))).map(i => CATEGORIES[i.category]?.formality ?? 2);
  if (ranks.length < 2) return 1;
  const spread = Math.max(...ranks) - Math.min(...ranks);
  return spread <= 1 ? 1 : spread === 2 ? 0.7 : 0.4;
}
export const scoreLabel = (s: number) => s >= 9 ? 'Great match' : s >= 8 ? 'Very good' : s >= 6.5 ? 'Good' : 'Could be better';

export function scoreOutfit(items: Item[], occasion = ''): OutfitScore {
  const clothes = items.filter(i => ['top', 'outer', 'bottom', 'shoes'].includes(slotOf(i.category)));
  const colors = checkColors(clothes.map(i => i.colorHex));
  const fit = occasionFit(items, occasion), form = formalityConsistency(items);
  // A colour clash caps the outfit, however well the rest fits.
  const raw = 0.5 * colors.score + 0.3 * fit * 10 + 0.2 * form * 10;
  const score = Math.round((colors.type === 'clash' ? Math.min(raw, 5.5) : raw) * 10) / 10;
  return { score, harmony: colors.score, occasionFit: Math.round(fit * 100), formality: Math.round(form * 100), label: scoreLabel(score), contrast: colors.contrast, type: colors.type, explanation: colors.explanation };
}

// Valid outfit: one item per slot, owned, with a top, bottom and shoes (Gym may skip shoes).
export function validOutfit(ids: string[], items: Item[], occasion = ''): { ok: boolean; reason: string } {
  const chosen = ids.map(id => items.find(i => i.id === id));
  if (chosen.some(i => !i)) return { ok: false, reason: 'Uses an item you do not own.' };
  const slots = chosen.map(i => slotOf(i!.category));
  if (new Set(slots).size !== slots.length) return { ok: false, reason: 'Two items in the same slot.' };
  const need: Slot[] = occasion === 'Gym' ? ['top', 'bottom'] : ['top', 'bottom', 'shoes'];
  const missing = need.filter(s => !slots.includes(s));
  return missing.length ? { ok: false, reason: 'Missing ' + missing.join(', ') + '.' } : { ok: true, reason: '' };
}

// What is missing before the stylist can work (FR-R7).
export function missingForOutfits(items: Item[]) {
  const have = new Set(items.map(i => slotOf(i.category)));
  return (['top', 'bottom', 'shoes'] as Slot[]).filter(s => !have.has(s)).map(s => s === 'top' ? 'a top' : s === 'bottom' ? 'trousers or jeans' : 'a pair of shoes');
}

// Offline fallback recommender: best-scoring combinations by rules alone.
export function ruleOutfits(items: Item[], occasion: string, exclude: string[][] = [], max = 5) {
  const by = (s: Slot) => items.filter(i => slotOf(i.category) === s);
  const tops = by('top'), bottoms = by('bottom'), shoes = by('shoes');
  const seen = new Set(exclude.map(e => [...e].sort().join('|')));
  const out: { items: string[]; score: OutfitScore }[] = [];
  for (const t of tops) for (const b of bottoms) for (const sh of shoes.length ? shoes : [null]) {
    const set = [t, b, ...(sh ? [sh] : [])];
    const key = set.map(i => i.id).sort().join('|');
    if (seen.has(key) || !validOutfit(set.map(i => i.id), items, occasion).ok) continue;
    out.push({ items: set.map(i => i.id), score: scoreOutfit(set, occasion) });
  }
  return out.sort((a, b) => b.score.score - a.score.score).slice(0, max);
}
