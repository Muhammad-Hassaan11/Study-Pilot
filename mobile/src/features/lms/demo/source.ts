// The demo LMS behind the LmsSource interface (spec 031). No React or React Native imports: storage, files, clock
// and ids are passed in, so tests run it without a phone.
import type { Attempt, LmsCourse, LmsDraft, LmsFile, LmsItem, LmsSource, LmsView, LmsWeek, Picked, Question } from '../types.ts';
import { validateDraft, validateFiles } from '../validate.ts';
import { isDue } from '../rules.ts';
import {
  applyAnswers, applyDeleteDraft, applyDraft, applyFinish, applyPublish, applyStart, applySubmit, attemptEnded, DEMO_GROUP,
  resolveItem, visibleTo, type DemoState,
} from './model.ts';
import { PAGE, pagesHtml, pdfName, safeName } from './pdf-html.ts';
import { SAMPLES } from './samples.ts';
import { currentWeek, GROUPS, seed, WEEKS, type Seed, type SeedCourse } from './seed.ts';
import { outboxKey, joinedKey, waits, withClass, withoutWork } from './class-sync.ts';
import { Classroom, readClass, type ClassDeps, type SavedClass } from './classroom.ts';
import {
  addPublished, alignOwn, hiddenKey, mergeDemo, moveShared, newOwn, ownKey, parseOwn, parseShared, SHARED_FOLDER, SHARED_KEY, startShared,
  toOwn, withoutOwner, withoutSide, withSide, type SharedDoc,
} from './split.ts';

export type DemoStorage = { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void>; remove(key: string): Promise<void> };
export type Temporary = 'work' | 'share';
/** `folder` is an owner id or 'shared', always inside the demo's own folder. */
export type DemoFiles = {
  canPrint(): boolean;
  owns(uri: string, folder: string): boolean;
  copy(uri: string, folder: string, name: string): Promise<string>;
  /** Prints to a temporary PDF outside the demo folder. 'work' files are deleted by the caller. 'share' files stay for the
   *  app that receives them, until `clearTemporary`. */
  print(html: string, size: { width: number; height: number }, temporary: Temporary, name: string): Promise<string>;
  /** Copies a saved file to the 'share' files under another name. null when it is missing. */
  lend(folder: string, saved: string, name: string): Promise<string | null>;
  clearTemporary(which: Temporary): Promise<void>;
  remove(uri: string): Promise<void>;
  removeNamed(folder: string, name: string): Promise<void>;
  clear(folder: string): Promise<void>;
};
export type Queue = <T>(job: () => Promise<T>) => Promise<T>;
export type DemoDeps = ClassDeps & { storage: DemoStorage; files: DemoFiles; id(): string; queue: Queue };

/** Runs jobs one at a time. A failed job rejects for its caller only; the next one still runs. */
export function createQueue(): Queue {
  let tail: Promise<unknown> = Promise.resolve();
  return (job) => {
    const run = tail.then(job);
    tail = run.catch(() => {});
    return run;
  };
}

const CLOSED = 'Your account changed. Open University LMS again.';
const GONE = 'This is not available.';
const FULL = 'This could not be saved on your phone. Free some space and try again.';
const quiet = (work: Promise<unknown>) => work.then(() => {}, () => {});
const downloadName = (itemId: string) => `slides-${safeName(itemId)}.pdf`;
/** PDF files left from sharing, or from a print that the system interrupted. */
const clearTemporary = async (files: DemoFiles) => { await quiet(files.clearTemporary('share')); await quiet(files.clearTemporary('work')); };
const readShared = async (deps: DemoDeps) => parseShared(await deps.storage.get(SHARED_KEY));

/** Clears what one account published, then deletes its attachments. Returns the shared document that is now saved.
 *  Reset passes the side to keep. A teacher's Reset always moves the start to now, so all dates can be refreshed on the
 *  day of a presentation; a student's moves it only when a new week has begun. Remove passes null, which also forgets
 *  the side. Call inside the queue. */
