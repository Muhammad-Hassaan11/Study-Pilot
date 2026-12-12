// What the student's LMS screens say about items and courses (spec 031). Pure: no React or React Native imports.
// Status always comes from the source. Here it only becomes words.
import { addDays, dateLabel, localParts, monday } from '../planner/time.ts';
import { acceptsFiles, isDue, isOpen, isWorkType, pastDue } from './rules.ts';
import { screens } from './screens.ts';
import type { Attempt, FileKind, LmsCourse, LmsItem, LmsItemType, LmsSource, LmsWeek } from './types.ts';

const HOUR = 3_600_000, MINUTE = 60_000;
export const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
/** A line for the screen reader: the dots between its parts become commas. */
export const spoken = (text: string) => text.replaceAll(' · ', ', ');
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
const clock = (time: string) => { const h = Number(time.slice(0, 2)); return `${h % 12 || 12}:${time.slice(3)} ${h < 12 ? 'AM' : 'PM'}`; };
const dayMonth = (date: string) => `${Number(date.slice(8))} ${dateLabel(date, { month: 'short' })}`;
const shortDate = (date: string) => `${dateLabel(date, { weekday: 'short' })} ${dayMonth(date)}`;
/** "today", "tomorrow", "Sunday", and "Sun 20 Dec" from a week away or in the past. */
function dayWord(date: string, today: string): string {
  const n = daysBetween(today, date);
  return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 1 && n < 7 ? dateLabel(date, { weekday: 'long' }) : shortDate(date);
}

// ---- dates ----

/** The day and time a due date reads as. Exactly 00:00 is 11:59 PM of the day before. */
export function dueParts(due: number, zone: string): { date: string; time: string } {
  const p = localParts(due, zone);
  return p.time === '00:00' ? { date: addDays(p.date, -1), time: '23:59' } : p;
}
/** "Due Sunday night", "Due tonight", "Due Friday, 5:00 PM", "Due Sun 20 Dec, 11:59 PM", "Was due Sun 6 Dec". */
export function dueText(due: number, now: number, zone: string): string {
  const { date, time } = dueParts(due, zone), today = localParts(now, zone).date, n = daysBetween(today, date), day = dayWord(date, today);
  if (due < now) return n === 0 ? `Was due today, ${clock(time)}` : `Was due ${day}`;
  if (time === '23:59' && n < 7) return n === 0 ? 'Due tonight' : `Due ${day} night`;
  return `Due ${day}, ${clock(time)}`;
}
/** "3 days", "14 hours", "20 minutes". Urgent is 24 hours or less. */
export function leftText(due: number, now: number, zone: string): { text: string; urgent: boolean } {
  const left = due - now;
  if (left < MINUTE) return { text: 'Less than a minute', urgent: true };
  if (left < HOUR) return { text: many(Math.floor(left / MINUTE), 'minute'), urgent: true };
  if (left < 24 * HOUR) return { text: many(Math.floor(left / HOUR), 'hour'), urgent: true };
  const days = Math.max(1, daysBetween(localParts(now, zone).date, dueParts(due, zone).date));
  return { text: many(days, 'day'), urgent: left === 24 * HOUR };
}
/** "Thu 10 Dec, 6:20 PM": a moment that has passed. */
export function momentText(at: number, zone: string): string {
  const p = localParts(at, zone);
  return `${shortDate(p.date)}, ${clock(p.time)}`;
}
/** "Today, 9:40 PM", or the date when it was another day. */
export const whenText = (at: number, now: number, zone: string): string =>
  (localParts(at, zone).date === localParts(now, zone).date ? `Today, ${clock(localParts(at, zone).time)}` : momentText(at, zone));
/** "Opens Monday, 9:00 AM". Opening at 00:00 is the start of that day, so only the day is named. */
export function opensText(opens: number, now: number, zone: string): string {
  const p = localParts(opens, zone), day = dayWord(p.date, localParts(now, zone).date);
  return p.time === '00:00' ? `Opens ${day}` : `Opens ${day}, ${clock(p.time)}`;
}
function opensShort(opens: number, now: number, zone: string): string {
  const date = localParts(opens, zone).date, n = daysBetween(localParts(now, zone).date, date);
  return n < 1 ? 'Opens today' : n === 1 ? 'Opens tomorrow' : `Opens ${n < 7 ? dateLabel(date, { weekday: 'short' }) : dayMonth(date)}`;
}

// ---- items ----

const isWork = (item: LmsItem) => isWorkType(item.type);
export const isDone = (item: LmsItem) => item.status === 'submitted' || item.status === 'late';
const byDue = (a: LmsItem, b: LmsItem) => {
  const x = a.due ?? Infinity, y = b.due ?? Infinity;
  return x < y ? -1 : x > y ? 1 : a.id.localeCompare(b.id);
};
const sorted = (items: readonly LmsItem[]) => [...items.filter((i) => !isWork(i)), ...items.filter(isWork).sort(byDue)];

