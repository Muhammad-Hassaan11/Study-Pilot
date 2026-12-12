// Keeping a class the same on the teacher's and the students' phones (spec 031, Task 9). Pure: the link to the server is
// passed in. Both sides compare with the list of ids that the server sends every time, so a retry is always safe.
import { notOpenYet } from '../rules.ts';
import type { LmsItem, Picked, Question } from '../types.ts';
import { DEMO_MAX_BYTES } from '../validate.ts';
import { ClassError, toClassItem, type ClassItem, type ClassLink, type ClassRead, type MyClass } from './class-wire.ts';
import { DEMO_GROUP, type DemoState } from './model.ts';
import { moveWeek } from './seed.ts';
import type { SharedDoc } from './split.ts';

/** The student's document: the owner comes last, so signing out removes it with the student's other work. */
export const joinedKey = (owner: string) => `studypilot.lms.demo.class.v1.${owner}`;
/** The teacher's: it stays after signing out, as the published work itself does. */
export const outboxKey = (owner: string) => `studypilot.lms.demo.sent.v1.${owner}.phone`;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
/** Corrupt data, another owner or an unknown version gives null. Never throws. */
function parse(raw: string | null, owner: string): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(raw ?? 'null');
    return isObj(v) && v.version === 1 && v.owner === owner ? v : null;
  } catch { return null; }
}

// ---- what travels ----

/** One published item as it is sent: named fields only. The week is counted from the week it opens, so it is right on a
 *  phone whose demo started in another week, and it stays the same when this phone's dates move.
 *  Work that is open now goes without an opening time: the clock of a student's phone may be behind. */
export function toSend(item: LmsItem, questions: readonly Question[], startedAt: number, zone: string, now: number): ClassItem | null {
  const { id, courseId, type, title, note, due, marks, fileTypes, allowLate, group } = item, opens = notOpenYet(item, now) ? item.opens : null;
  if (item.published === 'draft' || type === 'material' || type === 'link') return null;
  const from = opens ?? due;
  const quiz = type === 'quiz' && item.quiz ? {
    minutes: item.quiz.minutes,
    // Only a choice question has options: for the others the list could give the answer away.
    questions: questions.map((q) => ({ id: q.id, kind: q.kind, text: q.text, options: q.kind === 'choice' ? [...q.options] : [], marks: q.marks })),
  } : null;
  return {
    id, courseId, week: from === null ? item.week : moveWeek(item.week, startedAt, from, zone), type, title, note, opens, due, marks,
    fileTypes: [...fileTypes], allowLate, group, hasFile: item.attachment !== null, quiz,
  };
}
/** Everything one account published on this phone, oldest first. */
export const published = (shared: SharedDoc | null, owner: string, zone: string, now: number): ClassItem[] => (shared?.entries ?? [])
  .filter((e) => e.owner === owner).map((e) => toSend(e.item, e.questions, shared!.startedAt, zone, now)).filter((i) => i !== null);

// ---- the teacher's phone ----

/** `ids`: what the server had at its last answer. `clear`: the teacher chose Reset or Remove. Then everything that is not
 *  published here goes once, also what an earlier installation of the app sent. Nothing else ever removes an item: work
 *  that is missing on this phone may only be unreadable, or be on a second phone of the same teacher. */
export type Outbox = { version: 1; owner: string; code: string | null; ids: string[]; clear: boolean };
export const emptyOutbox = (owner: string): Outbox => ({ version: 1, owner, code: null, ids: [], clear: false });
export function parseOutbox(raw: string | null, owner: string): Outbox {
  const v = parse(raw, owner);
  return v && (v.code === null || typeof v.code === 'string') && isIds(v.ids)
    ? { version: 1, owner, code: v.code, ids: v.ids, clear: v.clear === true } : emptyOutbox(owner);
}
/** Published on this phone and not on the server yet. */
export const unsent = (items: readonly ClassItem[], box: Outbox): ClassItem[] => items.filter((i) => !box.ids.includes(i.id));

