// Colour rules (spec mobile/025, FR-C1/C2, plan §4). Pure and offline; scores come from these rules, never from AI.

export type Hsl = { h: number; s: number; l: number };
export function toHsl(hex: string): Hsl {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return { h: 0, s: 0, l: 0.5 };
  const [r, g, b] = [m[1], m[2], m[3]].map(x => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return { h: (h + 360) % 360, s, l };
}

// Black, white, grey, beige/khaki/cream, navy and denim go with almost everything.
export function isNeutral(hex: string) {
  const { h, s, l } = toHsl(hex);
  if (s < 0.15 || l < 0.12 || l > 0.92) return true;
  if (h >= 25 && h <= 50 && s < 0.45 && l > 0.55) return true;   // beige, khaki, cream
  if (h >= 200 && h <= 235 && l < 0.3) return true;               // navy
  if (h >= 200 && h <= 225 && s < 0.55 && l >= 0.3 && l <= 0.6) return true; // denim
  return false;
}

const NAMES: [string, string][] = [
  ['Black', '#111111'], ['White', '#F5F5F5'], ['Grey', '#8A8A8A'], ['Charcoal', '#3A3A3A'], ['Beige', '#D8C3A0'], ['Cream', '#F1E6CC'],
  ['Khaki', '#B7A57A'], ['Brown', '#6B4226'], ['Tan', '#B07A4A'], ['Navy', '#1C2A4A'], ['Blue', '#2F5FB3'], ['Sky blue', '#8EC5E8'],
  ['Denim', '#4A6A8F'], ['Teal', '#14776E'], ['Green', '#2E8B4A'], ['Olive', '#6B6B2E'], ['Mint', '#A8DCC3'], ['Yellow', '#E8C534'],
  ['Mustard', '#C9A227'], ['Orange', '#E07B2E'], ['Red', '#C0262D'], ['Maroon', '#6E1A24'], ['Pink', '#E79AB4'], ['Purple', '#6B3FA0'], ['Lavender', '#B8A2E0'],
];
export const COLOR_SWATCHES = NAMES;
export function colorName(hex: string) {
  const a = toHsl(hex);
  let best = 'Other', dist = Infinity;
  for (const [name, h] of NAMES) {
    const b = toHsl(h);
    const dh = Math.min(Math.abs(a.h - b.h), 360 - Math.abs(a.h - b.h)) / 180;
    const d = dh * dh * (a.s + b.s) + (a.s - b.s) ** 2 + 2 * (a.l - b.l) ** 2;
    if (d < dist) { dist = d; best = name; }
  }
  return best;
}

export type Harmony = 'neutral' | 'monochrome' | 'analogous' | 'complementary' | 'clash' | 'mixed';
const hueGap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

export function pairType(a: string, b: string): Harmony {
  if (isNeutral(a) || isNeutral(b)) return 'neutral';
  const x = toHsl(a), y = toHsl(b), gap = hueGap(x.h, y.h);
  if (gap <= 12) return 'monochrome';
  if (gap <= 30) return 'analogous';
  if (gap > 140) return 'complementary';
  if (gap >= 60 && gap <= 140 && x.s > 0.45 && y.s > 0.45) return 'clash';
  return 'mixed';
}
const PAIR_SCORE: Record<Harmony, number> = { neutral: 9, monochrome: 8.5, analogous: 8, complementary: 7.5, clash: 3, mixed: 6 };

export type ColorCheck = { score: number; contrast: 'Low' | 'Balanced' | 'High'; type: Harmony; clash: [number, number] | null; explanation: string };
export function checkColors(hexes: string[]): ColorCheck {
  const list = hexes.filter(Boolean);
  if (list.length < 2) return { score: list.length ? 9 : 0, contrast: 'Low', type: 'neutral', clash: null, explanation: list.length ? 'One colour always works on its own.' : 'Pick at least two items.' };
  const pairs: { i: number; j: number; t: Harmony }[] = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) pairs.push({ i, j, t: pairType(list[i], list[j]) });
  const mean = pairs.reduce((s, p) => s + PAIR_SCORE[p.t], 0) / pairs.length;
  const worst = pairs.reduce((m, p) => PAIR_SCORE[p.t] < PAIR_SCORE[m.t] ? p : m, pairs[0]);
  const lights = list.map(h => toHsl(h).l), spread = Math.max(...lights) - Math.min(...lights);
  const contrast = spread < 0.25 ? 'Low' : spread <= 0.7 ? 'Balanced' : 'High';
  const bonus = contrast === 'Balanced' ? 0.5 : contrast === 'High' ? 0.2 : -0.3;
  // A clash pulls the whole outfit down, not just its average.
  const score = Math.max(0, Math.min(10, Math.round(((worst.t === 'clash' ? Math.min(mean, 4) : mean) + bonus) * 10) / 10));
  const nonNeutral = pairs.filter(p => p.t !== 'neutral');
  const type: Harmony = worst.t === 'clash' ? 'clash' : nonNeutral.length ? nonNeutral.reduce((m, p) => PAIR_SCORE[p.t] < PAIR_SCORE[m.t] ? p : m).t : 'neutral';
  const explanation = {
    neutral: 'Neutrals pair easily — a balanced, clean look.',
    monochrome: 'Shades of one colour — calm and put-together.',
    analogous: 'Neighbouring colours blend smoothly.',
    complementary: 'Opposite colours stand out — bold but balanced.',
    clash: 'These two strong colours fight for attention. Swap one for a neutral.',
    mixed: 'It works, but a neutral piece would tie it together.',
  }[type] + (contrast === 'Low' ? ' Add some contrast so it does not look flat.' : '');
  return { score, contrast, type, clash: worst.t === 'clash' ? [worst.i, worst.j] : null, explanation };
}