/** The one task to show first: open, not submitted, with the nearest due date ahead. Work that is past its date but
 *  still accepted comes after everything that can be handed in on time. null when nothing is due. */
export function dueNext(items: readonly LmsItem[], now: number): LmsItem | null {
  const due = items.filter(isDue).sort(byDue);
  return due.find((i) => i.due! >= now) ?? due[0] ?? null;
}

export type RowStatus = { kind: 'go' } | { kind: 'done' } | { kind: 'text'; text: string; urgent: boolean };
const word = (text: string, urgent = false): RowStatus => ({ kind: 'text', text, urgent });

/** The status at the right of a row, and how a screen reader says it. */
function rowStatus(item: LmsItem, now: number, zone: string): { status: RowStatus; say: string } {
  switch (item.status) {
    case 'none': return { status: { kind: item.file?.downloaded ? 'done' : 'go' }, say: '' };
    case 'submitted': return { status: { kind: 'done' }, say: 'submitted' };
    case 'late': return { status: word('Late'), say: 'submitted late' };
    case 'closed': return { status: word('Closed', true), say: 'closed' };
    case 'in-progress': return { status: word('Started'), say: 'started' };
    case 'not-open': return item.opens === null ? { status: word('Not open'), say: 'not open yet' }
      : { status: word(opensShort(item.opens, now, zone)), say: lower(opensText(item.opens, now, zone)) };
    case 'todo': {
      if (item.due === null) return { status: { kind: 'go' }, say: '' };
      if (pastDue(item, now)) return { status: word('Past due'), say: 'late work is accepted' };
      const left = leftText(item.due, now, zone);
      return { status: word(item.due - now < MINUTE ? 'Now' : left.text, left.urgent), say: `${lower(left.text)} left` };
    }
  }
}
function rowDetail(item: LmsItem, due: string, zone: string): string {
  if (item.type === 'material') return item.file ? `${many(item.file.pages.length, 'page')}${item.file.downloaded ? ' · Downloaded' : ''}` : 'Slides';
  if (item.type === 'link') return 'Link';
  if (item.type === 'notice') return 'Notice';
  if (item.type === 'quiz' && item.quiz) return `${many(item.quiz.questions, 'question')} · ${item.quiz.minutes} min`;
  if (item.type === 'project' && item.group) return item.group;
  return item.submission ? `Submitted ${shortDate(localParts(item.submission.at, zone).date)}` : due;
}

/** One line of detail, one status, and the whole row as one sentence for a screen reader. */
export function itemRow(item: LmsItem, now: number, zone: string): { detail: string; status: RowStatus; label: string } {
  const due = item.due === null ? 'No due date' : dueText(item.due, now, zone);
  const detail = rowDetail(item, due, zone), { status, say } = rowStatus(item, now, zone);
  const parts = [item.title];
  if (isWork(item) && !item.title.toLowerCase().includes(item.type)) parts.push(item.type);
  parts.push(item.type === 'quiz' ? spoken(detail).replace(/ min$/, ' minutes') : item.type === 'project' && item.group ? detail : lower(spoken(detail)));
  if (isWork(item) && detail !== due && !isDone(item)) parts.push(lower(due));
  if (say && !(say === 'submitted' && detail.startsWith('Submitted'))) parts.push(say);
  return { detail, status, label: `${parts.join(', ')}.` };
}

/** The large line on the task page. null for slides, links and notices. */
export function statusLine(item: LmsItem, attempt: Attempt | null, now: number, zone: string): { text: string; urgent: boolean } | null {
  const plain = (text: string) => ({ text, urgent: false }), { status } = item;
  if (status === 'none') return null;
  if (isDone(item)) {
    const at = item.submission?.at ?? attempt?.finishedAt ?? null;
    const title = status === 'late' ? 'Submitted late' : item.type === 'quiz' ? 'Finished' : 'Submitted';
    return plain(at === null ? title : `${title} · ${momentText(at, zone)}`);
  }
  if (status === 'not-open') return plain(item.opens === null ? 'Not open yet' : opensText(item.opens, now, zone));
  if (status === 'in-progress') {
    if (!attempt) return plain('Started');
    const minutes = Math.ceil((attempt.endsAt - now) / MINUTE);
    return { text: minutes > 0 ? `Started · ${many(minutes, 'minute')} left` : 'Started · the time is almost over', urgent: true };
  }
  if (status === 'closed') return { text: item.due === null ? 'Closed' : `Closed · ${lower(dueText(item.due, now, zone))}`, urgent: true };
  if (item.due === null) return plain('No due date');
  const due = dueText(item.due, now, zone);
  if (pastDue(item, now)) return plain(`${due} · late work is accepted`);
  const left = leftText(item.due, now, zone);
  return { text: `${due} · ${lower(left.text)} left`, urgent: left.urgent };
}

