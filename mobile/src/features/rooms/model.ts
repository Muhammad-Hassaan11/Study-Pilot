import { resolveLocal, localParts, validTime, type Fold } from '../planner/time.ts';
import { validDate } from '../courses/model.ts';
import { validTimezone } from '../foundation/model.ts';

export const statuses = ['To do', 'Doing', 'Done'] as const;
export type TaskStatus = typeof statuses[number];
export type Member = { id: string; name: string };
export type RoomTask = {
  id: string; title: string; due: number; timezone: string; owner: string | null;
  status: TaskStatus; revision: number; completedAt: number | null;
  completedBy: string | null; creditedOwner: string | null; deletedAt: number | null;
};
export type Room = {
  ownerUserId?: string | null; revision?: number; transfer?: {recipient:string;expires:string}|null;
  id: string; name: string; subject: string; due: number; timezone: string;
  members: Member[]; tasks: RoomTask[];
};
export type Activity = { id: string; actor: string; action: string; title: string; at: number };
export type TimeDraft = { date: string; time: string; timezone: string; fold: Fold };
export type RoomDraft = TimeDraft & { name: string; subject: string };
export type TaskDraft = TimeDraft & { title: string; owner: string; status: TaskStatus };
export function validateTime(draft: TimeDraft): Record<string, string> {
  if(!validDate(draft.date))return {date:'Use a real date in YYYY-MM-DD format.'};
  if(!validTime(draft.time))return {time:'Use a time in 24-hour HH:MM format.'};
  if(!validTimezone(draft.timezone))return {timezone:'Enter a valid IANA timezone.'};
  try { resolveLocal(draft.date, draft.time, draft.timezone, draft.fold); return {}; }
  catch (e) { return { time: (e as Error).message }; }
}
export function validateRoom(draft: RoomDraft): Record<string, string> {
  const errors = validateTime(draft);
  if (!draft.name.trim() || draft.name.trim().length > 100) errors.name = 'Enter a room name of 1–100 characters.';
  if (!draft.subject.trim() || draft.subject.trim().length > 160) errors.subject = 'Enter a subject of 1–160 characters.';
  return errors;
}
export function validateTask(draft: TaskDraft, room: Room): Record<string, string> {
  const errors = validateTime(draft);
  if (!draft.title.trim() || draft.title.trim().length > 160) errors.title = 'Enter a title of 1–160 characters.';
  if (!statuses.includes(draft.status)) errors.status = 'Choose a task status.';
  if (draft.owner && !room.members.some(m => m.id === draft.owner)) errors.owner = 'Choose a current member or Unassigned.';
  return errors;
}
export function boardSummary(tasks: RoomTask[]) {
  const active = tasks.filter(t => t.deletedAt === null);
  const counts = { 'To do': 0, Doing: 0, Done: 0 };
  active.forEach(t => counts[t.status]++);
  return { counts, total: active.length, done: counts.Done, percent: active.length ? Math.round(counts.Done / active.length * 100) : null };
}
export function statusTasks(tasks: RoomTask[], status: TaskStatus) {
  return tasks.filter(t => t.deletedAt === null && t.status === status).sort((a, b) =>
    (status === 'Done' ? (b.completedAt ?? 0) - (a.completedAt ?? 0) : a.due - b.due) || a.id.localeCompare(b.id));
}
export function deadlineCountdown(due: number, now: number, zone: string) {
  if (due < now) return 'Deadline passed';
  const days = Math.round((Date.parse(localParts(due, zone).date) - Date.parse(localParts(now, zone).date)) / 86400000);
  return days === 0 ? 'Due today' : `${days} day${days === 1 ? '' : 's'} left`;
}
export function dueWarning(due: number, finalDue: number, now: number) {
  return [due < now ? 'This due time is in the past.' : '', due > finalDue ? 'This task is due after the final submission.' : ''].filter(Boolean).join(' ');
}
export function inviteToken(value: string) {
  const trimmed = value.trim();
  if (/^[a-f0-9]{64}$/i.test(trimmed)) return trimmed.toLowerCase();
  try { const token = new URL(trimmed).searchParams.get('token') ?? ''; return /^[a-f0-9]{64}$/i.test(token) ? token.toLowerCase() : ''; }
  catch { return ''; }
}
