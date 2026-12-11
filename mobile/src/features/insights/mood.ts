import { addDays, monday } from '../planner/time.ts';

// Weekly word-based reflection. Pure and local: text is scored and discarded, only weekly aggregates are kept (REQ-ML-002).
const POSITIVE = new Set(['good', 'great', 'happy', 'glad', 'calm', 'fun', 'love', 'loved', 'proud', 'excited', 'relaxed', 'better', 'best', 'nice', 'enjoyed', 'grateful', 'hopeful', 'fine', 'peaceful', 'confident',
  'acha', 'achha', 'achi', 'achhi', 'khush', 'khushi', 'maza', 'mazay', 'mazedar', 'theek', 'thik', 'behtar', 'behtareen', 'shukar', 'shukr', 'sukoon', 'pursukoon', 'mast', 'zabardast', 'umeed', 'pyara', 'pyari', 'kamyab', 'kamyabi', 'shandar', 'lajawab', 'tasalli']);
const NEGATIVE = new Set(['bad', 'sad', 'tired', 'stressed', 'anxious', 'worried', 'angry', 'upset', 'lonely', 'hate', 'hated', 'awful', 'terrible', 'exhausted', 'overwhelmed', 'worse', 'worst', 'nervous', 'depressed', 'burnt',
  'bura', 'buri', 'udaas', 'udas', 'pareshan', 'pareshani', 'thaka', 'thaki', 'thakan', 'tension', 'ghussa', 'dar', 'darr', 'bechain', 'akela', 'akeli', 'bori', 'mushkil', 'dukh', 'tang', 'bezaar', 'ghabrahat', 'bimar', 'dard', 'naraaz', 'mayoos']);
const NEGATORS = new Set(['not', 'no', 'never', 'cannot', 'nahi', 'nahin', 'na', 'nai', 'nhi']);
// Roman Urdu puts the negator after the word ("acha nahi").
const AFTER = new Set(['nahi', 'nahin', 'na', 'nai', 'nhi']);

// Words per sentence: a sentence end stops negation. Quotes are trimmed and "xn't" counts as a negator.
const sentences = (text: string) => text.toLowerCase().replace(/[\u2019\u2018]/g, "'").split(/[.!?;\n]+/)
  .map((s) => s.split(/[^a-z']+/).map((w) => w.replace(/^'+|'+$/g, '')).filter(Boolean).map((w) => (w.endsWith("n't") ? 'not' : w)));

/** Score in [-1, 1]: (positive - negative) / (positive + negative) over lexicon words; 0 when none. A negator within 2 tokens before (or a Roman Urdu one right after) flips a word; one negator flips one word. */
export function scoreText(text: string): number {
  let pos = 0, neg = 0;
  for (const t of sentences(text)) {
    const used = new Set<number>();
    const take = (i: number) => (NEGATORS.has(t[i]) && !used.has(i) ? (used.add(i), true) : false);
    for (let i = 0; i < t.length; i++) {
      const w = t[i];
      const p = POSITIVE.has(w), n = NEGATIVE.has(w);
      if (!p && !n) continue;
      const flipped = (i >= 1 && take(i - 1)) || (i >= 2 && take(i - 2)) || (i + 1 < t.length && AFTER.has(t[i + 1]) && take(i + 1));
      if (p !== flipped) pos++; else neg++;
    }
  }
  const total = pos + neg;
  return total ? (pos - neg) / total : 0;
}

export const MIN_WEEK_ENTRIES = 2;
export type WeekMood = { weekStart: string; mean: number; count: number };
export type MoodInput = { date: string; text: string };

/** Mean score for each of the last `weeks` weeks (Monday starts, ending with the week of `today`); only weeks with at least MIN_WEEK_ENTRIES entries are returned (one entry would be a per-entry score), oldest first. Entries with no lexicon word still count as neutral (0). */
export function weeklyMood(entries: MoodInput[], today: string, weeks = 6): WeekMood[] {
  const current = monday(today);
  const starts: string[] = [];
  for (let i = weeks - 1; i >= 0; i--) starts.push(addDays(current, -7 * i));
  const sums = new Map<string, { sum: number; count: number }>(starts.map((s) => [s, { sum: 0, count: 0 }]));
  for (const e of entries) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date) || e.date > today) continue;
    const bucket = sums.get(monday(e.date));
    if (!bucket) continue;
    bucket.sum += scoreText(e.text);
    bucket.count++;
  }
  return starts.flatMap((weekStart) => {
    const b = sums.get(weekStart)!;
    return b.count >= MIN_WEEK_ENTRIES ? [{ weekStart, mean: Math.round((b.sum / b.count) * 1000) / 1000, count: b.count }] : [];
  });
}

export const moodKey = (owner: string) => `kaivo.mood.v1.${owner}`;

/** Parse stored aggregates; anything malformed is dropped. */
export function parseMood(raw: string | null): WeekMood[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.flatMap((w) => {
      const o = w as Record<string, unknown>;
      return o && typeof o.weekStart === 'string' && typeof o.mean === 'number' && typeof o.count === 'number' && Number.isFinite(o.mean) && o.count > 0
        ? [{ weekStart: o.weekStart, mean: Math.max(-1, Math.min(1, o.mean)), count: o.count }] : [];
    });
  } catch { return []; }
}
