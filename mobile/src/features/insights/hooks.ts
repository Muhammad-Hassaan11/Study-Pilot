import { useEffect, useState } from 'react';
import { effortEstimate, reminderHour, samplesFrom } from './estimate';
import { loadDone, loadOpens } from './storage';
// Both hooks are suggestions only and take `enabled` so the Smart suggestions switch can gate them.
export function useEffortEstimate(owner: string, deadlines: { id: string; type: string; courseId: string }[], kind: string, course: string, enabled = true, exclude?: string): number | null {
  const [days, setDays] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    if (!enabled || !owner) return;
    void loadDone(owner).then(store => { if (live) setDays(effortEstimate(samplesFrom(store, deadlines, exclude), kind, course)); }).catch(() => {});
    return () => { live = false; };
  }, [owner, deadlines, kind, course, enabled, exclude]);
  return enabled ? days : null;
}
export function useReminderHour(owner: string, enabled = true): number | null {
  const [hour, setHour] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    if (!enabled || !owner) return;
    const now = Date.now();
    void loadOpens(owner, now).then(opens => { if (live) setHour(reminderHour(opens, now)); }).catch(() => {});
    return () => { live = false; };
  }, [owner, enabled]);
  return enabled ? hour : null;
}
