// Pure demo state and reducers for the LMS demo (spec 031). No React or React Native imports.
// Derived status and published are NOT trusted from storage: always read items through resolveItem(state, item, now).
// Reducers return the same state object when nothing changes (refused or repeated operation).
import type {
  Attempt, LmsDraft, LmsItem, LmsPublishStatus, LmsView, LmsWorkStatus, Question,
} from '../types.ts';
import { acceptsFiles, closedAfterDue, isWorkType, notOpenYet, pastDue } from '../rules.ts';

type Submission = NonNullable<LmsItem['submission']>;

export type DemoState = {
  version: 1;
  owner: string;
  startedAt: number;
  view: LmsView;
  items: LmsItem[];
  submissions: Record<string, Submission>;
  attempts: Record<string, Attempt>;       // keyed by item id: one attempt per quiz
  drafts: LmsDraft[];
  downloads: string[];                     // item ids saved for offline
  operations: string[];                    // submit and publish operation ids already applied
  questions: Record<string, Question[]>;   // full quiz questions (with answers) by item id
};

const MINUTE = 60_000;
/** The demo student's group (spec 031 seed: Group A). */
export const DEMO_GROUP = 'Group A';

export const emptyDemo = (owner: string, now: number): DemoState => ({
  version: 1, owner, startedAt: now, view: 'learn', items: [], submissions: {}, attempts: {},
  drafts: [], downloads: [], operations: [], questions: {},
});

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const numOrNull = (v: unknown): boolean => v === null || isNum(v);
const strOrNull = (v: unknown): boolean => v === null || isStr(v);
const strArr = (v: unknown): boolean => Array.isArray(v) && v.every(isStr);
const ITEM_TYPES = ['material', 'link', 'notice', 'assignment', 'project', 'quiz'];
const PUBLISHED = ['draft', 'scheduled', 'live', 'closed'];
const KINDS = ['choice', 'truefalse', 'short'];

const okPicked = (v: unknown): boolean => v === null || (isObj(v) && isStr(v.uri) && isStr(v.name) && isNum(v.size));
const okSub = (v: unknown): boolean =>
  isObj(v) && isNum(v.at) && Array.isArray(v.files) && v.files.every((f) => isObj(f) && isStr(f.name) && isNum(f.size));
const okQuestionBase = (v: unknown): v is Record<string, unknown> =>
  isObj(v) && isStr(v.id) && KINDS.includes(v.kind as string) && isStr(v.text) && strArr(v.options) && isNum(v.marks);
export const okQuestion = (v: unknown): boolean => okQuestionBase(v) && isStr(v.correct) && typeof v.reviewed === 'boolean';
export const okItem = (v: unknown): boolean =>
  isObj(v) && isStr(v.id) && isStr(v.courseId) && isNum(v.week) && ITEM_TYPES.includes(v.type as string) && isStr(v.title)
  && isStr(v.note) && numOrNull(v.opens) && numOrNull(v.due) && PUBLISHED.includes(v.published as string)
  && strArr(v.fileTypes) && isNum(v.maxBytes) && typeof v.allowLate === 'boolean' && strOrNull(v.group) && numOrNull(v.marks)
  && okPicked(v.attachment) && (v.submission === null || okSub(v.submission))
  && (v.quiz === null || (isObj(v.quiz) && isNum(v.quiz.minutes) && isNum(v.quiz.questions)))
  && (v.file === null || (isObj(v.file) && isStr(v.file.id) && isStr(v.file.name) && Array.isArray(v.file.pages)
    && v.file.pages.every((p) => isObj(p) && isStr(p.title) && strArr(p.lines)
      && (p.code === undefined || strArr(p.code)) && (p.after === undefined || strArr(p.after))) && typeof v.file.downloaded === 'boolean'));
const okDraft = (v: unknown): boolean =>
  isObj(v) && isStr(v.id) && ['assignment', 'project', 'quiz'].includes(v.type as string) && isStr(v.courseId) && isNum(v.week)
  && isStr(v.title) && isStr(v.note) && okPicked(v.attachment) && numOrNull(v.opens) && numOrNull(v.due) && numOrNull(v.marks)
  && strArr(v.fileTypes) && typeof v.allowLate === 'boolean' && typeof v.notify === 'boolean' && strOrNull(v.group)
  && numOrNull(v.minutes) && Array.isArray(v.questions) && v.questions.every(okQuestion) && isNum(v.updatedAt);
const okAttempt = (v: unknown): boolean =>
  isObj(v) && isStr(v.id) && isStr(v.itemId) && isNum(v.startedAt) && isNum(v.endsAt) && numOrNull(v.finishedAt)
  && isObj(v.answers) && Object.values(v.answers).every(isStr) && Array.isArray(v.questions) && v.questions.every(okQuestionBase);

