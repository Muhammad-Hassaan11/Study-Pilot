// The home screen widget's pure parts (spec 033): what it stores, the order, and the colour for a due time and now.
// No React Native here, so node tests can run it.
import type { Course } from '../courses/model.ts';
import { dueKind, type Deadline } from '../planner/model.ts';
import { addDays, dateLabel, localParts } from '../planner/time.ts';

export const WIDGET_NAME = 'KaivoDeadlines';
export const SNAPSHOT_KEY = 'kaivo.widget.snapshot.v1';
export const PAGE_KEY = 'kaivo.widget.page.v1';
export const MAX_CARDS = 5;

/** Only what the widget shows. `date` is set for date-only deadlines, which are due when that day ends. */
export type WidgetItem = { id: string; title: string; course: string; due: number; date: string; kind: 'date' | 'datetime' };
/** `owner` is the signed-in account; null means nobody is signed in and the widget shows "Open Kaivo". */
export type WidgetSnapshot = { v: 1; owner: string | null; zone: string; items: WidgetItem[] };
export type WidgetState = 'late' | 'soon' | 'amber' | 'green';

export const signedOutSnapshot = (): WidgetSnapshot => ({ v: 1, owner: null, zone: 'UTC', items: [] });

// Same order as the app's lists: date-only deadlines count as the end of their day, datetimes by local time.
const sortKey = (d: Pick<WidgetItem, 'kind' | 'date' | 'due'>, zone: string) => {
  if (d.kind === 'date') return d.date + ' 23:59';
  const p = localParts(d.due, zone);
  return p.date + ' ' + p.time;
};

/** Pending deadlines with a due date, late first then soonest, at most five. Archived courses are left out by the caller. */
export function buildSnapshot(owner: string, deadlines: Deadline[], courses: Pick<Course, 'id' | 'name'>[], zone: string): WidgetSnapshot {
  const names = new Map(courses.map(c => [c.id, c.name]));
  const items = deadlines.filter(d => !d.done && dueKind(d) !== 'none').map((d): WidgetItem => {
    const kind = dueKind(d) === 'date' ? 'date' : 'datetime';
    return { id: d.id, title: d.title, course: names.get(d.courseId) ?? '', due: kind === 'datetime' ? d.due : 0, date: kind === 'date' ? d.date : '', kind };
  }).sort((a, b) => sortKey(a, zone).localeCompare(sortKey(b, zone)) || a.id.localeCompare(b.id));
  return { v: 1, owner, zone, items: items.slice(0, MAX_CARDS) };
}

const str = (v: unknown) => typeof v === 'string' ? v : '';
/** Anything broken reads as signed out, so the widget never shows half a snapshot. */
export function parseSnapshot(raw: string | null): WidgetSnapshot {
  try {
    const v = JSON.parse(raw ?? '') as Partial<WidgetSnapshot>;
    if (v?.v !== 1 || typeof v.owner !== 'string' || !v.owner || !Array.isArray(v.items)) return signedOutSnapshot();
    const items = v.items.filter((i): i is WidgetItem => !!i && typeof i.id === 'string' && typeof i.title === 'string' && (i.kind === 'date' ? /^\d{4}-\d{2}-\d{2}$/.test(i.date) : i.kind === 'datetime' && Number.isFinite(i.due)))
      .map(i => ({ id: i.id, title: i.title, course: str(i.course), due: i.kind === 'datetime' ? i.due : 0, date: i.kind === 'date' ? i.date : '', kind: i.kind }));
    return { v: 1, owner: v.owner, zone: str(v.zone) || 'UTC', items: items.slice(0, MAX_CARDS) };
  } catch { return signedOutSnapshot(); }
}

// The day a deadline counts toward, as effectiveDay in features/overview/select.ts: a datetime at 00:00 belongs to the day before.
function effectiveDay(item: WidgetItem, zone: string) {
  if (item.kind === 'date') return item.date;
  const p = localParts(item.due, zone);
  return p.time === '00:00' ? addDays(p.date, -1) : p.date;
}
const dayDiff = (from: string, to: string) => Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 86400000);
const late = (item: WidgetItem, now: number, zone: string) => item.kind === 'date' ? item.date < localParts(now, zone).date : item.due < now;

/** Late = red; today or tomorrow = orange; 2 to 4 days = amber; 5 days or more = green. */
export function widgetState(item: WidgetItem, now: number, zone: string): WidgetState {
  if (late(item, now, zone)) return 'late';
  const days = dayDiff(localParts(now, zone).date, effectiveDay(item, zone));
  return days <= 1 ? 'soon' : days <= 4 ? 'amber' : 'green';
}

/** The words after the course: "1 day late", "Tonight 11:59 PM", "Tomorrow", "In 3 days", "Friday, in 6 days", "28 Dec". */
export function widgetWhen(item: WidgetItem, now: number, zone: string): string {
  const today = localParts(now, zone).date, day = effectiveDay(item, zone), days = dayDiff(today, day);
  const time = item.kind === 'datetime' ? new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit' }).format(item.due) : '';
  if (late(item, now, zone)) return days < 0 ? `${-days} day${days === -1 ? '' : 's'} late` : 'Late';
  if (days === 0) return time ? (localParts(item.due, zone).time >= '18:00' || localParts(item.due, zone).time === '00:00' ? 'Tonight ' : 'Today ') + time : 'Today';
  if (days === 1) return time ? 'Tomorrow ' + time : 'Tomorrow';
  if (days <= 4) return `In ${days} days`;
  if (days <= 6) return `${dateLabel(day, { weekday: 'long' })}, in ${days} days`;
  return dateLabel(day, day.slice(0, 4) === today.slice(0, 4) ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
}

/** A card ready to draw. The order never changes with time (late ones are the earliest), only the colours and words do. */
export type WidgetCard = { id: string; title: string; sub: string; state: WidgetState; uri: string };
export function widgetCards(snapshot: WidgetSnapshot, now: number): WidgetCard[] {
  return snapshot.items.map(item => {
    const when = widgetWhen(item, now, snapshot.zone);
    return { id: item.id, title: item.title, sub: item.course ? item.course + ' · ' + when : when, state: widgetState(item, now, snapshot.zone), uri: 'studypilot://deadline-editor?id=' + encodeURIComponent(item.id) };
  });
}
/** The tap on the dots: the next card, then back to the first. */
export const nextPage = (page: number, count: number) => count ? (page + 1) % Math.min(count, MAX_CARDS) : 0;
export const clampPage = (page: number, count: number) => count && Number.isInteger(page) && page >= 0 ? page % Math.min(count, MAX_CARDS) : 0;