export const typesText = (kinds: readonly FileKind[]) => {
  const names = kinds.map((k) => k.toUpperCase());
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
};
export const sizeText = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${Math.round(bytes / 104_857.6) / 10} MB`);

/** The quiet line: "10 marks · Opened Wed 9 Dec · PDF or DOCX". */
export function detailsLine(item: LmsItem, now: number, zone: string): string {
  return [
    item.group, item.marks === null ? null : many(item.marks, 'mark'),
    item.opens !== null && item.opens <= now ? `Opened ${shortDate(localParts(item.opens, zone).date)}` : null,
    typesText(item.fileTypes) || null,
  ].filter(Boolean).join(' · ');
}

type Ready = typeof screens;
export type MainAction = { title: string; href: string | null; reason: string | null };
/** The one button on the task page. Without `href` it is off and `reason` says why. null when there is nothing to do. */
export function mainAction(item: LmsItem, can: LmsSource['can'], now: number, ready: Ready = screens): MainAction | null {
  const off = (title: string, reason: string): MainAction => ({ title, href: null, reason });
  const go = (title: string, screen: keyof Ready, allowed = true): MainAction => (allowed && ready[screen]
    ? { title, href: `/lms/${screen}/${encodeURIComponent(item.id)}`, reason: null } : off(title, 'This is not available yet.'));
  if (item.type === 'material') return item.file ? go('Open slides', 'slides') : null;
  if (!isWork(item)) return null;
  const quiz = item.type === 'quiz', { status } = item, title = quiz ? 'Start quiz' : 'Submit work';
  if (status === 'not-open') return off(title, quiz ? 'You can start when it opens.' : 'You can submit when it opens.');
  if (status === 'closed') return off(title, quiz ? 'This quiz can no longer be started.' : 'Work can no longer be submitted.');
  if (quiz) return isDone(item) ? null : go(status === 'in-progress' ? 'Continue quiz' : title, 'quiz', can.quiz);
  if (!isDone(item)) return go(title, 'submit', can.submit);
  return acceptsFiles(item, now) ? go('Submit again', 'submit', can.submit) : null;
}
/** Slides open in the viewer; everything else has its own page. */
export const itemHref = (item: LmsItem, ready: Ready = screens) =>
  `/lms/${item.type === 'material' && item.file && ready.slides ? 'slides' : 'item'}/${encodeURIComponent(item.id)}`;

/** "Week 14 slides: Arrays" is "Week 14 slides" above the card and "Arrays" inside it. Without a topic the course is named. */
export function deckTitle(title: string, course: string): { top: string; topic: string } {
  const at = title.indexOf(': ');
  return at > 0 && at < title.length - 2 ? { top: title.slice(0, at), topic: title.slice(at + 2) } : { top: title, topic: course };
}

// ---- courses ----

export const courseTitle = (c: Pick<LmsCourse, 'name' | 'part'>) => (c.part === 'Lab' ? `${c.name} · Lab` : c.name);
export type CourseFilter = 'all' | 'week' | 'labs';
/** "Due this week" ends on Sunday night, like the weeks on the course page. */
export function filterCourses(courses: readonly LmsCourse[], filter: CourseFilter, now: number, zone: string): LmsCourse[] {
  const sunday = addDays(monday(localParts(now, zone).date), 6);
  return courses.filter((c) => filter === 'all' || (filter === 'labs' ? c.part === 'Lab' : c.nextDue !== null && dueParts(c.nextDue, zone).date <= sunday));
}

/** "2 files · 1 task done" */
export function weekSummary(items: readonly LmsItem[]): string {
  const count = (type: LmsItemType) => items.filter((i) => i.type === type).length;
  const files = count('material'), links = count('link'), notices = count('notice');
  const tasks = items.filter(isWork).length, done = items.filter(isDone).length;
  return [
    files ? many(files, 'file') : null, links ? many(links, 'link') : null, notices ? many(notices, 'notice') : null,
    !tasks ? null : !done ? many(tasks, 'task') : done === tasks ? `${many(done, 'task')} done` : `${done} of ${tasks} tasks done`,
  ].filter(Boolean).join(' · ');
}

export type CourseSections = { current: LmsItem[]; next: LmsItem[]; earlier: LmsWeek[]; general: LmsItem[] };
/** Every item is in exactly one place. Open work from another week is shown with this week, so it cannot be missed. */
export function courseSections(weeks: readonly LmsWeek[], week: number): CourseSections {
  const here = (w: LmsWeek, i: LmsItem) => w.n === week || isOpen(i);
  const rest = weeks.map((w) => ({ ...w, items: sorted(w.items.filter((i) => !here(w, i))) })).filter((w) => w.items.length > 0);
  return {
    current: sorted(weeks.flatMap((w) => w.items.filter((i) => here(w, i)))),
    next: sorted(rest.filter((w) => w.n > week).flatMap((w) => w.items)),
    earlier: rest.filter((w) => w.n > 0 && w.n < week).sort((a, b) => b.n - a.n),
    general: rest.filter((w) => w.n === 0).flatMap((w) => w.items),
  };
}
