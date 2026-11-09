import { CATEGORY_ALIASES, FILLER, KEYWORDS } from './keywords.ts';
import { MAX_AMOUNT, MAX_ITEMS } from './model.ts';

export type ParsedItem = { label: string; amount: number | null; category: string; uncertain: boolean; word: string; error?: 'no-amount' | 'range' };
export type Parsed = { nothing: boolean; items: ParsedItem[]; total: number; tooMany: boolean };
type Category = { id: string; name: string };

const NOTHING = /^(nothing( today)?|kuch\s+na(h)?i|kuch\s+bhi\s+na(h)?i|zero|0|no\s+spend(ing)?|none)[.!]*$/i;
// An amount with an optional "Rs" in front and an optional multiplier after it.
const AMOUNT = /(?:\brs\.?\s*)?(\d[\d,]*(?:\.\d+)?)(?:\s*(k|hazaa?r|thousand|lakh|lac)\b)?/gi;
const MULTIPLIER: Record<string, number> = { k: 1000, hazar: 1000, hazaar: 1000, thousand: 1000, lakh: 100000, lac: 100000 };

const hasAmount = (text: string) => /\d/.test(text);

function toAmount(digits: string, unit?: string) {
  const value = Number(digits.replace(/,/g, '')) * (unit ? MULTIPLIER[unit.toLowerCase()] : 1);
  return Number.isFinite(value) ? Math.round(value) : NaN;
}

// "samosa and chai 120" stays one item; "chai 60 and bus 50" becomes two.
function splitSegment(segment: string): string[] {
  const pieces = segment.split(/\s+(?:and|aur|&)\s+|\s*&\s*/i);
  const out: string[] = [];
  let current = '';
  for (const piece of pieces) {
    current = current ? `${current} & ${piece}` : piece;
    if (hasAmount(current)) { out.push(current); current = ''; }
  }
  if (current.trim()) out.push(current);
  return out;
}

// "chai 60 samosa 40" → two items. A segment that starts with a number reads label-after ("60 chai 40 samosa").
function splitAmounts(segment: string): string[] {
  const matches = [...segment.matchAll(AMOUNT)];
  if (matches.length < 2) return [segment];
  const labelAfter = segment.trimStart().search(/^(rs\.?\s*)?\d/i) === 0;
  const cuts = matches.map(m => labelAfter ? m.index! : m.index! + m[0].length);
  const out: string[] = [];
  let start = 0;
  for (const cut of labelAfter ? cuts.slice(1) : cuts.slice(0, -1)) { out.push(segment.slice(start, cut)); start = cut; }
  out.push(segment.slice(start));
  return out.map(s => s.trim()).filter(Boolean);
}

function tidy(label: string, joined: boolean) {
  const words = label.split(/\s+/).filter(w => w && !FILLER.has(w.toLowerCase()));
  let text = words.join(' ').replace(/\s*&\s*/g, ' & ').replace(/^[&\s]+|[&\s]+$/g, '').slice(0, 40).trim();
  if (joined) text = text.replace(/\s+(and|aur)\s+/gi, ' & ');
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}

const mainWord = (label: string) => label.toLowerCase().split(/[\s&]+/).find(w => w && !FILLER.has(w) && !/\d/.test(w)) ?? '';

export function detectCategory(label: string, categories: Category[], learned: Record<string, string>): { category: string; uncertain: boolean } {
  const text = ` ${label.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()} `;
  const tokens = text.trim().split(' ').filter(Boolean);
  const known = new Set(categories.map(c => c.id));
  // 1. A category typed by name.
  for (const c of categories) {
    const names = [c.name.toLowerCase(), ...(CATEGORY_ALIASES[c.id] ?? [])];
    if (names.some(n => text.includes(` ${n} `))) return { category: c.id, uncertain: false };
  }
  // 2. Words the student taught Hisaab.
  for (const t of tokens) if (learned[t] && known.has(learned[t])) return { category: learned[t], uncertain: false };
  // 3. Built-in words: phrases, then exact words, then words that start with a keyword.
  const entries = Object.entries(KEYWORDS).filter(([id]) => known.has(id));
  for (const [id, words] of entries) if (words.some(w => w.includes(' ') && text.includes(` ${w} `))) return { category: id, uncertain: false };
  for (const t of tokens) for (const [id, words] of entries) if (words.includes(t)) return { category: id, uncertain: false };
  for (const t of tokens) for (const [id, words] of entries) if (words.some(w => w.length >= 4 && !w.includes(' ') && t.startsWith(w))) return { category: id, uncertain: false };
  return { category: 'other', uncertain: true };
}

export function parseSpend(input: string, categories: Category[], learned: Record<string, string> = {}): Parsed {
  const text = input.replace(/[،؛]/g, ',').trim();
  if (!text) return { nothing: false, items: [], total: 0, tooMany: false };
  if (NOTHING.test(text)) return { nothing: true, items: [], total: 0, tooMany: false };
  // A comma followed by exactly three digits is a thousands separator ("1,200"), not a new item.
  const segments = text.split(/\s*(?:,(?!\d{3}(?!\d))|[\n+;])\s*/).map(s => s.trim()).filter(Boolean).flatMap(splitSegment).flatMap(splitAmounts).map(s => s.trim()).filter(Boolean);
  const items = segments.map<ParsedItem>(segment => {
    const joined = /\s(and|aur|&)\s|&/i.test(segment);
    const match = [...segment.matchAll(AMOUNT)][0];
    const amount = match ? toAmount(match[1], match[2]) : null;
    const rest = match ? segment.slice(0, match.index) + ' ' + segment.slice(match.index! + match[0].length) : segment;
    const { category, uncertain } = detectCategory(rest, categories, learned);
    const label = tidy(rest, joined) || categories.find(c => c.id === category)?.name || 'Other';
    const item: ParsedItem = { label, amount, category, uncertain, word: mainWord(rest) };
    if (amount === null) item.error = 'no-amount';
    else if (!(amount >= 1 && amount <= MAX_AMOUNT)) item.error = 'range';
    return item;
  });
  return { nothing: false, items: items.slice(0, MAX_ITEMS), total: items.reduce((s, i) => s + (i.error ? 0 : i.amount ?? 0), 0), tooMany: items.length > MAX_ITEMS };
}
