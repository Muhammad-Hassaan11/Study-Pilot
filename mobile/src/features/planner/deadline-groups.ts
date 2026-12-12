// The Deadlines checklist (owner, 2026-12-12): late, today, the coming week, later, no date. Pure, so it is tested.
import { compareDeadlines, deadlineDate, deadlineOverdue, dueKind, type Deadline } from './model.ts';
import { addDays, dateLabel, localParts } from './time.ts';

export type DeadlineGroup = { title: string; late: boolean; items: Deadline[] };
export function deadlineGroups(items: Deadline[], now: number, zone: string): DeadlineGroup[] {
  const today = localParts(now, zone).date, week = addDays(today, 6), groups: Record<string, Deadline[]> = { Late: [], Today: [], 'This week': [], Later: [], 'No date': [] };
  for (const item of [...items].sort(compareDeadlines)) {
    const date = deadlineDate(item, zone);
    groups[!date ? 'No date' : deadlineOverdue(item, now) ? 'Late' : date <= today ? 'Today' : date <= week ? 'This week' : 'Later'].push(item);
  }
  return Object.entries(groups).filter(([, list]) => list.length).map(([title, list]) => ({ title, late: title === 'Late', items: list }));
}

/** The short time at the end of a row: "11:59 PM" today, "Sunday" this week, "28 Dec" later, "Yesterday" when late. */
export function dueWhen(item: Deadline, now: number, zone: string): string {
  const date = deadlineDate(item, zone), today = localParts(now, zone).date;
  if (!date) return '';
  if (date === today) return dueKind(item) === 'datetime' ? new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit' }).format(item.due) : 'Today';
  if (date === addDays(today, -1)) return 'Yesterday';
  if (date === addDays(today, 1)) return 'Tomorrow';
  if (date > today && date <= addDays(today, 6)) return dateLabel(date, { weekday: 'long' });
  return dateLabel(date, date.slice(0, 4) === today.slice(0, 4) ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
}

const DAY = 86400000, WINDOW = 14;
/** The line under an item fills during its last two weeks: 0 is two weeks or more away, 1 is due or late. null without a date. */
export function timeUsed(item: Deadline, now: number, zone: string): { share: number; tone: 'calm' | 'soon' | 'now' } | null {
  const date = deadlineDate(item, zone);
  if (!date) return null;
  // A date without a time lasts until that day ends.
  const days = dueKind(item) === 'datetime' ? (item.due - now) / DAY : (Date.parse(addDays(date, 1)) - Date.parse(localParts(now, zone).date + 'T' + localParts(now, zone).time + ':00Z')) / DAY;
  return { share: Math.min(1, Math.max(0, 1 - days / WINDOW)), tone: days <= 1 ? 'now' : days <= 4 ? 'soon' : 'calm' };
}