/** Parse stored JSON. Corrupt data, another owner or an unknown version gives null ("demo is off"). Never throws.
 *  A parsed state is safe for every reducer and validator. `correct` is stripped from stored attempt questions. */
export function parseDemo(raw: unknown, owner: string): DemoState | null {
  try {
    const v: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!isObj(v) || v.version !== 1 || v.owner !== owner) return null;
    if (!isNum(v.startedAt) || (v.view !== 'learn' && v.view !== 'teach')) return null;
    if (!Array.isArray(v.items) || !v.items.every(okItem)) return null;
    if (!Array.isArray(v.drafts) || !v.drafts.every(okDraft)) return null;
    if (!strArr(v.downloads) || !strArr(v.operations)) return null;
    if (!isObj(v.submissions) || !Object.values(v.submissions).every(okSub)) return null;
    if (!isObj(v.questions) || !Object.values(v.questions).every((b) => Array.isArray(b) && b.every(okQuestion))) return null;
    if (!isObj(v.attempts) || !Object.values(v.attempts).every(okAttempt)) return null;
    const attempts: Record<string, Attempt> = {};
    for (const [k, a] of Object.entries(v.attempts as Record<string, Attempt>)) {
      attempts[k] = { ...a, questions: a.questions.map(({ id, kind, text, options, marks }) => ({ id, kind, text, options, marks })) };
    }
    return { ...(v as unknown as DemoState), attempts };
  } catch {
    return null;
  }
}

/** A quiz attempt that has finished, or whose time is over. */
export const attemptEnded = (a: Attempt, now: number): boolean => a.finishedAt != null || now > a.endsAt;
export const attemptOpen = (a: Attempt | null | undefined, now: number): boolean => !!a && !attemptEnded(a, now);

/** First match wins. A quiz attempt that ended counts as the submission (at finish time, or at endsAt). */
export function workStatus(
  item: LmsItem, submission: LmsItem['submission'], attempt: Attempt | null, now: number,
): LmsWorkStatus {
  if (!isWorkType(item.type)) return 'none';
  let sub = submission;
  if (!sub && item.type === 'quiz' && attempt && attemptEnded(attempt, now)) {
    sub = { at: attempt.finishedAt ?? attempt.endsAt, files: [] };
  }
  if (sub) return pastDue(item, sub.at) ? 'late' : 'submitted';
  if (attemptOpen(attempt, now)) return 'in-progress';
  if (notOpenYet(item, now)) return 'not-open';
  if (closedAfterDue(item, now)) return 'closed';
  return 'todo';
}

export function publishStatus(item: Pick<LmsItem, 'published' | 'opens' | 'due' | 'allowLate' | 'type'>, now: number): LmsPublishStatus {
  if (item.published === 'draft') return 'draft';
  if (notOpenYet(item, now)) return 'scheduled';
  if (closedAfterDue(item, now)) return 'closed';
  return 'live';
}

/** Teachers see everything. Students never see drafts or another group's project (or its notice). */
export function visibleTo(view: LmsView, item: LmsItem, group: string | null): boolean {
  if (view === 'teach') return true;
  if (item.published === 'draft') return false;
  if (item.group !== null && item.group !== group) return false; // projects, and the notices published with them
  return true;
}

/** An item with live status, publish status and submission filled in from the state. */
export function resolveItem(state: DemoState, item: LmsItem, now: number): LmsItem {
  const submission = state.submissions[item.id] ?? item.submission ?? null;
  const attempt = state.attempts[item.id] ?? null;
  return {
    ...item,
    submission,
    status: workStatus(item, submission, attempt, now),
    published: publishStatus(item, now),
  };
}

export const MAX_OPERATIONS = 200;
const withOp = (s: DemoState, operation: string): string[] => [...s.operations, operation].slice(-MAX_OPERATIONS);

export function applySubmit(
  s: DemoState, itemId: string, files: { name: string; size: number }[], operation: string, now: number,
): DemoState {
  if (s.operations.includes(operation)) return s;
  const item = s.items.find((i) => i.id === itemId);
  if (!item || !visibleTo('learn', item, DEMO_GROUP) || files.length === 0) return s;
  if (!acceptsFiles({ ...item, submission: s.submissions[itemId] ?? item.submission }, now)) return s;
  const submission: Submission = { at: now, files: files.map((f) => ({ name: f.name, size: f.size })) };
  return { ...s, submissions: { ...s.submissions, [itemId]: submission }, operations: withOp(s, operation) };
}

