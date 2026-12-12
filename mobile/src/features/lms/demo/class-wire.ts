// What the class server and the app say to each other (spec 031, Task 9; backend migration 202612120001_lms_demo.sql).
// Pure: the call itself is passed in, so tests need no server. Nothing the server sends is trusted before it is checked.
import { codeReady } from '../class-code.ts';
import type { AttemptQuestion, FileKind } from '../types.ts';
import { many } from '../view.ts';

/** Exactly the keys that the server accepts: one more or one less is refused. There is no place for a correct answer, an
 *  attachment or student work. `week` is counted as if the demo had started in the week the item opens, because the
 *  demos on two phones may have started in different weeks (see class-sync.ts). */
export type ClassItem = {
  id: string; courseId: string; week: number; type: 'assignment' | 'project' | 'quiz' | 'notice'; title: string; note: string;
  opens: number | null; due: number | null; marks: number | null; fileTypes: FileKind[]; allowLate: boolean; group: string | null;
  hasFile: boolean; quiz: { minutes: number; questions: AttemptQuestion[] } | null;
};
/** The teacher's own class. `ids` is everything on the server now, oldest first. No code: there is no class. */
export type MyClass = { code: string | null; ids: string[] };
export type ClassRead = { status: 'ok'; version: number; ids: string[]; items: ClassItem[] } | { status: 'not-found' } | { status: 'limited'; retryAt: number };

export interface ClassLink {
  mine(): Promise<MyClass>;                  // makes the class when there is none
  save(item: ClassItem): Promise<MyClass>;
  remove(ids: string[]): Promise<MyClass>;   // never makes a class
  read(code: string, since: number): Promise<ClassRead>;
}
/** `unreachable`: nothing answered. */
export type CallError = { hint?: string | null; code?: string | null; unreachable: boolean };
export type Call = (name: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: CallError | null }>;

type Session = { owner: string | null; error: unknown };
type Answer = { data: unknown; error: { hint?: string | null; code?: string | null } | null; status?: number };
/** One call for one account. `ms` is for all of it: reading the session may refresh it over the network first. After that
 *  nothing more is sent. Without a connection the answer is "unreachable", never "sign in".
 *  When another account signed in nothing is sent, so its class can never get this one's work. */
export const createCall = ({ owner, session, rpc, isNetworkError, ms }: {
  owner: string; session: () => Promise<Session>; rpc: (name: string, args: Record<string, unknown> | undefined, stop: AbortSignal) => Promise<Answer>;
  isNetworkError: (error: unknown, status?: number) => boolean; ms: number;
}): Call => async (name, args) => {
  const stop = new AbortController(), unreachable = { data: null, error: { unreachable: true } };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<typeof unreachable>((done) => { timer = setTimeout(() => { stop.abort(); done(unreachable); }, ms); });
  const work = async () => {
    try {
      const { owner: now, error: failed } = await session();
      if (failed && isNetworkError(failed)) return unreachable;
      if (now !== owner) return { data: null, error: { code: '28000', unreachable: false } };
      if (stop.signal.aborted) return unreachable;
      const { data, error, status } = await rpc(name, args, stop.signal);
      return { data, error: error && { hint: error.hint, code: error.code, unreachable: isNetworkError(error, status) } };
    } catch (e) { return isNetworkError(e) ? unreachable : { data: null, error: { unreachable: false } }; }
  };
  try { return await Promise.race([work(), late]); } finally { clearTimeout(timer); }
};

/** refused: this item will never be accepted as it is. Everything else can be tried again later. */
export type Reason = 'offline' | 'account' | 'refused' | 'full' | 'server';
export class ClassError extends Error {
  readonly reason: Reason;
  constructor(reason: Reason, message: string) { super(message); this.reason = reason; }
}
export const OFFLINE = "Couldn't reach the server. Try again.";
const BROKEN = 'Something went wrong. Try again.';
export const HINTS: Record<string, [Reason, string]> = {
  BAD_ITEM: ['refused', 'This could not be sent to students.'],
  BAD_QUESTION: ['refused', 'A question in this quiz could not be sent to students.'],
  ITEM_TOO_LARGE: ['refused', 'This is too large to send to students.'],
  HAS_ANSWERS: ['refused', 'This was not sent, because it held the correct answers.'],
  CLASS_FULL: ['full', 'A class can have up to 50 items, so the newest ones were not sent.'],
  NO_CODE_FREE: ['server', 'No class code is free now. Try again later.'],
  BAD_CODE: ['server', 'Enter the 6 digits of the class code.'],
  BAD_IDS: ['server', BROKEN],
};
export function classError(error: CallError): ClassError {
  if (error.unreachable) return new ClassError('offline', OFFLINE);
  if (error.code === '28000') return new ClassError('account', 'Sign in with Google to use a class code.');
  const known = error.hint ? HINTS[error.hint] : undefined;
  return known ? new ClassError(...known) : new ClassError('server', BROKEN);
}
/** Why a code cannot be joined, or null. */
export function joinProblem(read: ClassRead, now: number): string | null {
  if (read.status === 'not-found') return 'No class has this code. Check it with your teacher.';
  if (read.status === 'limited') return `Too many wrong codes. Try again in ${many(Math.max(1, Math.ceil((read.retryAt - now) / 60_000)), 'minute')}.`;
  return null;
}

