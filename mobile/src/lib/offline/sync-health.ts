// Remembers since when each store's changes have failed to reach the account, so Sync status can tell a short gap from a long one.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { quietDelay, recordFailing, storeFailing } from './sync-retry';

export type SyncSource = 'planner' | 'notes' | 'journal' | 'careers';
const key = (owner: string, source: SyncSource) => `studypilot.sync-failing.v1.${source}.${owner}`;

export async function markSync(owner: string, source: SyncSource, failing: boolean | null) {
  await recordFailing(AsyncStorage, key(owner, source), failing, Date.now()).catch(() => {}); // Only affects when the long-wait message appears.
}
export async function failingSince(owner: string, source: SyncSource): Promise<number | null> {
  const at = Number(await AsyncStorage.getItem(key(owner, source)).catch(() => null));
  return at > 0 ? at : null;
}

/** Counts sync attempts that failed for lack of a connection. `settle(true)` clears the count. */
export function useFailures() {
  const [failures, setFailures] = useState(0);
  const settle = useCallback((ok: boolean) => setFailures(n => ok ? 0 : n + 1), []);
  return [failures, settle] as const;
}
/** For the stores outside the main outbox: tries a failed sync again after 5 s, 30 s, then every 2 minutes. */
export function useQuietRetry(owner: string, source: SyncSource, ready: boolean, pending: number, failures: number, retry: () => Promise<void>) {
  useEffect(() => {
    if (!failures) return;
    const timer = setTimeout(() => void retry(), quietDelay(failures - 1));
    return () => clearTimeout(timer);
  }, [failures, retry]);
  const failing = storeFailing(ready, pending, failures);
  useEffect(() => { if (owner && failing !== null) void markSync(owner, source, failing); }, [owner, source, failing]);
}
