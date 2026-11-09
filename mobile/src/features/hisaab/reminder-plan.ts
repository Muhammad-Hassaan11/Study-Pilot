import type { ScheduledReminder } from '../planner/reminder-schedule';
import { resolveLocal } from '../planner/time.ts';
import { addDays } from './format.ts';
import type { HisaabStore } from './model.ts';

export const REMINDER_TARGET = 'hisaab-report';

// The evening reminder for the next 7 days, skipping today once today's report is saved.
export function hisaabReminders(store: HisaabStore, today: string, zone: string, now: number): ScheduledReminder[] {
  const { on, time } = store.settings.reminder;
  if (!store.setup || !on) return [];
  const out: ScheduledReminder[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(today, i);
    if (store.reports[date]) continue;
    let at: number;
    try { at = resolveLocal(date, time, zone, 'earlier'); } catch { continue; }
    if (at > now) out.push({ id: `hisaab:${store.owner}:${date}`, target: REMINDER_TARGET, at, title: 'Hisaab report', timezone: zone });
  }
  return out;
}
