// When the class is asked for news (spec 031, Task 9): when the LMS opens, when it comes back to the front, on pull to
// refresh, and every 15 seconds while it is in front and online. Pure: the clock is passed in.

export const EVERY = 15_000;
/** Any connection counts. Android's "internet reachable" is wrong on networks that block Google's check; the time limit of a
 *  call handles a connection that leads nowhere. Unknown counts as connected. */
export const hasConnection = (state: { isConnected?: boolean; isInternetReachable?: boolean }): boolean => state.isConnected !== false;

export type Timer = { set(run: () => void, ms: number): unknown; clear(id: unknown): void };
export const realTimer: Timer = { set: (run, ms) => setTimeout(run, ms), clear: (id) => clearTimeout(id as ReturnType<typeof setTimeout>) };

export type Poller = {
  open(): void;
  /** false while the app is in the background or another screen covers the LMS. */
  front(yes: boolean): void;
  /** Asks now, or waits for the answer that is already on its way. Never fails. */
  refresh(): Promise<void>;
  /** Runs another request, such as joining, when no request is on its way. */
  only<T>(job: () => Promise<T>): Promise<T>;
  /** The LMS closed or the user signed out: nothing is asked any more. */
  close(): void;
};

export function createPoller({ ask, online, timer = realTimer }: { ask: () => Promise<unknown>; online: () => Promise<boolean>; timer?: Timer }): Poller {
  let isOpen = false, isFront = true, busy = 0, waiting: unknown = null;
  let tail: Promise<unknown> = Promise.resolve(), asking: Promise<void> | null = null;
  const stop = () => { if (waiting !== null) timer.clear(waiting); waiting = null; };
  const plan = () => { stop(); if (isOpen && isFront && !busy) waiting = timer.set(() => { waiting = null; void refresh(); }, EVERY); };
  const only = <T>(job: () => Promise<T>): Promise<T> => {
    busy++; stop();
    const run = tail.then(job);
    tail = run.then(() => {}, () => {}).then(() => { busy--; plan(); });
    return run;
  };
  const refresh = (): Promise<void> => {
    if (!isOpen) return Promise.resolve();
    asking ??= only(async () => {
      try { if (isOpen && await online() && isOpen) await ask(); } catch { /* asked again in 15 seconds */ } finally { asking = null; }
    });
    return asking;
  };
  return {
    open() { if (isOpen) return; isOpen = true; if (isFront) void refresh(); },
    front(yes) { if (yes === isFront) return; isFront = yes; if (yes) void refresh(); else stop(); },
    refresh, only,
    close() { isOpen = false; stop(); },
  };
}
