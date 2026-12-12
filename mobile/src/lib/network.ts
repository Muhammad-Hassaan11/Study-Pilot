// The one place that knows whether the phone is online (spec mobile/030, REQ-OFF-001).
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';
import { isNetworkError, NOT_LOADED } from './network-error';
import { SyncError } from './offline/sync-model';
import { perf } from './perf';
import { onPull } from './refresh';

// Offline only when the phone says so. Unknown counts as online, so nothing flashes at startup.
const isOff = (state: NetworkState) => state.isConnected === false || state.isInternetReachable === false;

let offline = false, ticket = 0, stop: (() => void) | undefined;
const listeners = new Set<() => void>();
function set(next: boolean) { ticket++; if (next === offline) return; offline = next; for (const l of [...listeners]) l(); }
function check() { const mine = ++ticket; void getNetworkStateAsync().then(s => { if (mine === ticket) set(isOff(s)); }).catch(() => {}); }
function start() {
  const network = addNetworkStateListener(s => set(isOff(s)));
  const app = AppState.addEventListener('change', s => { if (s === 'active') check(); });
  // Recover even if the phone misses a reconnect event.
  const recheck = setInterval(() => { if (offline && AppState.currentState === 'active') check(); }, 10_000);
  check();
  return () => { network.remove(); app.remove(); clearInterval(recheck); };
}
function subscribe(listener: () => void) {
  listeners.add(listener); stop ??= start();
  return () => { listeners.delete(listener); if (!listeners.size) { stop?.(); stop = undefined; } };
}

export const useOffline = () => useSyncExternalStore(subscribe, () => offline, () => false);
export const useOnline = () => !useOffline();

/** Runs when the phone goes from offline to online, and when the student pulls a page down. Returns the unsubscribe function. */
export function onReconnect(run: () => void) {
  let was = offline;
  const pull = onPull(run), network = subscribe(() => { const back = was && !offline; was = offline; if (back) run(); });
  return () => { pull(); network(); };
}

/** Asks the phone now. False only when it reports no connection or no internet; unknown counts as online. */
export async function isOnline() {
  try { return !isOff(await getNetworkStateAsync()); } catch { return true; }
}

/** The text a screen keeps after its content failed to load. Network failures are logged and become one quiet sentence. */
export function loadError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (!isNetworkError(error)) return message;
  perf.record('net', 0, message);
  return NOT_LOADED;
}

/** For a background refresh: once local data is on screen, connection and sync trouble stay silent (Settings → Sync status has them). */
export function refreshError(error: unknown, ready: boolean): string {
  const text = loadError(error);
  return ready && (text === NOT_LOADED || error instanceof SyncError) ? '' : text;
}