const REMOVE_AT_ONCE = 50;
/** Makes the server the same as this phone. A class that ended gives a new code and an empty list, so everything goes
 *  again by itself. `items` is read again at every step; null means that this phone's work could not be read, and then
 *  nothing is removed and `clear` stays. `keep` stores the outbox after every answer.
 *  `make` is false after Remove demo: then items are only taken away and no class is made.
 *  Never fails because of the server: what did not work stays unsent. `problem` is null without a connection.
 *  `done`: the server answered everything. `left`: items it will not take, with the reason, so they are not
 *  sent again and again. */
export async function sendClass({ link, box, items, make, keep }: {
  link: ClassLink; box: Outbox; items: () => readonly ClassItem[] | null; make: boolean; keep: (box: Outbox) => Promise<void>;
}): Promise<{ box: Outbox; problem: string | null; done: boolean; left: Record<string, string> }> {
  let problem: string | null = null, done = false;
  const left: Record<string, string> = {}, here = () => items() ?? [];
  const tries = new Map<string, number>();
  const store = async (next: Outbox) => { if (JSON.stringify(next) !== JSON.stringify(box)) { await keep(next); box = next; } };
  const heard = ({ code, ids }: MyClass) => store({ ...box, code, ids });
  try {
    if (box.clear && items()) {
      const { ids } = await link.remove([]); // the whole list, without making a class
      const old = ids.filter((id) => !here().some((i) => i.id === id));
      for (let i = 0; i < old.length; i += REMOVE_AT_ONCE) await heard(await link.remove(old.slice(i, i + REMOVE_AT_ONCE)));
      await store({ ...box, clear: false });
    }
    if (!make) return { box, problem, done: true, left };
    await heard(await link.mine());
    // Twice at most: the class may end between two items, and then the first ones have to go again.
    for (;;) {
      const next = unsent(here(), box).find((i) => (tries.get(i.id) ?? 0) < 2);
      if (!next) break;
      tries.set(next.id, (tries.get(next.id) ?? 0) + 1);
      try { await heard(await link.save(next)); } catch (e) {
        if (!(e instanceof ClassError) || (e.reason !== 'refused' && e.reason !== 'full')) throw e;
        if (e.reason === 'full') { problem = e.message; for (const i of unsent(here(), box)) left[i.id] ??= e.message; break; }
        problem = `${next.title}: ${e.message}`; // the others still go
        left[next.id] = e.message;
        tries.set(next.id, 2);
      }
    }
    done = true;
  } catch (e) {
    if (!(e instanceof ClassError)) throw e;
    if (e.reason !== 'offline') problem = e.message;
  }
  return { box, problem, done, left };
}

// ---- the student's phone ----

/** `since`: the server's version of the last answer. `fresh`: work the student has not opened yet. */
export type Joined = { version: 1; owner: string; code: string; since: number; items: ClassItem[]; fresh: string[]; ended: boolean };
export function parseJoined(raw: string | null, owner: string): Joined | null {
  const v = parse(raw, owner);
  if (!v || typeof v.code !== 'string' || typeof v.since !== 'number' || !Array.isArray(v.items) || !isIds(v.fresh) || typeof v.ended !== 'boolean') return null;
  return { version: 1, owner, code: v.code, since: v.since, items: v.items.map(toClassItem).filter((i) => i !== null), fresh: v.fresh, ended: v.ended };
}

/** Puts an answer over what is saved. `gone` are the items that left. The same object comes back when nothing changed.
 *  A class that ended keeps its items, and is not asked for again: its code may later belong to another class. */
export function takeRead(joined: Joined, read: ClassRead): { joined: Joined; gone: string[] } {
  if (read.status === 'limited') return { joined, gone: [] };
  if (read.status === 'not-found') return { joined: joined.ended ? joined : { ...joined, ended: true }, gone: [] };
  const had = new Map(joined.items.map((i) => [i.id, i])), all = new Map([...had, ...read.items.map((i) => [i.id, i] as const)]);
  const items = read.ids.map((id) => all.get(id)).filter((i) => i !== undefined);
  const listed = new Set(read.ids), gone = joined.items.filter((i) => !listed.has(i.id)).map((i) => i.id);
  if (!joined.ended && joined.since === read.version && !read.items.length && !gone.length) return { joined, gone };
  // A notice is about an item that is counted already.
  const fresh = items.filter((i) => joined.fresh.includes(i.id) || (!had.has(i.id) && i.type !== 'notice')).map((i) => i.id);
  return { joined: { ...joined, since: read.version, items, fresh, ended: false }, gone };
}
/** Joining, also when another class was joined before. Read with since 0. The same teacher's class under a new code has
 *  the same items, so the student's work on them stays. */
