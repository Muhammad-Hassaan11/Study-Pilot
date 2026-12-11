import { readPrivate, writePrivate } from '../writing/private-storage';
import { localParts } from '../planner/time';
import { parseOpens, recordOpen, type DoneStore, type Observed, type Open } from './estimate';
import { createTracker, type Tracker } from './tracker';
const doneKey = (owner: string) => `kaivo.insights.done.v1.${owner}`;
const opensKey = (owner: string) => `kaivo.insights.opens.v1.${owner}`;
// All failures are silent (REQ-ML-003). A failed read is never treated as empty for writing.
const trackers = new Map<string, Tracker>();
function tracker(owner: string) {
  let t = trackers.get(owner);
  if (!t) { t = createTracker({ read: () => readPrivate(owner, doneKey(owner)), write: raw => writePrivate(owner, doneKey(owner), raw) }); trackers.set(owner, t); }
  return t;
}
export async function loadDone(owner: string): Promise<DoneStore> {
  if (!owner) return {};
  try { const t = tracker(owner); await t.observe([], 0); return t.snapshot() ?? {}; } catch { return {}; }
}
/** Record first sightings and completions (in memory now, to disk debounced). */
export function trackDeadlines(owner: string, deadlines: Observed[], now: number): Promise<void> {
  if (!owner) return Promise.resolve();
  return tracker(owner).observe(deadlines, now).catch(() => {});
}
export function flushInsights(owner: string) { return owner ? tracker(owner).flush().catch(() => {}) : Promise.resolve(); }
const openChains = new Map<string, Promise<unknown>>();
export async function loadOpens(owner: string, now: number): Promise<Open[]> {
  if (!owner) return [];
  try { return parseOpens(await readPrivate(owner, opensKey(owner)), now); } catch { return []; }
}
/** Log the local hour (study timezone) of a reminder open. Skips the write if the read failed. */
export function trackOpen(owner: string, zone: string, now: number, current: () => boolean = () => true): Promise<void> {
  if (!owner) return Promise.resolve();
  const run = (openChains.get(owner) ?? Promise.resolve()).catch(() => {}).then(async () => {
    let hour: number;
    try { hour = Number(localParts(now, zone || 'UTC').time.slice(0, 2)) % 24; } catch { return; }
    if (!Number.isInteger(hour)) return;
    const raw = await readPrivate(owner, opensKey(owner)); // throws on read failure: no write
    if (current()) await writePrivate(owner, opensKey(owner), JSON.stringify(recordOpen(parseOpens(raw, now), now, hour)));
  }).catch(() => {});
  openChains.set(owner, run);
  return run;
}
