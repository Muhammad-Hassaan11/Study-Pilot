import type { ScheduledReminder } from './reminder-schedule.ts';

type Existing = { identifier: string };
export function createReminderReconciler(ports: {
  list: () => Promise<Existing[]>;
  cancel: (id: string) => Promise<void>;
  schedule: (owner: string, reminder: ScheduledReminder) => Promise<void>;
  now?: () => number;
  // Identifier family this reconciler owns, and how many of the device's ~60 slots it may use.
  family?: string;
  limit?: number;
}) {
  const family = (ports.family ?? 'planning') + ':', limit = ports.limit ?? 50;
  let queue: Promise<unknown> = Promise.resolve();
  function serialized<T>(task: () => Promise<T>): Promise<T> {
    const next = queue.catch(() => {}).then(task);
    queue = next;
    return next;
  }
  return {
    reconcile(owner: string, desired: ScheduledReminder[], current: () => boolean) {
      return serialized(async () => {
        if (!current()) return { deferred: 0, scheduled: [] as string[] };
        const all = await ports.list(), prefix = `${family}${owner}:`;
        const unrelated = all.filter(n => !n.identifier.startsWith(family)).length;
        const now = (ports.now ?? Date.now)();
        const future = [...new Map(desired.filter(r => r.id.startsWith(prefix) && r.at > now).map(r => [r.id, r])).values()]
          .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
        const selected = future.slice(0, Math.max(0, Math.min(limit, 60 - unrelated)));
        const ids = new Set(selected.map(r => r.id));
        // Android may deliver an inexact alarm minutes after its time. A reminder that is due but
        // still wanted must keep its pending alarm, or it would be cancelled just before firing.
        const due = new Set(desired.filter(r => r.id.startsWith(prefix) && r.at <= now).map(r => r.id));
        for (const old of all.filter(n => n.identifier.startsWith(family) && !ids.has(n.identifier) && !due.has(n.identifier))) {
          if (!current()) return { deferred: 0, scheduled: [] as string[] };
          await ports.cancel(old.identifier);
        }
        const existing = new Set(all.map(n => n.identifier));
        for (const reminder of selected) {
          if (!current()) break;
          if (existing.has(reminder.id) || reminder.at <= (ports.now ?? Date.now)()) continue;
          await ports.schedule(owner, reminder);
          // An account switch or newer local edit can invalidate an in-flight
          // native call. Remove its result before the next serialized pass.
          if (!current()) await ports.cancel(reminder.id);
        }
        return { deferred: future.length - selected.length, scheduled: selected.map(r => r.id) };
      });
    },
    cancelOwner(owner: string) {
      return serialized(async () => {
        for (const n of await ports.list())
          if (n.identifier.startsWith(`${family}${owner}:`)) await ports.cancel(n.identifier);
      });
    },
  };
}
