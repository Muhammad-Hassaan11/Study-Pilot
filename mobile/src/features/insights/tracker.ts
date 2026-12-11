import { observeDeadlines, parseDone, type DoneStore, type Observed } from './estimate.ts';
// Per-owner in-memory copy of the done store. Disk is read once (retried after a read failure), written
// only on a real change and debounced. A read/decrypt failure never leads to a write (no overwriting real
// history); only a parse failure counts as an empty store. Pure: storage and timers are injected.
export type Tracker = { observe(deadlines: Observed[], now: number): Promise<void>; flush(): Promise<void>; snapshot(): DoneStore | null; failed(): boolean };
export function createTracker(io: { read: () => Promise<string | null>; write: (raw: string) => Promise<void>; delay?: number; setTimer?: (f: () => void, ms: number) => unknown; clearTimer?: (t: unknown) => void }): Tracker {
  let store: DoneStore | null = null, failed = false, dirty = false, timer: unknown = null, loading: Promise<void> | null = null, writing: Promise<void> = Promise.resolve();
  const set = io.setTimer ?? ((f, ms) => setTimeout(f, ms)), clear = io.clearTimer ?? ((t) => clearTimeout(t as ReturnType<typeof setTimeout>));
  const load = () => loading ??= io.read().then(raw => { store = parseDone(raw); failed = false; }, () => { failed = true; }).finally(() => { loading = null; });
  const flush = () => {
    if (timer !== null) { clear(timer); timer = null; }
    writing = writing.then(async () => {
      if (!dirty || failed || !store) return;
      dirty = false;
      try { await io.write(JSON.stringify(store)); } catch { dirty = true; }
    });
    return writing;
  };
  return {
    async observe(deadlines, now) {
      if (store === null) { await load(); if (store === null) return; }
      const next = observeDeadlines(store, deadlines, now);
      if (next === store) return;
      store = next; dirty = true;
      if (timer === null) timer = set(() => { timer = null; void flush(); }, io.delay ?? 1000);
    },
    flush,
    snapshot: () => store,
    failed: () => failed,
  };
}