export const join = (before: Joined | null, owner: string, code: string, read: Extract<ClassRead, { status: 'ok' }>): { joined: Joined; gone: string[] } =>
  takeRead({ version: 1, owner, code, since: 0, items: before?.items ?? [], fresh: before?.fresh ?? [], ended: false }, read);
export const markSeen = (joined: Joined, id: string): Joined =>
  (joined.fresh.includes(id) ? { ...joined, fresh: joined.fresh.filter((f) => f !== id) } : joined);

/** The student's own document without the work on items that left. `stay` are items that are also on this phone. */
export function withoutWork(own: DemoState, gone: readonly string[], stay: ReadonlySet<string>): DemoState {
  const out = new Set(gone.filter((id) => !stay.has(id) && (id in own.submissions || id in own.attempts)));
  if (!out.size) return own;
  const left = <T>(work: Record<string, T>) => Object.fromEntries(Object.entries(work).filter(([id]) => !out.has(id)));
  return { ...own, submissions: left(own.submissions), attempts: left(own.attempts) };
}

/** Hidden until it opens, together with the notice about it (the app names that one after the item). */
export function waits(item: Pick<ClassItem, 'id' | 'opens'>, items: readonly Pick<ClassItem, 'id' | 'opens'>[], now: number): boolean {
  const about = items.find((i) => `${i.id}-notice` === item.id);
  return notOpenYet(item, now) || (!!about && notOpenYet(about, now));
}
/** "2 new from your teacher": only what the student can see now. */
export const freshCount = (joined: Joined, now: number): number =>
  joined.items.filter((i) => joined.fresh.includes(i.id) && (i.group === null || i.group === DEMO_GROUP) && !waits(i, joined.items, now)).length;

/** Stands where the attachment would be. Without a uri there is nothing to open. */
export const ON_TEACHERS_PHONE: Picked = { uri: '', name: "File is on the teacher's phone", size: 0 };
function toItem(i: ClassItem, startedAt: number, zone: string): LmsItem {
  const from = i.opens ?? i.due;
  return {
    id: i.id, courseId: i.courseId, week: from === null ? i.week : moveWeek(i.week, from, startedAt, zone), type: i.type, title: i.title, note: i.note,
    opens: i.opens, due: i.due, status: 'todo', published: 'live', file: null, attachment: i.hasFile ? { ...ON_TEACHERS_PHONE } : null, marks: i.marks,
    fileTypes: [...i.fileTypes], maxBytes: DEMO_MAX_BYTES, allowLate: i.allowLate, group: i.group,
    quiz: i.quiz && { minutes: i.quiz.minutes, questions: i.quiz.questions.length }, submission: null,
  };
}
/** Adds the joined class to what mergeDemo gave. An item that is already there, because the teacher uses this phone too,
 *  is not added twice: the copy on this phone has the file. `added` are the ids that `waits` decides about. */
export function withClass(state: DemoState, joined: Joined | null, zone: string): { state: DemoState; added: Set<string> } {
  const known = new Set(state.items.map((i) => i.id)), news = (joined?.items ?? []).filter((i) => !known.has(i.id));
  const added = new Set(news.map((i) => i.id));
  if (!news.length) return { state, added };
  const questions = { ...state.questions };
  for (const i of news) if (i.quiz) questions[i.id] = i.quiz.questions.map((q) => ({ ...q, correct: '', reviewed: true }));
  return { state: { ...state, items: [...state.items, ...news.map((i) => toItem(i, state.startedAt, zone))], questions }, added };
}