async function clearPublished(deps: DemoDeps, owner: string, zone: string, keep: LmsView | null): Promise<SharedDoc | null> {
  const before = await readShared(deps);
  const { shared: kept, removed } = before ? withoutOwner(before, owner) : { shared: null, removed: [] };
  const dated = (view: LmsView) => (kept && view === 'teach' ? moveShared(kept, deps.now(), zone) : startShared(kept, deps.now(), zone));
  const after = keep ? withSide(dated(keep), owner, keep) : kept && withoutSide(kept, owner);
  if (after && after !== before) await deps.storage.set(SHARED_KEY, JSON.stringify(after));
  // With nothing published the whole folder goes, including files a corrupt document had lost track of.
  if (!after?.entries.length) await quiet(deps.files.clear(SHARED_FOLDER));
  else for (const e of removed) if (e.item.attachment && deps.files.owns(e.item.attachment.uri, SHARED_FOLDER)) await quiet(deps.files.remove(e.item.attachment.uri));
  return after;
}
/** The hidden side shares the account's folder, so whatever empties the folder forgets that side too. */
const clearHidden = async (deps: DemoDeps, owner: string) => { for (const view of ['learn', 'teach'] as const) await deps.storage.remove(hiddenKey(owner, view)); };
// The folder goes first: if it fails, the document is still there and Remove can be tried again.
async function clearOwn(deps: DemoDeps, owner: string): Promise<void> {
  await clearTemporary(deps.files);
  await deps.files.clear(owner);
  await clearHidden(deps, owner);
  await deps.storage.remove(joinedKey(owner)); // a student leaves the class
  await deps.storage.remove(ownKey(owner));
}

/** Deletes one account's demo data without opening it. `published` also takes out what it published, for account
 *  deletion; sign-out leaves that for the other accounts on this phone. */
export function forgetDemo(deps: DemoDeps, owner: string, published: boolean): Promise<void> {
  return deps.queue(async () => {
    if (published) { await clearPublished(deps, owner, 'UTC', null); await deps.storage.remove(outboxKey(owner)); }
    await clearOwn(deps, owner);
  });
}

/** A new, empty demo for an account that has no readable document. Call inside the queue. */
async function begin(deps: DemoDeps, owner: string, zone: string, view: LmsView, before: SharedDoc | null): Promise<DemoSource> {
  // Files left behind by a document that was lost or corrupt.
  await quiet(deps.files.clear(owner));
  await quiet(clearHidden(deps, owner));
  if (!before) await quiet(deps.files.clear(SHARED_FOLDER));
  const shared = withSide(startShared(before, deps.now(), zone), owner, view);
  const own = newOwn(owner, view, shared.startedAt);
  if (shared !== before) await deps.storage.set(SHARED_KEY, JSON.stringify(shared));
  try { await deps.storage.set(ownKey(owner), JSON.stringify(own)); } catch (e) {
    // The demo did not start, so the side is not chosen yet either.
    if (shared !== before) await quiet(before ? deps.storage.set(SHARED_KEY, JSON.stringify(before)) : deps.storage.remove(SHARED_KEY));
    throw e;
  }
  return new DemoSource(deps, own, shared, zone, await readClass(deps.storage, owner, view));
}

/** Opens the account's demo, or null when it is off. An account that chose a side and has no readable document of its
 *  own (it signed out, or the document is corrupt) gets a new, empty demo on the same side. */
export async function openDemo(deps: DemoDeps, owner: string, zone: string): Promise<DemoSource | null> {
  return deps.queue(async () => {
    await clearTemporary(deps.files);
    const own = parseOwn(await deps.storage.get(ownKey(owner)), owner);
    // The account's own demo must open even when the shared document cannot be read.
    const shared = await readShared(deps).catch(() => null);
    if (own) return new DemoSource(deps, own, shared, zone, await readClass(deps.storage, owner, own.view));
    const side = shared?.sides[owner];
    return side ? begin(deps, owner, zone, side, shared) : null;
  });
}

