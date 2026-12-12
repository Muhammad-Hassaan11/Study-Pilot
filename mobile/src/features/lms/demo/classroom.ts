// The class code in a running demo (spec 031, Task 9): the rules of class-sync.ts with the phone's storage and clock.
// The server is never asked inside the demo's queue, so a slow answer holds up nothing else. Every request goes through
// the poller, so there is never more than one.
import { codeReady } from '../class-code.ts';
import type { LmsClassroom, LmsClassState, LmsDelivery, LmsView } from '../types.ts';
import { createPoller, type Poller, type Timer } from './class-poll.ts';
import {
  emptyOutbox, freshCount, join, joinedKey, markSeen, outboxKey, parseJoined, parseOutbox, published, sendClass, takeRead, unsent,
  type Joined, type Outbox,
} from './class-sync.ts';
import { joinProblem, type ClassLink, type ClassRead } from './class-wire.ts';
import type { SharedDoc } from './split.ts';

type Store = { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void>; remove(key: string): Promise<void> };
export type ClassDeps = { storage: Store; now(): number; queue: <T>(job: () => Promise<T>) => Promise<T>; link(owner: string): ClassLink; online(): Promise<boolean>; timer?: Timer };
/** What the demo gives to its classroom. */
export type ClassHost = {
  owner: string; view: LmsView;
  shared(): SharedDoc | null; zone(): string;
  alive(): void;                                 // throws after the demo closed
  dropWork(ids: string[]): Promise<void>;        // the student's work on items that left; called inside the queue
  changed(): void;                               // the screens read again
};
export type SavedClass = { joined: Joined | null; box: Outbox };

const FULL = 'This could not be saved on your phone. Free some space and try again.';

/** The demo opens also when this cannot be read. */
export async function readClass(storage: Store, owner: string, view: LmsView): Promise<SavedClass> {
  const get = (key: string) => storage.get(key).catch(() => null);
  return view === 'learn' ? { joined: parseJoined(await get(joinedKey(owner)), owner), box: emptyOutbox(owner) }
    : { joined: null, box: parseOutbox(await get(outboxKey(owner)), owner) };
}

export class Classroom implements LmsClassroom {
  joined: Joined | null;
  private box: Outbox;
  private readonly deps: ClassDeps;
  private readonly host: ClassHost;
  private readonly link: ClassLink;
  private readonly poller: Poller;
  private started = false;
  private offline = false;
  // The teacher's class was found on the server since the LMS came to the front.
  private confirmed = false;
  private left: Record<string, string> = {};
  private problem: string | null = null;
  // Why the last try stopped before everything was sent. null without a connection.
  private stopped: string | null = null;
  // The student's last check did not work.
  private unchecked = false;
  // Counts Reset and Remove, so an answer that is being stored at that moment does not undo the mark.
  private marks = 0;
  private writes: Promise<unknown> = Promise.resolve();
  // After too many wrong codes the server answers nothing until then.
  private quietUntil = 0;

  constructor(deps: ClassDeps, host: ClassHost, saved: SavedClass) {
    this.deps = deps; this.host = host; this.joined = saved.joined; this.box = saved.box;
    this.link = deps.link(host.owner);
    this.poller = createPoller({
      ask: () => (host.view === 'teach' ? this.send() : this.read()), timer: deps.timer,
      online: async () => { const yes = await deps.online(); if (!yes) { if (host.view === 'teach') this.isOffline(true); else this.checked(false); } return yes; },
    });
  }

  /** Whether an LMS screen is in front. The first time starts the asking. */
  active(yes: boolean): void {
    if (yes) { this.confirmed = false; this.left = {}; }
    if (this.started) this.poller.front(yes);
    else if (yes) { this.started = true; this.poller.open(); }
  }
  close(): void { this.poller.close(); }

  async state(): Promise<LmsClassState> {
    this.host.alive();
    const { joined, box } = this;
    if (this.host.view === 'learn') {
      return { code: joined?.code ?? null, fresh: joined ? freshCount(joined, this.deps.now()) : 0, waiting: 0, ended: !!joined?.ended,
        problem: joined && !joined.ended && this.unchecked ? 'Could not check for new work.' : null };
    }
    // While online a published item is on its way within a moment, so nothing is said about waiting.
    const waiting = this.offline ? unsent(this.items() ?? [], box).filter((i) => !(i.id in this.left)).length : 0;
    return { code: box.code, fresh: 0, waiting, ended: false, problem: this.problem };
  }
  async delivery(itemId: string): Promise<LmsDelivery> {
    this.host.alive();
    if (this.box.ids.includes(itemId)) return { state: 'sent', reason: null };
    const reason = this.left[itemId] ?? this.stopped;
    return reason ? { state: 'failed', reason } : { state: this.offline ? 'waiting' : 'sending', reason: null };
  }
  refresh(): Promise<void> { return this.poller.refresh(); }

