// How the demo is stored (spec 031). Pure: no React or React Native imports.
// The model works on one combined DemoState; storage has two documents:
//  - shared: what teacher accounts on this phone published, the phone-wide start time, and the side each account
//    chose. Survives sign-out.
//  - own: one account's view, drafts, submissions, attempts, downloads and operations.
// Each document is read on its own, so a corrupt one never disables the other.
import type { LmsItem, LmsView, Question } from '../types.ts';
import { emptyDemo, okItem, okQuestion, parseDemo, type DemoState } from './model.ts';
import { moveWeek, weeksBetween, type Seed } from './seed.ts';

export const SHARED_KEY = 'studypilot.lms.demo.shared.v1';
export const SHARED_FOLDER = 'shared';
export const ownKey = (owner: string) => `studypilot.lms.demo.v1.${owner}`;
/** The demo of the side the account's role does not use now. It ends in the owner, so signing out clears it too. */
export const hiddenKey = (owner: string, view: LmsView) => `studypilot.lms.demo.hidden.v1.${view}.${owner}`;

export type SharedEntry = { owner: string; item: LmsItem; questions: Question[] };
/** Why the start time is here: every account on the phone then counts weeks from the same day, so an item
 *  published for week 14 is in week 14 for a student account that started the demo on another day. */
export type SharedDoc = { version: 1; startedAt: number; entries: SharedEntry[]; sides: Record<string, LmsView> };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Corrupt or unknown data gives null. One bad entry is dropped and the others are kept. Never throws. */
export function parseShared(raw: string | null): SharedDoc | null {
  try {
    const v: unknown = JSON.parse(raw ?? 'null');
    if (!isObj(v) || v.version !== 1 || typeof v.startedAt !== 'number' || !Number.isFinite(v.startedAt) || !Array.isArray(v.entries)) return null;
    const entries = v.entries.filter((e): e is SharedEntry => isObj(e) && typeof e.owner === 'string' && e.owner !== ''
      && okItem(e.item) && Array.isArray(e.questions) && e.questions.every(okQuestion) && (e.item as LmsItem).published !== 'draft');
    const sides = Object.fromEntries(Object.entries(isObj(v.sides) ? v.sides : {})
      .filter((e): e is [string, LmsView] => e[1] === 'learn' || e[1] === 'teach'));
    return { version: 1, startedAt: v.startedAt, entries, sides };
  } catch {
    return null;
  }
}

/** This account's document only. Items and question banks are never stored or trusted here. */
export const toOwn = (state: DemoState): DemoState => ({ ...state, items: [], questions: {} });
export function parseOwn(raw: string | null, owner: string): DemoState | null {
  const state = raw === null ? null : parseDemo(raw, owner);
  return state && toOwn(state);
}
export const newOwn = (owner: string, view: LmsView, startedAt: number): DemoState => ({ ...emptyDemo(owner, startedAt), view });

const withoutAnswers = (bank: Question[]): Question[] => bank.map((q) => ({ ...q, correct: '' }));

/** The combined state for one account. A teacher gets only what this account published, without any student's work.
 *  A student gets what every teacher account on the phone published, with the answers blanked. */
export function mergeDemo(own: DemoState, shared: SharedDoc | null, base: Seed): DemoState {
  const teach = own.view === 'teach', all = shared?.entries ?? [];
  const entries = teach ? all.filter((e) => e.owner === own.owner) : all;
  const questions: Record<string, Question[]> = {};
  for (const [id, bank] of Object.entries(base.questions)) questions[id] = teach ? bank : withoutAnswers(bank);
  for (const e of entries) if (e.item.type === 'quiz') questions[e.item.id] = teach ? e.questions : withoutAnswers(e.questions);
  const published = new Set(entries.map((e) => e.item.id));
  return {
    ...own,
    items: [
      ...base.items.map((i) => (teach && i.submission ? { ...i, submission: null } : i)),
      ...entries.map((e) => ({ ...e.item, submission: null })),
    ],
    questions,
    // If the app stopped between saving the published item and removing its draft, the draft goes here.
    drafts: own.drafts.filter((d) => !published.has(d.id)),
  };
}

/** Adds the items a publish created, recorded under the publishing account. */
export function addPublished(shared: SharedDoc, owner: string, before: DemoState, after: DemoState): SharedDoc {
  const known = new Set([...before.items, ...shared.entries.map((e) => e.item)].map((i) => i.id));
  const added = after.items.filter((i) => !known.has(i.id)).map((item) => ({ owner, item, questions: after.questions[item.id] ?? [] }));
  return added.length ? { ...shared, entries: [...shared.entries, ...added] } : shared;
}

/** The side an account chose is kept here until Remove demo, so signing out and in again does not ask a second time. */
export const withSide = (shared: SharedDoc, owner: string, view: LmsView): SharedDoc =>
  (shared.sides[owner] === view ? shared : { ...shared, sides: { ...shared.sides, [owner]: view } });
export function withoutSide(shared: SharedDoc, owner: string): SharedDoc {
  if (!(owner in shared.sides)) return shared;
  const { [owner]: _gone, ...sides } = shared.sides;
  return { ...shared, sides };
}

/** Reset, Remove and account deletion: take out everything one account published. */
export function withoutOwner(shared: SharedDoc, owner: string): { shared: SharedDoc; removed: SharedEntry[] } {
  const removed = shared.entries.filter((e) => e.owner === owner);
  return removed.length ? { shared: { ...shared, entries: shared.entries.filter((e) => e.owner !== owner) }, removed } : { shared, removed };
}

/** Moves the phone-wide start. Real dates stay; week numbers follow, so nothing lands in the wrong week. */
export const moveShared = (shared: SharedDoc, startedAt: number, zone: string): SharedDoc => ({
  ...shared, startedAt,
  entries: shared.entries.map((e) => ({ ...e, item: { ...e.item, week: moveWeek(e.item.week, shared.startedAt, startedAt, zone) } })),
});
/** Start and a student's Reset keep the phone's start while it is in the current week; an older one moves to now so the demo is not stale. */
export function startShared(shared: SharedDoc | null, now: number, zone: string): SharedDoc {
  if (!shared) return { version: 1, startedAt: now, entries: [], sides: {} };
  return weeksBetween(shared.startedAt, now, zone) === 0 ? shared : moveShared(shared, now, zone);
}
/** Drafts follow the phone's start, which another account may have moved. Without a shared document the own start counts. */
export function alignOwn(own: DemoState, shared: SharedDoc | null, zone: string): DemoState {
  if (!shared || shared.startedAt === own.startedAt) return own;
  return { ...own, startedAt: shared.startedAt, drafts: own.drafts.map((d) => ({ ...d, week: moveWeek(d.week, own.startedAt, shared.startedAt, zone) })) };
}