/** Turns the demo on. An account that already chose a side keeps it: only Remove demo changes that. */
export async function startDemo(deps: DemoDeps, owner: string, zone: string, view: LmsView): Promise<DemoSource> {
  return deps.queue(async () => {
    const before = await readShared(deps);
    const own = parseOwn(await deps.storage.get(ownKey(owner)), owner);
    return own ? new DemoSource(deps, own, before, zone, await readClass(deps.storage, owner, own.view)) : begin(deps, owner, zone, before?.sides[owner] ?? view, before);
  });
}

/** The role asks for the other side: this side's work is put away, not deleted, and comes back when the role changes back.
 *  Null when there is no demo any more, for example after a sign-out. */
export async function switchDemo(deps: DemoDeps, owner: string, zone: string, side: LmsView): Promise<DemoSource | null> {
  return deps.queue(async () => {
    const own = parseOwn(await deps.storage.get(ownKey(owner)), owner);
    if (!own) return null;
    const before = await readShared(deps);
    if (own.view === side) return new DemoSource(deps, own, before, zone, await readClass(deps.storage, owner, side));
    const kept = parseOwn(await deps.storage.get(hiddenKey(owner, side)), owner);
    const shared = withSide(startShared(before, deps.now(), zone), owner, side);
    const next = kept?.view === side ? kept : newOwn(owner, side, shared.startedAt);
    // Put away first. If a later step fails, the side in use is still complete.
    await deps.storage.set(hiddenKey(owner, own.view), JSON.stringify(own));
    await deps.storage.set(ownKey(owner), JSON.stringify(next));
    if (shared !== before) await quiet(deps.storage.set(SHARED_KEY, JSON.stringify(shared)));
    await quiet(deps.storage.remove(hiddenKey(owner, side)));
    return new DemoSource(deps, next, shared, zone, await readClass(deps.storage, owner, side));
  });
}

export class DemoSource implements LmsSource {
  readonly id = 'demo';
  readonly badge = 'Demo data';
  readonly place = 'Demo University';
  readonly sentLine = 'Submitted in the demo. Nothing was sent to a real LMS.';
  readonly publishedLine = 'Published in the demo. Students with your class code can see it.';
  readonly reminderLine = 'Not scheduled in the demo.';
  readonly suggestLine = 'These are ready-made sample questions. In the real version Kaivo AI would suggest them.';
  readonly views: readonly LmsView[];
  readonly can: LmsSource['can'];
  readonly owner: string;
  readonly classroom: Classroom;

  private readonly deps: DemoDeps;
  private readonly view: LmsView;
  private own: DemoState;
  private shared: SharedDoc | null;
  private zone: string;
  private base: Seed;
  private state: DemoState;
  // Items of the joined class that are not on this phone anyway. They stay hidden until they open.
  private added = new Set<string>();
  private closed = false;
  private readonly listeners = new Set<() => void>();
  // A draft autosaves with the picker's uri many times; each picked file is copied once.
  private readonly copies = new Map<string, string>();
  private readonly downloading = new Map<string, Promise<void>>();

  constructor(deps: DemoDeps, own: DemoState, shared: SharedDoc | null, zone: string, saved: SavedClass) {
    this.deps = deps;
    this.owner = own.owner;
    this.view = own.view;
    this.views = [own.view];
    this.can = { files: deps.files.canPrint(), submit: own.view === 'learn', quiz: true, create: own.view === 'teach' };
    this.zone = zone;
    this.classroom = new Classroom(deps, {
      owner: own.owner, view: own.view, shared: () => this.shared, zone: () => this.zone, alive: () => this.alive(),
      changed: () => this.show(this.own, this.shared), dropWork: (ids) => this.dropWork(ids),
    }, saved);
    this.shared = shared;
    this.own = alignOwn(own, shared, zone);
    this.base = seed(this.own.startedAt, zone);
    this.state = this.merged();
  }
  private merged(): DemoState {
    const { state, added } = withClass(mergeDemo(this.own, this.shared, this.base), this.classroom.joined, this.zone);
    this.added = added;
    return state;
  }

  /** After this nothing is written, returned or announced: the account changed or the screens are gone. */
  close(): void { this.closed = true; this.classroom.close(); this.listeners.clear(); }