/** One attempt per quiz. An existing attempt (open or ended) is kept; the source returns it. */
export function applyStart(s: DemoState, itemId: string, attemptId: string, now: number): DemoState {
  const item = s.items.find((i) => i.id === itemId);
  const bank = s.questions[itemId];
  if (!item || item.type !== 'quiz' || !item.quiz || !bank || bank.length === 0) return s;
  if (s.attempts[itemId]) return s;
  if (!visibleTo('learn', item, DEMO_GROUP)) return s;
  if (notOpenYet(item, now) || closedAfterDue(item, now)) return s;
  if (item.quiz.minutes <= 0) return s;
  const byTime = now + item.quiz.minutes * MINUTE;
  const endsAt = item.due != null ? Math.min(byTime, item.due) : byTime;
  const attempt: Attempt = {
    id: attemptId, itemId, startedAt: now, endsAt, answers: {}, finishedAt: null,
    questions: bank.map(({ id, kind, text, options, marks }) => ({ id, kind, text, options: [...options], marks })),
  };
  return { ...s, attempts: { ...s.attempts, [itemId]: attempt } };
}

const findAttempt = (s: DemoState, attemptId: string): Attempt | undefined =>
  Object.values(s.attempts).find((a) => a.id === attemptId);

/** Answers after endsAt, or after finishing, are refused. Only known question ids are kept. */
export function applyAnswers(s: DemoState, attemptId: string, answers: Record<string, string>, now: number): DemoState {
  const a = findAttempt(s, attemptId);
  if (!a || attemptEnded(a, now)) return s;
  const known = new Set(a.questions.map((q) => q.id));
  const merged = { ...a.answers };
  for (const [id, v] of Object.entries(answers)) if (known.has(id)) merged[id] = v;
  return { ...s, attempts: { ...s.attempts, [a.itemId]: { ...a, answers: merged } } };
}

/** Finishing is final. After endsAt the attempt is finished at endsAt with the last saved answers. */
export function applyFinish(s: DemoState, attemptId: string, now: number): DemoState {
  const a = findAttempt(s, attemptId);
  if (!a || a.finishedAt != null) return s;
  return { ...s, attempts: { ...s.attempts, [a.itemId]: { ...a, finishedAt: Math.min(now, a.endsAt) } } };
}

const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;

/** Publishing the same operation id twice, or the same draft twice, changes nothing. */
export function applyPublish(s: DemoState, draft: LmsDraft, operation: string, now: number): { state: DemoState; item: LmsItem | null } {
  if (s.operations.includes(operation)) {
    return { state: s, item: s.items.find((i) => i.id === draft.id) ?? null };
  }
  if (s.items.some((i) => i.id === draft.id)) return { state: s, item: s.items.find((i) => i.id === draft.id) ?? null };
  const isQuiz = draft.type === 'quiz';
  const base: LmsItem = {
    id: draft.id, courseId: draft.courseId, week: draft.week, type: draft.type, title: draft.title.trim(), note: draft.note,
    opens: draft.opens, due: draft.due, status: 'todo', published: 'live', file: null, attachment: draft.attachment ? { ...draft.attachment } : null,
    marks: draft.marks, fileTypes: isQuiz ? [] : [...draft.fileTypes], maxBytes: DEFAULT_MAX_BYTES, allowLate: draft.allowLate,
    group: draft.type === 'project' ? draft.group : null,
    quiz: isQuiz ? { minutes: draft.minutes ?? 0, questions: draft.questions.length } : null,
    submission: null,
  };
  const items = [...s.items, base]; // derived status/published are computed on read via resolveItem
  const item = resolveItem(s, base, now);
  if (draft.notify) {
    items.push({
      id: `${draft.id}-notice`, courseId: draft.courseId, week: 0, type: 'notice', title: `New: ${base.title}`, note: '',
      opens: null, due: null, status: 'none', published: 'live', file: null, attachment: null, marks: null, fileTypes: [],
      maxBytes: DEFAULT_MAX_BYTES, allowLate: false, group: base.group, quiz: null, submission: null,
    });
  }
  const questions = isQuiz ? { ...s.questions, [draft.id]: draft.questions.map((q) => ({ ...q, options: [...q.options] })) } : s.questions;
  return {
    state: { ...s, items, questions, drafts: s.drafts.filter((d) => d.id !== draft.id), operations: withOp(s, operation) },
    item,
  };
}

export function applyDraft(s: DemoState, draft: LmsDraft, now: number): DemoState {
  const saved = {
    ...draft, updatedAt: now, fileTypes: [...draft.fileTypes], attachment: draft.attachment ? { ...draft.attachment } : null,
    questions: draft.questions.map((q) => ({ ...q, options: [...q.options] })),
  };
  const has = s.drafts.some((d) => d.id === draft.id);
  return { ...s, drafts: has ? s.drafts.map((d) => (d.id === draft.id ? saved : d)) : [...s.drafts, saved] };
}

export function applyDeleteDraft(s: DemoState, id: string): DemoState {
  if (!s.drafts.some((d) => d.id === id)) return s;
  return { ...s, drafts: s.drafts.filter((d) => d.id !== id) };
}
