import type { ScheduledReminder } from '../planner/reminder-schedule.ts';
import type { RoomTask } from './model.ts';
import type { Reminder } from './collaboration.ts';

export const ROOM_ALERT_LIMIT = 10;
// Reminders that came due this recently are still listed so their pending OS alarm is kept.
export const DUE_GRACE = 10 * 60000;
// The same alert's in-app identity (see notifications.tsx eligible.roomAlerts).
export const roomAlertId = (reminder: { id: string; revision: number }) => `room:${reminder.id}:${reminder.revision}`;
// Scheduled identifier room:<owner>:<reminder>:<revision> → in-app alert identity room:<reminder>:<revision>.
export function alertForScheduled(id: string) { const [, , reminder, revision] = id.split(':'); return `room:${reminder}:${revision}`; }
export type RoomTaskState = Pick<RoomTask, 'id' | 'status' | 'deletedAt'>;

// Mirrors the server's alert rules (mobile_collaboration_api 'alerts'): not cancelled, not completed,
// assigned to everyone or to this student, and not tied to a finished or deleted task.
export function roomReminderSchedule(owner: string, rooms: { id: string; tasks: RoomTaskState[] }[], reminders: Reminder[], now: number): ScheduledReminder[] {
  const tasks = new Map(rooms.flatMap(room => room.tasks.map(task => [task.id, task] as const)));
  const memberOf = new Set(rooms.map(room => room.id));
  return reminders
    .filter(r => memberOf.has(r.room_id) && !r.cancelled && !r.completed_at)
    .filter(r => !r.assignees?.length || r.assignees.includes(owner))
    .filter(r => { if (!r.task_id) return true; const task = tasks.get(r.task_id); return !!task && task.deletedAt === null && task.status !== 'Done'; })
    .map(r => ({ reminder: r, at: Date.parse(r.due) }))
    .filter(({ at }) => Number.isFinite(at) && at > now - DUE_GRACE)
    .sort((a, b) => a.at - b.at || a.reminder.id.localeCompare(b.reminder.id))
    .slice(0, ROOM_ALERT_LIMIT)
    // Identifier carries no room content; the revision makes an edit replace the old schedule.
    .map(({ reminder, at }) => ({ id: `room:${owner}:${reminder.id}:${reminder.revision}`, target: reminder.id, at, title: 'StudyPilot reminder', timezone: reminder.timezone }));
}