// ---- checks ----

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isId = (v: unknown): v is string => isStr(v) && /^[A-Za-z0-9_-]{1,100}$/.test(v);
const numOrNull = (v: unknown): v is number | null => v === null || isNum(v);
const listOf = <T>(v: unknown, ok: (x: unknown) => x is T): v is T[] => Array.isArray(v) && v.every(ok);
const FILES = ['pdf', 'docx', 'pptx', 'jpg', 'png', 'zip', 'cpp'];
const isFileKind = (v: unknown): v is FileKind => FILES.includes(v as string);

function toQuestion(v: unknown): AttemptQuestion | null {
  if (!isObj(v) || !isId(v.id) || !isStr(v.text) || !listOf(v.options, isStr) || !isNum(v.marks)) return null;
  const { id, kind, text, options, marks } = v;
  return kind === 'choice' || kind === 'truefalse' || kind === 'short' ? { id, kind, text, options, marks } : null;
}
/** Only the known fields, or null when something is wrong. */
export function toClassItem(v: unknown): ClassItem | null {
  if (!isObj(v)) return null;
  const { id, courseId, week, type, title, note, opens, due, marks, fileTypes, allowLate, group, hasFile } = v;
  if (!isId(id) || !isId(courseId) || !isNum(week) || !isStr(title) || !isStr(note) || !numOrNull(opens) || !numOrNull(due) || !numOrNull(marks)
    || !listOf(fileTypes, isFileKind) || typeof allowLate !== 'boolean' || typeof hasFile !== 'boolean' || !(group === null || isStr(group))) return null;
  const item = { id, courseId, week, title, note, opens, due, marks, fileTypes, allowLate, group, hasFile };
  if (type !== 'quiz') return type === 'assignment' || type === 'project' || type === 'notice' ? { ...item, type, quiz: null } : null;
  if (!isObj(v.quiz) || !isNum(v.quiz.minutes) || !Array.isArray(v.quiz.questions)) return null;
  const questions = v.quiz.questions.map(toQuestion).filter((q) => q !== null);
  return questions.length && questions.length === v.quiz.questions.length ? { ...item, type, quiz: { minutes: v.quiz.minutes, questions } } : null;
}
function toMine(v: unknown): MyClass {
  if (isObj(v) && listOf(v.ids, isId) && (v.code === null || (isStr(v.code) && codeReady(v.code)))) return { code: v.code, ids: v.ids };
  throw new ClassError('server', BROKEN);
}
function toRead(v: unknown): ClassRead {
  if (isObj(v)) {
    if (v.status === 'not-found') return { status: 'not-found' };
    if (v.status === 'limited' && isNum(v.retryAt)) return { status: 'limited', retryAt: v.retryAt };
    // One item that cannot be read is left out, so it never hides the others.
    if (v.status === 'ok' && isNum(v.version) && listOf(v.ids, isId) && Array.isArray(v.items)) {
      return { status: 'ok', version: v.version, ids: v.ids, items: v.items.map(toClassItem).filter((i) => i !== null) };
    }
  }
  throw new ClassError('server', BROKEN);
}

export function createLink(call: Call): ClassLink {
  const ask = async (name: string, args?: Record<string, unknown>) => {
    const { data, error } = await call(name, args);
    if (error) throw classError(error);
    return data;
  };
  return {
    mine: async () => toMine(await ask('lms_demo_class')),
    save: async (item) => toMine(await ask('lms_demo_save', { item })),
    remove: async (ids) => toMine(await ask('lms_demo_remove', { ids })),
    read: async (code, since) => toRead(await ask('lms_demo_read', { code, since })),
  };
}