  setZone(zone: string): void {
    if (zone === this.zone || this.closed) return;
    this.zone = zone;
    this.show(this.own, this.shared);
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  // ---- reading ----

  async courses(view: LmsView): Promise<LmsCourse[]> {
    this.need(view);
    const now = this.deps.now();
    return this.base.courses.filter((c) => c.views.includes(view)).map((c) => this.toCourse(c, now));
  }

  async course(id: string, view: LmsView): Promise<{ course: LmsCourse; weeks: LmsWeek[] }> {
    this.need(view);
    const found = this.findCourse(id), now = this.deps.now();
    const items = this.items(now).filter((i) => i.courseId === id);
    const weeks = [{ n: 0, start: '', end: '' }, ...this.base.weeks].map((w) => ({ ...w, items: items.filter((i) => i.week === w.n) }));
    return { course: this.toCourse(found, now), weeks };
  }

  async item(id: string, view: LmsView): Promise<LmsItem> {
    this.need(view);
    return this.find(id);
  }

  async recent(): Promise<LmsItem[]> {
    this.alive();
    if (this.view !== 'teach') return [];
    const seeded = new Set(this.base.items.map((i) => i.id));
    const all = this.items(this.deps.now()).filter((i) => i.type === 'assignment' || i.type === 'project' || i.type === 'quiz');
    return [
      ...all.filter((i) => !seeded.has(i.id)).reverse(), // stored in the order they were published
      ...all.filter((i) => seeded.has(i.id)).sort((a, b) => (b.opens ?? 0) - (a.opens ?? 0)),
    ];
  }

  async drafts(): Promise<LmsDraft[]> {
    this.alive();
    return this.view === 'teach' ? [...this.state.drafts].sort((a, b) => b.updatedAt - a.updatedAt) : [];
  }

  async groups(courseId: string): Promise<string[]> {
    this.alive();
    this.findCourse(courseId);
    return [...GROUPS];
  }

  async attempt(itemId: string): Promise<Attempt | null> {
    this.need('learn');
    this.find(itemId);
    return this.toAttempt(this.state.attempts[itemId]);
  }

  /** Ready-made questions for the slides of one week. Each one still has to be reviewed. Empty for a week without any. */
  async suggestQuestions(courseId: string, week: number): Promise<Question[]> {
    this.need('teach');
    this.findCourse(courseId);
    return (SAMPLES[`${courseId}-w${week}`] ?? []).map((q) => ({ ...q, options: [...q.options], reviewed: false }));
  }

  // ---- files ----

  async pdf(itemId: string): Promise<string> {
    const { title, file } = this.slides(itemId);
    const { files } = this.deps, name = pdfName(file.name);
    await quiet(files.clearTemporary('share')); // what the last share left
    const saved = file.downloaded ? await files.lend(this.owner, downloadName(itemId), name).catch(() => null) : null;
    const uri = saved ?? await files.print(pagesHtml(title, file.pages), PAGE, 'share', name);
    if (this.closed) { await quiet(this.deps.files.remove(uri)); throw new Error(CLOSED); }
    return uri;
  }

  /** Asking again while it is being saved waits for the same download. */
  async download(itemId: string): Promise<void> {
    const { title, file } = this.slides(itemId);
    if (file.downloaded) return;
    const running = this.downloading.get(itemId) ?? this.save(itemId, title, file).finally(() => this.downloading.delete(itemId));
    this.downloading.set(itemId, running);
    await running;
  }
  private async save(itemId: string, title: string, file: LmsFile): Promise<void> {
    // Printed before joining the queue, so a slow printer never holds up a submission.
    const temporary = await this.deps.files.print(pagesHtml(title, file.pages), PAGE, 'work', downloadName(itemId));
    try {
      await this.deps.queue(async () => {
        this.alive();
        if (this.state.downloads.includes(itemId)) return;
        const name = downloadName(itemId);
        await this.deps.files.copy(temporary, this.owner, name);
        try { await this.saveOwn({ ...this.state, downloads: [...this.state.downloads, itemId] }); }
        catch (e) { await quiet(this.deps.files.removeNamed(this.owner, name)); throw e; }
      });
    } finally { await quiet(this.deps.files.remove(temporary)); }
  }

  async removeDownload(itemId: string): Promise<void> {
    await this.deps.queue(async () => {
      this.find(itemId);
      if (!this.state.downloads.includes(itemId)) return;
      await this.saveOwn({ ...this.state, downloads: this.state.downloads.filter((d) => d !== itemId) });
      await quiet(this.deps.files.removeNamed(this.owner, downloadName(itemId)));
    });
  }

  // ---- student work ----

  /** Only names and sizes are kept, so the files themselves are not copied. */
  async submit(itemId: string, files: Picked[], operation: string): Promise<void> {
    const now = this.deps.now();
    await this.change('learn', (s) => {
      if (s.operations.includes(operation)) return s;
      const problem = validateFiles(files, this.find(itemId));
      if (problem) throw new Error(problem);
      return this.changed(s, applySubmit(s, itemId, files, operation, now), 'This work cannot be submitted now.');
    });
  }

  async startAttempt(itemId: string): Promise<Attempt> {
    const now = this.deps.now(), id = this.deps.id();
    await this.change('learn', (s) => {
      this.find(itemId);
      return s.attempts[itemId] ? s : this.changed(s, applyStart(s, itemId, id, now), 'This quiz is not open.');
    });
    this.alive();
    const attempt = this.toAttempt(this.state.attempts[itemId]);
    if (!attempt) throw new Error(GONE);
    return attempt;
  }

  async saveAnswers(attemptId: string, answers: Record<string, string>): Promise<void> {
    const now = this.deps.now();
    await this.change('learn', (s) => this.changed(s, applyAnswers(s, attemptId, answers, now), 'This quiz has ended. Your last saved answers were kept.'));
  }

  async finishAttempt(attemptId: string): Promise<void> {
    const now = this.deps.now();
    await this.change('learn', (s) => {
      const attempt = Object.values(s.attempts).find((a) => a.id === attemptId);
      if (!attempt) throw new Error(GONE);
      return applyFinish(s, attemptId, now); // finishing again changes nothing
    });
  }

  // ---- teacher work ----

  async saveDraft(draft: LmsDraft): Promise<void> {
    const now = this.deps.now();
    await this.deps.queue(async () => {
      this.need('teach');
      if (draft.courseId) this.findCourse(draft.courseId); // a draft may be saved before a class is chosen
      if (this.state.items.some((i) => i.id === draft.id)) return; // published meanwhile: a late autosave must not bring the draft back
      const old = this.state.drafts.find((d) => d.id === draft.id)?.attachment ?? null;
      const { attachment, fresh } = await this.keep(draft.attachment, old);
      try { await this.saveOwn(applyDraft(this.state, { ...draft, attachment }, now)); }
      catch (e) { if (fresh && attachment) await this.drop(attachment); throw e; }
      if (old && old.uri !== attachment?.uri) await this.drop(old);
    });
  }

  async deleteDraft(id: string): Promise<void> {
    await this.deps.queue(async () => {
      this.need('teach');
      const old = this.state.drafts.find((d) => d.id === id);
      if (!old) return;
      await this.saveOwn(applyDeleteDraft(this.state, id));
      if (old.attachment) await this.drop(old.attachment);
    });
  }

  async publish(draft: LmsDraft, operation: string): Promise<LmsItem> {
    const now = this.deps.now();
    const item = await this.deps.queue(async () => {
      this.need('teach');
      if (this.state.operations.includes(operation) || this.state.items.some((i) => i.id === draft.id)) return this.find(draft.id);
      const problem = Object.values(validateDraft(draft, now))[0];
      if (problem) throw new Error(problem);
      if (!this.onSide(draft.courseId)) throw new Error('Choose one of your classes.');
      if (!Number.isInteger(draft.week) || draft.week < 0 || draft.week > WEEKS) throw new Error(`Choose a week from 1 to ${WEEKS}.`);
      const current = await readShared(this.deps);
      if (!current) await quiet(this.deps.files.clear(SHARED_FOLDER)); // files of a document that was lost or corrupt
      const saved = this.state.drafts.find((d) => d.id === draft.id)?.attachment ?? null;
      // The picked file may be gone from the picker's cache; the draft's own copy is the same file.
      const from = draft.attachment && (this.copies.get(draft.attachment.uri) ?? draft.attachment.uri);
      const attachment = draft.attachment && from
        ? { ...draft.attachment, uri: await this.copyFile(from, SHARED_FOLDER, draft.attachment.name) } : null;
      let shared: SharedDoc, after: DemoState;
      try {
        this.alive();
        shared = withSide(current ?? startShared(null, this.own.startedAt, this.zone), this.owner, this.view);
        after = applyPublish(this.state, { ...draft, attachment }, operation, now).state;
        shared = addPublished(shared, this.owner, this.state, after);
        this.alive();
        // The screens show this sentence as it is.
        await this.deps.storage.set(SHARED_KEY, JSON.stringify(shared)).catch(() => { throw new Error(FULL); });
      } catch (e) {
        if (attachment) await quiet(this.deps.files.remove(attachment.uri));
        throw e;
      }
      // Saved: the item is published. The own document only loses its draft now. If that write fails, mergeDemo drops
      // the draft at the next start, so it is not reported as a failed publish.
      const own = toOwn(after);
      if (!this.closed) await quiet(this.deps.storage.set(ownKey(this.owner), JSON.stringify(own)));
      if (saved) await this.drop(saved);
      this.show(own, shared);
      return this.find(draft.id);
    });
    void this.classroom.refresh(); // to the students, without waiting for it
    return item;
  }

  // ---- whole demo (used by the provider only) ----

  /** Clears this account's work and what it published, and dates the demo again (see clearPublished). The side stays. */
  async reset(): Promise<void> {
    await this.deps.queue(async () => {
      this.alive();
      const shared = await clearPublished(this.deps, this.owner, this.zone, this.view);
      await quiet(this.classroom.clearAll());
      const own = newOwn(this.owner, this.view, shared?.startedAt ?? this.deps.now());
      try {
        this.alive();
        await this.deps.storage.set(ownKey(this.owner), JSON.stringify(own));
      } catch (e) { this.show(this.own, shared); throw e; } // what is saved so far: the published items are gone
      await quiet(this.deps.files.clear(this.owner));
      await quiet(clearHidden(this.deps, this.owner));
      this.copies.clear();
      this.show(own, shared);
    });
    void this.classroom.refresh(); // a teacher's items also leave the class; a student stays in it
  }

  async remove(): Promise<void> {
    await this.deps.queue(async () => {
      this.alive();
      const shared = await clearPublished(this.deps, this.owner, this.zone, null);
      await quiet(this.classroom.clearAll());
      try { await clearOwn(this.deps, this.owner); } catch (e) { this.show(this.own, shared); throw e; }
      this.close(); // inside the queue, so a write that was waiting cannot bring the document back
    });
    if (this.view === 'teach') this.classroom.takeBack();
  }

  // ---- internals ----

  private alive(): void { if (this.closed) throw new Error(CLOSED); }
  private need(view: LmsView): void { this.alive(); if (view !== this.view) throw new Error(GONE); }

  private show(own: DemoState, shared: SharedDoc | null): void {
    if (this.closed) return;
    this.shared = shared;
    this.own = alignOwn(own, shared, this.zone);
    this.base = seed(this.own.startedAt, this.zone);
    this.state = this.merged();
    for (const listener of [...this.listeners]) listener();
  }

  private async saveOwn(next: DemoState): Promise<void> {
    this.alive();
    const own = toOwn(next);
    // The screens show this sentence as it is.
    await this.deps.storage.set(ownKey(this.owner), JSON.stringify(own)).catch(() => { throw new Error(FULL); });
    this.show(own, this.shared);
  }

  /** The student's work on class items that left. Work on an item that is on this phone anyway stays. */
  private async dropWork(ids: string[]): Promise<void> {
    const stay = new Set([...this.base.items, ...(this.shared?.entries ?? []).map((e) => e.item)].map((i) => i.id));
    const next = withoutWork(this.own, ids, stay);
    if (next !== this.own) await this.saveOwn(next);
  }

  private async change(view: LmsView, next: (s: DemoState) => DemoState): Promise<void> {
    await this.deps.queue(async () => {
      this.need(view);
      const state = next(this.state);
      if (state !== this.state) await this.saveOwn(state);
      this.alive();
    });
  }
  private changed(before: DemoState, after: DemoState, refused: string): DemoState {
    if (after === before) throw new Error(refused);
    return after;
  }

  /** Whether this account's side has the course. Every item and course id goes through here. */
  private onSide(courseId: string): boolean { return this.base.courses.some((c) => c.id === courseId && c.views.includes(this.view)); }
  private findCourse(id: string): SeedCourse {
    const course = this.base.courses.find((c) => c.id === id);
    if (!course || !this.onSide(id)) throw new Error(GONE);
    return course;
  }
  private items(now: number): LmsItem[] {
    return this.state.items.filter((i) => this.onSide(i.courseId) && visibleTo(this.view, i, DEMO_GROUP)
      && !(this.added.has(i.id) && waits(i, this.state.items, now))).map((i) => {
      const item = resolveItem(this.state, i, now);
      return item.file ? { ...item, file: { ...item.file, downloaded: this.state.downloads.includes(i.id) } } : item;
    });
  }
  private find(id: string): LmsItem {
    this.alive();
    const item = this.items(this.deps.now()).find((i) => i.id === id);
    if (!item) throw new Error(GONE);
    return item;
  }
  private slides(itemId: string): { title: string; file: LmsFile } {
    const item = this.find(itemId);
    if (!item.file) throw new Error(GONE);
    return { title: item.title, file: item.file };
  }

  /** Students: work still to hand in that has a due date. Teachers: their live work with a due date ahead. */
  private toCourse(c: SeedCourse, now: number): LmsCourse {
    const due = this.items(now).filter((i) => i.courseId === c.id && (this.view === 'teach'
      ? i.published === 'live' && i.due !== null && i.due >= now
      : isDue(i)));
    const days = due.flatMap((i) => (i.due === null ? [] : [i.due]));
    return {
      id: c.id, view: this.view, code: c.code, name: c.name, part: c.part, section: c.section, teacher: c.teacher,
      week: currentWeek(this.own.startedAt, now, this.zone), weeks: WEEKS, dueCount: due.length,
      nextDue: days.length ? Math.min(...days) : null, students: this.view === 'teach' ? c.students : null,
    };
  }

  /** An attempt whose time is over is finished, also if the app was closed at that moment. */
  private toAttempt(a: Attempt | undefined): Attempt | null {
    if (!a) return null;
    return a.finishedAt === null && attemptEnded(a, this.deps.now()) ? { ...a, finishedAt: a.endsAt } : a;
  }

  private async copyFile(uri: string, folder: string, name: string): Promise<string> {
    try { return await this.deps.files.copy(uri, folder, `${this.deps.id()}-${safeName(name)}`); }
    catch { throw new Error('The file could not be saved. Choose it again.'); }
  }
  private async keep(picked: Picked | null, old: Picked | null): Promise<{ attachment: Picked | null; fresh: boolean }> {
    if (!picked) return { attachment: null, fresh: false };
    if (this.deps.files.owns(picked.uri, this.owner)) return { attachment: picked, fresh: false };
    const known = this.copies.get(picked.uri);
    if (known && known === old?.uri) return { attachment: { ...picked, uri: known }, fresh: false };
    const uri = await this.copyFile(picked.uri, this.owner, picked.name);
    this.copies.set(picked.uri, uri);
    return { attachment: { ...picked, uri }, fresh: true };
  }
  private async drop(file: Picked): Promise<void> {
    for (const [from, to] of this.copies) if (to === file.uri) this.copies.delete(from);
    if (this.deps.files.owns(file.uri, this.owner)) await quiet(this.deps.files.remove(file.uri));
  }
}
