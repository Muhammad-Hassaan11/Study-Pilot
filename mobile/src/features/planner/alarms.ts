// Deadline alarms (spec 035): which deadlines ring, and when. Pure; the platform file hands the result to the native module.
import type { Deadline } from './model';

export const MAX_ALARMS = 30;
export type DeadlineAlarm = { id: string; at: number; title: string };

// Pending deadlines with a due time ring at that time. Date-only and undated deadlines do not ring.
// `zone` is accepted for symmetry with the reminder schedule; `due` is already an absolute instant.
export function deadlineAlarms(deadlines: readonly Deadline[], now: number, _zone: string, enabled: boolean): DeadlineAlarm[] {
  if (!enabled) return [];
  return deadlines
    .filter(d => !d.done && (d.dueKind ?? 'datetime') === 'datetime' && Number.isFinite(d.due) && d.due > now)
    .sort((a, b) => a.due - b.due || a.id.localeCompare(b.id))
    .slice(0, MAX_ALARMS)
    .map(d => ({ id: d.id, at: d.due, title: d.title.trim() || 'Deadline' }));
}

// Deadlines whose alarm may keep ringing or snoozing: pending ones while the switch is on. A ringing alarm for any
// other (done, deleted, switch off) is silenced at the next sync.
export function ringableDeadlines(deadlines: readonly Deadline[], enabled: boolean): string[] {
  return enabled ? deadlines.filter(d => !d.done).map(d => d.id) : [];
}

// The alarm screen (spec 035). `missing`: the deadline is gone or already done; the screen then shows the title kept
// with the alarm, or "Deadline", and only offers Slide to stop.
export type AlarmView = { title: string; detail: string; late: boolean; missing: boolean };
export function alarmView(deadline: Deadline | undefined, stored: string | null, courseName: string | undefined, now: number): AlarmView {
  if (!deadline || deadline.done) return { title: stored?.trim() || 'Deadline', detail: 'Due now', late: true, missing: true };
  const timed = (deadline.dueKind ?? 'datetime') === 'datetime' && Number.isFinite(deadline.due);
  const late = !timed || deadline.due <= now;
  const when = late ? 'Due now' : 'Due soon';
  return { title: deadline.title.trim() || stored?.trim() || 'Deadline', detail: [courseName || (deadline.courseId ? '' : 'Personal'), when].filter(Boolean).join(' · '), late, missing: false };
}

// Slide to stop: the knob must reach the end (within a few points) to count; anything less springs back.
export const SLIDE_DONE = 0.92;
export function slideProgress(dx: number, track: number): number { return track > 0 ? Math.min(1, Math.max(0, dx / track)) : 0; }
export function slideStops(dx: number, track: number): boolean { return track > 0 && slideProgress(dx, track) >= SLIDE_DONE; }

// Leave the screen: back if there is a page behind, otherwise the overview.
export function leaveTarget(canGoBack: boolean): 'back' | '/overview' { return canGoBack ? 'back' : '/overview'; }
