// Pure selectors for the Overview screen (spec 028). No React: plain data + `now` (ms) + `zone` (IANA).
import { dueKind, type Deadline, type Occurrence } from '../planner/model.ts';
import { clock12 } from '../planner/clash.ts';
import { addDays, dateLabel, localParts } from '../planner/time.ts';
import type { ClubEvent } from '../clubs/model.ts';

// Weekday name for a local date: "Mon" within a week of today, "Mon 22 Dec" beyond (or in the past).
const dayName = (date: string, today: string, long = false) => {
  const far = date < today || date > addDays(today, 7), wd = dateLabel(date, { weekday: long && !far ? 'long' : 'short' });
  return far ? `${wd} ${Number(date.slice(8))} ${dateLabel(date, { month: 'short' })}` : wd;
};
const dayDiff = (from: string, to: string) => Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 86400000);

export type NextClass = { occurrence: Occurrence; label: string; minutesUntil: number; running: boolean };
// REQ-OV-020. `list` may span several days. Label is 'NEXT CLASS' today, 'TOMORROW', else the upper-case weekday.
export function nextClass(list: Occurrence[], now: number, zone: string): NextClass | null {
  const first = list.filter(o => !o.cancelled && !o.issue && o.endAt > now).sort((a, b) => a.startAt - b.startAt)[0];
  if (!first) return null;
  const today = localParts(now, zone).date, date = localParts(first.startAt, zone).date, running = first.startAt <= now;
  const label = date <= today ? 'NEXT CLASS' : date === addDays(today, 1) ? 'TOMORROW' : dayName(date, today, true).toUpperCase();
  return { occurrence: first, label, minutesUntil: running ? 0 : Math.ceil((first.startAt - now) / 60000), running };
}

export type ExamTile = { deadline: Deadline; daysLeft: number; filled: number; bars: 7 };
export type KeepAnEye = { exam?: ExamTile; dueTonight?: Deadline; club?: ClubEvent };
// The day a deadline counts toward. A datetime due at exactly 00:00 local belongs to the previous day
// ("Sun night"), so "due tonight", daysLeft, the day column and the label all agree. Date-only: its date. None: ''.
export function effectiveDay(d: Deadline, zone: string): string {
  if (dueKind(d) === 'none') return '';
  if (dueKind(d) === 'date') return d.date;
  const p = localParts(d.due, zone);
  return p.time === '00:00' ? addDays(p.date, -1) : p.date;
}
// Open = not done, has a due, and not overdue (date-only compares against today in the study zone).
const open = (d: Deadline, now: number, zone: string) => !d.done && (dueKind(d) === 'date' ? d.date >= localParts(now, zone).date : dueKind(d) === 'datetime' && d.due >= now);
const byDue = (zone: string) => (x: Deadline, y: Deadline) => sortKey(x, zone).localeCompare(sortKey(y, zone)) || x.id.localeCompare(y.id);
// Date-only deadlines sort as end of their day; datetime ones by local time.
const sortKey = (d: Deadline, zone: string) => dueKind(d) === 'date' ? d.date + ' 23:59' : localParts(d.due, zone).date + ' ' + localParts(d.due, zone).time;

// REQ-OV-040. `exams` are planner deadlines of type 'Exam'; `deadlines` are the other open deadlines.
export function keepAnEye(a: { deadlines: Deadline[]; exams: Deadline[]; clubEvents: ClubEvent[]; now: number; zone: string }): KeepAnEye {
  const { now, zone } = a, today = localParts(now, zone).date, out: KeepAnEye = {};
  const exam = a.exams.filter(d => open(d, now, zone)).sort(byDue(zone))[0];
  if (exam) { const daysLeft = Math.max(0, dayDiff(today, effectiveDay(exam, zone))); out.exam = { deadline: exam, daysLeft, filled: Math.min(7, Math.max(0, 7 - daysLeft)), bars: 7 }; }
  // A second exam due today (not the shown one) may appear here; only the shown exam is excluded.
  const tonight = a.deadlines.filter(d => d.id !== exam?.id && open(d, now, zone) && effectiveDay(d, zone) === today).sort(byDue(zone))[0];
  if (tonight) out.dueTonight = tonight;
  // Today's club events, including one already running (even if it started before midnight).
  const club = a.clubEvents.filter(e => !e.cancelled && e.endsAt > now && (e.startsAt <= now || localParts(e.startsAt, zone).date === today)).sort((x, y) => x.startsAt - y.startsAt || x.id.localeCompare(y.id))[0];
  if (club) out.club = club;
  return out;
}

export type Tone = 'danger' | 'amber' | 'focus';
export type LaterItem = { deadline: Deadline; daysLeft: number; tone: Tone };
// REQ-OV-050..052: open deadlines/exams due after today and within 7 days, up to 3, sorted by due time.
export function laterThisWeek(items: Deadline[], now: number, zone: string, exclude: Set<string>): LaterItem[] {
  const today = localParts(now, zone).date;
  return items.filter(d => !exclude.has(d.id) && open(d, now, zone)).map(d => ({ d, daysLeft: dayDiff(today, effectiveDay(d, zone)) }))
    .filter(x => x.daysLeft >= 1 && x.daysLeft <= 7).sort((x, y) => byDue(zone)(x.d, y.d)).slice(0, 3)
    .map(({ d, daysLeft }) => ({ deadline: d, daysLeft, tone: daysLeft <= 3 ? 'danger' : daysLeft <= 5 ? 'amber' : 'focus' }));
}

// REQ-OV-010: morning before 12:00, afternoon 12:00-16:59, evening from 17:00.
export function greeting(now: number, zone: string): 'Good morning' | 'Good afternoon' | 'Good evening' {
  const h = Number(localParts(now, zone).time.slice(0, 2));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

// "Wed · 3:30 PM". Date-only: "Wed · Date only". Exactly 12:00 AM reads as the previous night: "Sun night · 11:59 PM"
// (spec 031 REQ-LMS-005). Pass `now` to get "Mon 22 Dec" for days more than a week away.
export function dueLabel(d: Pick<Deadline, 'due' | 'date' | 'dueKind'>, zone: string, now?: number): string {
  const today = now == null ? '2000-01-01' : localParts(now, zone).date, name = (date: string) => now == null ? dateLabel(date, { weekday: 'short' }) : dayName(date, today);
  if (d.dueKind === 'none') return 'No due date';
  if (d.dueKind === 'date') return `${name(d.date)} · Date only`;
  const p = localParts(d.due, zone);
  return p.time === '00:00' ? `${name(addDays(p.date, -1))} night · 11:59 PM` : `${name(p.date)} · ${clock12(p.time)}`;
}
