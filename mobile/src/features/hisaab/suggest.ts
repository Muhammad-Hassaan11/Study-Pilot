// Category suggestions for Hisaab expenses. Pure and on-device: no model, no network.
// A suggestion is only ever shown as a chip; nothing is applied until the student taps it.
import { FILLER } from './keywords.ts';

export type Suggestion = { category: string; confidence: number };
export type HistoryEntry = { label: string; amount: number; category: string };
export type KeywordMap = Record<string, string[]>;
// token -> category -> how many times the student chose that category for it.
export type Corrections = { version: 1; owner: string; tokens: Record<string, Record<string, number>> };

export const MIN_CONFIDENCE = 0.6;
const MAX_TOKENS = 300;
const MAX_COUNT = 50;

// Roman Urdu is spelled many ways: "chae/chai/chay", "khana/khaana". Collapse repeated letters
// and common vowel variants so both sides of a comparison meet at one spelling.
export function normaliseToken(word: string): string {
  return word.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/(.)\1+/g, '$1').replace(/a[ey]/g, 'ai');
}

const FILLER_NORMAL = new Set([...FILLER].map(normaliseToken));

export function tokenise(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.toLowerCase().split(/[^a-z0-9]+/)) {
    if (!raw || /\d/.test(raw)) continue;
    const t = normaliseToken(raw);
    if (t.length >= 2 && !FILLER_NORMAL.has(t) && !out.includes(t)) out.push(t);
  }
  return out;
}

type KeywordIndex = { exact: Map<string, string>; prefix: [string, string][]; phrases: [string, string][] };
const indexCache = new WeakMap<KeywordMap, KeywordIndex>();

function indexOf(keywords: KeywordMap): KeywordIndex {
  const cached = indexCache.get(keywords);
  if (cached) return cached;
  const exact = new Map<string, string>(), prefix: [string, string][] = [], phrases: [string, string][] = [];
  for (const [id, words] of Object.entries(keywords)) for (const w of words) {
    const parts = tokenise(w);
    if (!parts.length) continue;
    if (parts.length > 1) phrases.push([` ${parts.join(' ')} `, id]);
    else {
      if (!exact.has(parts[0])) exact.set(parts[0], id);
      if (parts[0].length >= 5) prefix.push([parts[0], id]);
    }
  }
  const built = { exact, prefix, phrases };
  indexCache.set(keywords, built);
  return built;
}

function fromKeywords(tokens: string[], keywords: KeywordMap): Suggestion | null {
  const { exact, prefix, phrases } = indexOf(keywords);
  const text = ` ${tokens.join(' ')} `;
  for (const [phrase, id] of phrases) if (text.includes(phrase)) return { category: id, confidence: 0.8 };
  for (const t of tokens) { const id = exact.get(t); if (id) return { category: id, confidence: 0.8 }; }
  for (const t of tokens) for (const [w, id] of prefix) if (t.startsWith(w)) return { category: id, confidence: 0.65 };
  return null;
}

// How well one past amount fits this one: 1 when equal, falling toward 0.7 for very different sizes.
const amountFit = (a: number, b: number) => a > 0 && b > 0 ? 0.7 + 0.3 * (Math.min(a, b) / Math.max(a, b)) : 1;

function fromHistory(tokens: string[], amount: number, history: HistoryEntry[], corrections?: Corrections): Suggestion | null {
  const score = new Map<string, number>();
  const add = (id: string, v: number) => score.set(id, (score.get(id) ?? 0) + v);
  const mine = new Set(tokens);
  for (const e of history) {
    const theirs = tokenise(e.label);
    if (!theirs.length) continue;
    let overlap = 0;
    for (const t of theirs) if (mine.has(t)) overlap++;
    if (!overlap) continue;
    add(e.category, (overlap / Math.min(tokens.length, theirs.length)) * amountFit(amount, e.amount));
  }
  if (corrections) for (const t of tokens) {
    const row = corrections.tokens[t];
    if (row) for (const [id, n] of Object.entries(row)) add(id, n / tokens.length);
  }
  let best = '', bestScore = 0, total = 0;
  for (const [id, s] of score) { total += s; if (s > bestScore) { best = id; bestScore = s; } }
  if (!best) return null;
  // More agreeing evidence raises strength; disagreeing categories lower the share.
  const strength = 0.5 + 0.15 * Math.min(bestScore, 3);
  return { category: best, confidence: Math.min(0.95, (bestScore / total) * strength) };
}

export function suggestCategory(title: string, amount: number | null | undefined, history: HistoryEntry[], keywords: KeywordMap, corrections?: Corrections): Suggestion | null {
  const tokens = tokenise(title);
  if (!tokens.length) return null;
  const a = typeof amount === 'number' && amount > 0 ? amount : 0;
  const learned = fromHistory(tokens, a, history, corrections);
  const found = learned && learned.confidence >= MIN_CONFIDENCE ? learned : fromKeywords(tokens, keywords);
  return found && found.confidence >= MIN_CONFIDENCE ? found : null;
}

// ---------- corrections store ----------

export const emptyCorrections = (owner: string): Corrections => ({ version: 1, owner, tokens: {} });
export const suggestKey = (owner: string) => `kaivo.hisaab.suggest.v1.${owner}`;

// Anything unreadable, from another account or from another version becomes an empty store.
export function parseCorrections(raw: string | null, owner: string): Corrections {
  const empty = emptyCorrections(owner);
  if (!raw) return empty;
  try {
    const v = JSON.parse(raw) as { version?: unknown; owner?: unknown; tokens?: unknown };
    if (!v || v.version !== 1 || v.owner !== owner || !v.tokens || typeof v.tokens !== 'object' || Array.isArray(v.tokens)) return empty;
    const tokens: Corrections['tokens'] = {};
    for (const [t, row] of Object.entries(v.tokens as Record<string, unknown>)) {
      if (Object.keys(tokens).length >= MAX_TOKENS) break;
      if (!t || t.length > 30 || !row || typeof row !== 'object' || Array.isArray(row)) continue;
      const clean: Record<string, number> = {};
      for (const [id, n] of Object.entries(row as Record<string, unknown>)) if (id && id.length <= 40 && typeof n === 'number' && Number.isFinite(n) && n >= 1) clean[id] = Math.min(MAX_COUNT, Math.floor(n));
      if (Object.keys(clean).length) tokens[t] = clean;
    }
    return { version: 1, owner, tokens };
  } catch { return empty; }
}

export const serialiseCorrections = (c: Corrections) => JSON.stringify(c);

// Records the category the student chose for a title. A new choice weakens older, different ones.
export function recordCorrection(c: Corrections, title: string, category: string): Corrections {
  const tokens = { ...c.tokens };
  for (const t of tokenise(title).slice(0, 6)) {
    const row = { ...(tokens[t] ?? {}) };
    for (const id of Object.keys(row)) if (id !== category) { row[id] -= 1; if (row[id] < 1) delete row[id]; }
    row[category] = Math.min(MAX_COUNT, (row[category] ?? 0) + 1);
    delete tokens[t];
    tokens[t] = row; // newest last
  }
  const keys = Object.keys(tokens);
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_TOKENS))) delete tokens[old];
  return { ...c, tokens };
}
