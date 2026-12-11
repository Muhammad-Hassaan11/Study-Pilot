// Workout reminders (SRS §3.8, FR-R1/R2). Pure schedule; the platform side reuses the planner reconciler.
import type { ScheduledReminder } from '../planner/reminder-schedule.ts';
import { addDays, localParts, resolveLocal, validTime, weekday } from '../planner/time.ts';

export type WorkoutReminder = { on: boolean; time: string; days: number[]; title?: string };
export const defaultWorkoutReminder = (): WorkoutReminder => ({ on: false, time: '18:00', days: [1, 3, 5] });

export function parseWorkoutReminder(raw: unknown): WorkoutReminder {
  const v = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const days = Array.isArray(v.days) ? [...new Set(v.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [];
  return {
    on: v.on === true,
    time: typeof v.time === 'string' && validTime(v.time) ? v.time : '18:00',
    days: days.length ? days : [1, 3, 5],
    title: typeof v.title === 'string' && v.title.trim() ? v.title.trim().slice(0, 60) : undefined,
  };
}

export function workoutReminders(owner: string, s: WorkoutReminder, now: number, zone: string, days = 14): ScheduledReminder[] {
  if (!s.on || !validTime(s.time) || !s.days.length) return [];
  const today = localParts(now, zone).date;
  const out: ScheduledReminder[] = [];
  for (let i = 0; i <= days; i++) {
    const date = addDays(today, i);
    if (!s.days.includes(weekday(date))) continue;
    let at: number;
    try { at = resolveLocal(date, s.time, zone, 'earlier'); } catch { continue; }
    if (at <= now) continue;
    out.push({ id: `workout:${owner}:${date}`, target: '/wellness', at, title: s.title || 'Workout time', timezone: zone });
  }
  return out;
}
export const workoutReminderKey = (owner: string) => 'studypilot.wellness.workout-reminder.v1.' + owner;
// Settings changes tell the scheduler to run again.
const listeners = new Set<() => void>();
export function onWorkoutReminderChange(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function workoutReminderChanged() { for (const l of listeners) l(); }
