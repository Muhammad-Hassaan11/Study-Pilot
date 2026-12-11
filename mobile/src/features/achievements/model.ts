// Pure achievements engine (spec 027/028). No React or React Native imports so it runs under node --test.
// Badges count actions only, never money. There are no streak badges (owner decision).
// Dropped: "Deadline hero" (planner deadlines store only a `done` flag, no completion time, so
// "done before due" cannot be judged truthfully).

export type AchievementData = {
  cvCount: number;
  longestRunMeters: number;
  clubCount: number;
  examCount: number;
  interviewCount: number;
  totalMeters: number;
  journalCount: number;
  expenseCount: number;
};
export type BadgeDef = {
  id: string;
  name: string;
  icon: string;
  description: string;
  target: number;
  /** 'm' = metres (UI shows km); 'count' = plain count. */
  unit: 'm' | 'count';
  progress: (data: AchievementData) => number;
};
export type Unlocked = Record<string, number>;
export type Earned = { badge: BadgeDef; unlockedAt: number };
export type Next = { badge: BadgeDef; current: number; target: number };

export const emptyData = (): AchievementData => ({ cvCount: 0, longestRunMeters: 0, clubCount: 0, examCount: 0, interviewCount: 0, totalMeters: 0, journalCount: 0, expenseCount: 0 });

const count = (n: number) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

export const badges: BadgeDef[] = [
  { id: 'cv-ready', name: 'CV ready', icon: 'document', description: 'Create your first CV.', target: 1, unit: 'count', progress: (d) => count(d.cvCount) },
  { id: 'first-exam', name: 'First exam added', icon: 'calendar', description: 'Add your first exam to the planner.', target: 1, unit: 'count', progress: (d) => count(d.examCount) },
  { id: 'exam-ready', name: 'Exam ready', icon: 'calendar', description: 'Add 5 exams to the planner.', target: 5, unit: 'count', progress: (d) => count(d.examCount) },
  { id: 'club-member', name: 'Joined a club', icon: 'people', description: 'Join a club.', target: 1, unit: 'count', progress: (d) => count(d.clubCount) },
  { id: 'first-interview', name: 'First interview', icon: 'briefcase', description: 'Move a career application to the Interview stage.', target: 1, unit: 'count', progress: (d) => count(d.interviewCount) },
  // Target is in metres; the UI formats km.
  { id: 'first-5k', name: 'First 5 km', icon: 'chart', description: 'Record a single run of at least 5 km.', target: 5000, unit: 'm', progress: (d) => count(d.longestRunMeters) },
  { id: 'distance-50', name: '50 km', icon: 'chart', description: 'Record 50 km in total across your activities.', target: 50000, unit: 'm', progress: (d) => count(d.totalMeters) },
  { id: 'journal-writer', name: 'Journal writer', icon: 'book', description: 'Write 10 journal entries.', target: 10, unit: 'count', progress: (d) => count(d.journalCount) },
  // Counts entries only, never amounts.
  { id: 'money-keeper', name: 'Money keeper', icon: 'wallet', description: 'Log 30 expenses in Hisaab.', target: 30, unit: 'count', progress: (d) => count(d.expenseCount) },
];

/** Build data from sources that may be unknown (null/undefined = failed or not loaded): unknown counts as 0, so only its badges stay locked. */
export const dataFrom = (partial: { [K in keyof AchievementData]?: number | null }): AchievementData => {
  const out = emptyData();
  for (const key of Object.keys(out) as (keyof AchievementData)[]) {
    const v = partial[key];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[key] = v;
  }
  return out;
};

export const progressOf = (badge: BadgeDef, data: AchievementData) => Math.min(badge.target, Math.max(0, badge.progress(data)));

/** Corrupt or unexpected storage reads as empty; null means "never stored" (first run). */
export function parseUnlocked(raw: string | null): Unlocked | null {
  if (raw === null || raw === undefined) return null;
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const out: Unlocked = {};
    for (const [id, at] of Object.entries(value as Record<string, unknown>)) if (typeof at === 'number' && Number.isFinite(at) && at > 0) out[id] = at;
    return out;
  } catch {
    return null;
  }
}

/**
 * Merge new unlocks into the stored map. Once unlocked, always unlocked (REQ-ACH-003).
 * `stored === null` is a first run: unlocks are recorded as a backfill and NOT reported as new.
 */
export function reconcile(data: AchievementData, stored: Unlocked | null, now: number, defs: BadgeDef[] = badges) {
  const map: Unlocked = { ...(stored ?? {}) };
  const fresh: string[] = [];
  for (const badge of defs) {
    if (map[badge.id] === undefined && badge.progress(data) >= badge.target) {
      map[badge.id] = now;
      if (stored !== null) fresh.push(badge.id);
    }
  }
  const changed = stored === null || fresh.length > 0 || Object.keys(map).length !== Object.keys(stored).length;
  return { map, fresh, changed };
}

