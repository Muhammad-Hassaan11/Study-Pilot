// Quiet retry timing and the one rule for when a sync problem may be shown (spec mobile/030, REQ-OFF-043). Pure, so it is tested.
import { isNetworkMessage } from '../network-error.ts';

const steps = [5_000, 30_000, 120_000];
/** 5 s, then 30 s, then every 2 minutes. `failures` is how many attempts failed before this one. */
export const quietDelay = (failures: number) => steps[Math.min(Math.max(0, failures), steps.length - 1)];

export const LONG_WAIT = 24 * 60 * 60_000;
/** What Settings → Sync status says in red. Empty for an ordinary connection problem: that is retried without a word. */
export function syncProblem(o: { pending: number; failure: string; failingSince: number | null; now: number }): string {
  if (o.failure && !isNetworkMessage(o.failure)) return o.failure;
  if (o.pending > 0 && o.failingSince !== null && o.now - o.failingSince > LONG_WAIT)
    return 'These changes have not reached your account for more than a day. They are safe on this phone. Connect to the internet and keep Kaivo open.';
  return '';
}

type Storage = { getItem: (key: string) => Promise<string | null>; setItem: (key: string, value: string) => Promise<void>; removeItem: (key: string) => Promise<void> };
/** Keeps the time of the first failure until `failing` is false. null: nothing is known yet, so nothing changes (an app start). */
export async function recordFailing(storage: Storage, key: string, failing: boolean | null, now: number) {
  if (failing === false) await storage.removeItem(key);
  else if (failing && !(await storage.getItem(key))) await storage.setItem(key, String(now));
}
/** Planner: before the saved queue is read, the state says "0 pending". Only a finished sync or a queue read as empty clears the time. */
export function plannerFailing(state: { status: string; pending: number; empty?: true }): boolean | null {
  if (state.pending) return ['offline', 'error', 'waiting'].includes(state.status) ? true : null;
  return state.status === 'synced' || state.empty ? false : null;
}
/** Notes, journal and careers: their lists are empty until the saved copy is loaded. */
export function storeFailing(ready: boolean, pending: number, failures: number): boolean | null {
  if (!ready) return null;
  return pending ? (failures ? true : null) : false;
}
