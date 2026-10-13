import type { Course } from '../courses/model.ts';
import { activePlanner } from '../planner/active-planner.ts';
import { deadlineDate, dueKind, type Deadline, type PlannerData } from '../planner/model.ts';
import { localParts } from '../planner/time.ts';

export function examSchedule(data: PlannerData, courses: Course[], now: number, zone: string) {
  const today = localParts(now, zone).date;
  const exams = activePlanner(data, courses).deadlines.filter(item => item.type === 'Exam');
  const compare = (a: Deadline, b: Deadline) =>
    (deadlineDate(a, zone) || '9999-99-99').localeCompare(deadlineDate(b, zone) || '9999-99-99') ||
    (dueKind(a) === 'datetime' ? a.due : 0) - (dueKind(b) === 'datetime' ? b.due : 0) || a.id.localeCompare(b.id);
  const pending = exams.filter(item => !item.done);
  const past = (item: Deadline) => dueKind(item) === 'datetime' ? item.due < now : dueKind(item) === 'date' && item.date < today;
  return {
    upcoming: pending.filter(item => dueKind(item) !== 'none' && !past(item)).sort(compare),
    past: pending.filter(past).sort(compare),
    unscheduled: pending.filter(item => dueKind(item) === 'none').sort(compare),
    completed: exams.filter(item => item.done).sort(compare),
  };
}

export function examCountdown(date: string, today: string) {
  const days = Math.round((Date.parse(date + 'T12:00:00Z') - Date.parse(today + 'T12:00:00Z')) / 86400000);
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
}