  // ---- the student ----

  async join(code: string): Promise<void> {
    this.student();
    if (!codeReady(code)) throw new Error('Enter the 6 digits of the class code.');
    await this.poller.only(async () => {
      const read = await this.ask(code, 0);
      const problem = joinProblem(read, this.deps.now());
      if (read.status !== 'ok') throw new Error(problem ?? '');
      await this.deps.queue(async () => { this.host.alive(); await this.keep(join(this.joined, this.host.owner, code, read)); });
      this.checked(true);
    });
  }
  /** Works without a connection: the server does not know who joined. */
  async leave(): Promise<void> {
    this.student();
    await this.deps.queue(async () => {
      this.host.alive();
      if (!this.joined) return;
      await this.host.dropWork(this.joined.items.map((i) => i.id));
      await this.deps.storage.remove(joinedKey(this.host.owner));
      this.joined = null;
      this.host.changed();
    });
  }
  async seen(itemId: string): Promise<void> {
    if (!this.joined?.fresh.includes(itemId)) return;
    await this.deps.queue(async () => {
      this.host.alive();
      if (this.joined) await this.keep({ joined: markSeen(this.joined, itemId), gone: [] });
    });
  }

  private student(): void { this.host.alive(); if (this.host.view !== 'learn') throw new Error('This is not available.'); }
  private async ask(code: string, since: number): Promise<ClassRead> {
    const now = this.deps.now();
    if (now < this.quietUntil) return { status: 'limited', retryAt: this.quietUntil };
    const read = await this.link.read(code, since);
    if (read.status === 'limited') this.quietUntil = read.retryAt;
    return read;
  }
  private async read(): Promise<void> {
    const asked = this.joined;
    if (!asked || asked.ended) return;
    try {
      const answer = await this.ask(asked.code, asked.since);
      await this.deps.queue(async () => {
        this.host.alive();
        // Left meanwhile. (Joining waits for this answer.)
        if (this.joined) await this.keep(takeRead(this.joined, answer));
      });
      this.checked(answer.status !== 'limited');
    } catch (e) { this.checked(false); throw e; }
  }
  private checked(good: boolean): void { if (good === this.unchecked) { this.unchecked = !good; this.host.changed(); } }
  /** The work goes first: if the second write fails, the next answer does it again. */
  private async keep({ joined, gone }: { joined: Joined; gone: string[] }): Promise<void> {
    if (joined === this.joined) return;
    if (gone.length) await this.host.dropWork(gone);
    await this.deps.storage.set(joinedKey(this.host.owner), JSON.stringify(joined)).catch(() => { throw new Error(FULL); });
    this.joined = joined;
    this.host.changed();
  }

  // ---- the teacher ----

  /** null when this phone's shared document could not be read. */
  private items() {
    const shared = this.host.shared();
    return shared && published(shared, this.host.owner, this.host.zone(), this.deps.now());
  }
  private isOffline(yes: boolean): void { if (yes !== this.offline) { this.offline = yes; this.host.changed(); } }
  private async send(): Promise<void> {
    const items = this.items();
    // An open page that has nothing to send asks the server nothing.
    if (this.confirmed && !(this.box.clear && items) && unsent(items ?? [], this.box).every((i) => i.id in this.left)) return;
    const { marks } = this;
    const { problem, done, left } = await sendClass({
      link: this.link, box: this.box, items: () => this.items(), make: true,
      keep: async (box) => {
        this.host.alive();
        await this.store(() => ({ ...box, clear: box.clear || marks !== this.marks })); // Reset may have come meanwhile
        this.host.changed();
      },
    });
    this.host.alive();
    this.confirmed = done; this.left = left;
    this.offline = !done && problem === null; this.stopped = done ? null : problem;
    if (done || problem) this.problem = problem;
    this.host.changed();
  }
  /** One write after another, each from what the one before left. */
  private store(next: () => Outbox): Promise<void> {
    const run = this.writes.then(async () => {
      const box = next();
      await this.deps.storage.set(outboxKey(this.host.owner), JSON.stringify(box));
      this.box = box;
    });
    this.writes = run.catch(() => {});
    return run;
  }
  /** Reset and Remove: the next time the server answers, everything that is not published here leaves the class. */
  async clearAll(): Promise<void> {
    if (this.host.view !== 'teach') return;
    this.marks++;
    await this.store(() => ({ ...this.box, clear: true }));
  }
  /** After Remove demo: takes the items off the server, without making the user wait. Without a connection the stored list
   *  stays, and the next teacher demo of this account does it. */
  takeBack(): void {
    // After a request that is still on its way, so an item it saves goes too.
    void this.poller.only(() => sendClass({ link: this.link, box: this.box, items: () => [], make: false, keep: (box) => this.store(() => box) })).catch(() => {});
  }
}
