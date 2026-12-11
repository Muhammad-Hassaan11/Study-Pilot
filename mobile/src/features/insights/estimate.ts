// Personal estimates (spec 029 Task 2). Plain statistics over the student's own history, pure and
// testable in Node. Nothing here reads storage, the clock or the network.
export const DAY = 86400000;
export const MIN_SAMPLES = 3;
export const MIN_OPENS = 5;
const RETENTION = 30 * DAY;
const MAX_DONE = 500;
const MAX_OPENS = 200;

export type DoneEntry = { kind?: string; course?: string; createdAt?: number; firstSeenAt: number; completedAt?: number };
export type DoneStore = Record<string, DoneEntry>;
export type Sample = { kind: string; course: string; days: number };
export type Open = { at: number; hour: number };

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

export function parseDone(raw: string | null | undefined): DoneStore {
  try {
    const value = JSON.parse(raw ?? '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    const out: DoneStore = {};
    for (const [id, e] of Object.entries(value as Record<string, unknown>)) {
      const entry = e as Partial<DoneEntry> | null;
      if (!entry || !num(entry.firstSeenAt)) continue;
      out[id] = { firstSeenAt: entry.firstSeenAt, ...(typeof entry.kind === 'string' ? { kind: entry.kind } : {}), ...(typeof entry.course === 'string' ? { course: entry.course } : {}), ...(num(entry.createdAt) ? { createdAt: entry.createdAt } : {}), ...(num(entry.completedAt) ? { completedAt: entry.completedAt } : {}) };
    }
    return out;
  } catch { return {}; }
}

/** Fold the current deadline list into the store. Returns the same object when nothing changed.
 *  A deadline already done when first seen has no known start, so it is skipped and adds no sample. */
// Note: first-seen time is when this device first saw the deadline (Deadline has no createdAt), so a
// deadline created elsewhere and synced later makes the estimate understate effort. Known limitation.
export type Observed = { id: string; done: boolean; type: string; courseId: string };
export function observeDeadlines(store: DoneStore, deadlines: Observed[], now: number): DoneStore {
  let next = store;
  const edit = () => { if (next === store) next = { ...store }; };
  for (const d of deadlines) {
    const prior = store[d.id];
    if (!prior) {
      if (!d.done) { edit(); next[d.id] = { kind: d.type, course: d.courseId, firstSeenAt: now }; }
    } else if (d.done && prior.completedAt === undefined) {
      edit(); next[d.id] = { ...prior, kind: d.type, course: d.courseId, completedAt: now };
    } else if (!d.done && prior.completedAt !== undefined) {
      edit(); next[d.id] = { kind: d.type, course: d.courseId, firstSeenAt: prior.firstSeenAt, ...(prior.createdAt !== undefined ? { createdAt: prior.createdAt } : {}) };
    } else if (!d.done && (prior.kind !== d.type || prior.course !== d.courseId)) {
      edit(); next[d.id] = { ...prior, kind: d.type, course: d.courseId };
    }
  }
  const ids = Object.keys(next);
  if (ids.length > MAX_DONE) {
    edit();
    ids.sort((a, b) => (next[a].completedAt ?? next[a].firstSeenAt) - (next[b].completedAt ?? next[b].firstSeenAt))
      .slice(0, ids.length - MAX_DONE).forEach(id => { delete next[id]; });
  }
  return next;
}

/** Samples come from the store, so deleted or later-edited deadlines keep the kind/course they had when
 *  completed. Old entries without kind/course fall back to the live deadline, or are skipped. */
export function samplesFrom(store: DoneStore, live: { id: string; type: string; courseId: string }[] = [], exclude?: string): Sample[] {
  const out: Sample[] = [];
  for (const [id, e] of Object.entries(store)) {
    if (e.completedAt === undefined || id === exclude) continue;
    const l = live.find(d => d.id === id);
    const kind = e.kind ?? l?.type, course = e.course ?? l?.courseId;
    if (kind === undefined || course === undefined) continue;
    const start = e.createdAt ?? e.firstSeenAt;
    if (e.completedAt < start) continue;
    out.push({ kind, course, days: (e.completedAt - start) / DAY });
  }
  return out;
}

export function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b), m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Whole days (at least 1). Same kind and course first; otherwise same kind across courses; otherwise null.
 *  Needs MIN_SAMPLES past deadlines in the chosen group. */
export function effortEstimate(samples: Sample[], kind: string, course: string): number | null {
  const same = samples.filter(s => s.kind === kind);
  const exact = same.filter(s => s.course === course);
  const group = exact.length >= MIN_SAMPLES ? exact : same.length >= MIN_SAMPLES ? same : null;
  return group ? Math.max(1, Math.round(median(group.map(s => s.days)))) : null;
}

export function parseOpens(raw: string | null | undefined, now: number): Open[] {
  try {
    const value = JSON.parse(raw ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((o): o is Open => !!o && num(o.at) && Number.isInteger(o.hour) && o.hour >= 0 && o.hour <= 23 && o.at > now - RETENTION).slice(-MAX_OPENS);
  } catch { return []; }
}

export function recordOpen(opens: Open[], at: number, hour: number): Open[] {
  return [...opens.filter(o => o.at > at - RETENTION), { at, hour }].slice(-MAX_OPENS);
}

/** Most common local hour of the last 30 days, or null below MIN_OPENS. Ties go to the later hour. */
export function reminderHour(opens: Open[], now: number): number | null {
  const recent = opens.filter(o => o.at > now - RETENTION && o.at <= now + DAY);
  if (recent.length < MIN_OPENS) return null;
  const counts = new Array<number>(24).fill(0);
  recent.forEach(o => { counts[o.hour]++; });
  let best = 0;
  for (let h = 1; h < 24; h++) if (counts[h] >= counts[best]) best = h;
  return best;
}

export function hourLabel(hour: number): string {
  return `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;
}