/** Earned badges (newest first) and the locked badge closest to completion. */
export function evaluate(data: AchievementData, unlocked: Unlocked, defs: BadgeDef[] = badges) {
  const earned: Earned[] = defs
    .filter((b) => unlocked[b.id] !== undefined)
    .map((badge) => ({ badge, unlockedAt: unlocked[badge.id] }))
    .sort((a, b) => b.unlockedAt - a.unlockedAt || defs.indexOf(b.badge) - defs.indexOf(a.badge));
  let next: Next | null = null;
  let best = -1;
  for (const badge of defs) {
    if (unlocked[badge.id] !== undefined) continue;
    const current = progressOf(badge, data);
    const ratio = current / badge.target;
    if (ratio > best) {
      best = ratio;
      next = { badge, current, target: badge.target };
    }
  }
  return { earned, latest: earned[0] ?? null, next };
}

export type BadgeProgress = { badge: BadgeDef; current: number; target: number; unlockedAt: number | null };
/** Every badge with progress: unlocked first (newest first), then locked by progress ratio descending (catalog order breaks ties). */
export function progressAll(data: AchievementData, unlocked: Unlocked, defs: BadgeDef[] = badges): BadgeProgress[] {
  const rows = defs.map((badge, index) => {
    const at = unlocked[badge.id];
    const done = at !== undefined;
    return { index, row: { badge, current: done ? badge.target : progressOf(badge, data), target: badge.target, unlockedAt: done ? at : null } };
  });
  rows.sort((a, b) => {
    const au = a.row.unlockedAt, bu = b.row.unlockedAt;
    if (au !== null || bu !== null) return au === null ? 1 : bu === null ? -1 : bu - au || a.index - b.index;
    return b.row.current / b.row.target - a.row.current / a.row.target || a.index - b.index;
  });
  return rows.map((r) => r.row);
}

/** Pending unlock toasts, owner-tagged. Pure helpers; the provider holds the module-level instance. */
export type Pending = { owner: string; ids: string[] };
export const emptyPending: Pending = { owner: '', ids: [] };
/** Adds ids (deduped, order kept). A different owner replaces the queue. Returns the same object when nothing changes. */
export function enqueueUnlocks(q: Pending, owner: string, ids: string[]): Pending {
  if (!owner) return q;
  const base = q.owner === owner ? q.ids : [];
  const add = ids.filter((id, i) => !base.includes(id) && ids.indexOf(id) === i);
  if (!add.length && q.owner === owner) return q;
  return { owner, ids: [...base, ...add] };
}
/** Removes only the given ids for that owner. */
export function dequeueUnlocks(q: Pending, owner: string, ids: string[]): Pending {
  if (q.owner !== owner || !ids.some((id) => q.ids.includes(id))) return q;
  return { owner, ids: q.ids.filter((id) => !ids.includes(id)) };
}
export const pendingFor = (q: Pending, owner: string, none: string[]): string[] => (owner && q.owner === owner ? q.ids : none);

export const achievementsKey = (owner: string) => `kaivo.achievements.v1.${owner}`;

/** State tagged with the owner it was loaded for; stale owners read as missing. */
export type Tagged<T> = { owner: string; value: T };
export const forOwner = <T,>(state: Tagged<T> | null | undefined, owner: string): T | undefined => (state && owner && state.owner === owner ? state.value : undefined);

// Source readers (pure, tolerant of malformed rows).
export const longestRunMeters = (saved: { kind?: string; meters?: number; state?: string }[]) =>
  saved.reduce((best, s) => (s?.kind === 'Run' && s.state !== 'recording' && s.state !== 'paused' && typeof s.meters === 'number' && s.meters > best ? s.meters : best), 0);
export const totalMeters = (saved: { meters?: number; state?: string }[]) =>
  saved.reduce((sum, s) => (s && s.state !== 'recording' && s.state !== 'paused' && typeof s.meters === 'number' && s.meters > 0 ? sum + s.meters : sum), 0);
export const countJournal = (entries: { deleted?: boolean; draft?: boolean }[]) => entries.filter((e) => e && !e.deleted && !e.draft).length;
export const countExams = (deadlines: { type?: string }[]) => deadlines.filter((d) => d?.type === 'Exam').length;
export const countInterviews = (apps: { deleted?: boolean; status?: string; activity?: { kind?: string; to?: string }[] }[]) =>
  apps.filter((a) => !a?.deleted && (a.status === 'Interview' || a.status === 'Offer' || (a.activity ?? []).some((x) => x?.kind === 'status' && x.to === 'Interview'))).length;
