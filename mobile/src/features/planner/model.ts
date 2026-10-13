import type { AttendanceRecord, AttendanceStatus } from '../attendance/model.ts';
import { validDate, type AcademicData } from "../courses/model.ts";
import { validTimezone } from "../foundation/model.ts";
import {
  addDays,
  dueLabel,
  localParts,
  monday,
  resolveLocal,
  validTime,
  weekday,
  type Fold,
} from "./time.ts";
export const deadlineTypes = ["Task", "Assignment", "Quiz", "Exam", "Project", "Reminder"] as const;
export type ReminderRule = { id: string; kind: 'relative' | 'absolute' | 'at-due'; minutes: number; date: string; time: string; timezone: string; fold: Fold };
export type ScheduleExtras = { recurrence?: 'once' | 'weekly'; until?: string; instructor?: string; reminderRules?: ReminderRule[] };
export type DeadlineDraft = {
  dueKind?: 'none' | 'date' | 'datetime';
  location?: string;
  end?: string;
  reminderRules?: ReminderRule[];
  title: string;
  courseId: string;
  type: (typeof deadlineTypes)[number];
  subtype: string;
  date: string;
  time: string;
  timezone: string;
  fold: Fold;
  notes: string;
  reminders: number[];
};
export type Deadline = DeadlineDraft & {
  id: string;
  due: number;
  done: boolean;
  revision: number;
  reminderRevision: number;
};
export type ClassDraft = ScheduleExtras & {
  courseId: string;
  periodId: string;
  days: number[];
  start: string;
  end: string;
  timezone: string;
  room: string;
  fold: Fold;
  cancelled: boolean;
};
export type ClassVersion = ClassDraft & {
  from: string;
  periodStart: string;
  periodEnd: string;
};
export type Exception = {
  instructor?: string;
  reminderRules?: ReminderRule[];
  preserveAttendance?: boolean;
  date: string;
  start: string;
  end: string;
  room: string;
  fold: Fold;
  cancelled: boolean;
};
export type Series = {
  removedFrom?: number;
  preservedDates?: string[];
  id: string;
  versions: ClassVersion[];
  exceptions: Exception[];
};
export type Occurrence = ClassVersion & {
  preserveAttendance?: boolean;
  id: string;
  seriesId: string;
  date: string;
  startAt: number;
  endAt: number;
  issue: string;
  conflict: boolean;
};
export type PlannerData = {
  schemaVersion?: number;
  owner: string;
  revision: number;
  series: Series[];
  deadlines: Deadline[];
  attendance?: Record<string, AttendanceRecord>;
  receipts: Record<string, string>;
};
export type PlannerChange = {
  operation: string;
  revision: number;
  id: string;
} & (
  | { kind: "class"; from: string; draft: ClassDraft }
  | { kind: "occurrence"; draft: Exception }
  | { kind: "deadline"; draft: DeadlineDraft }
  | { kind: "complete"; done: boolean }
  | { kind: "attendance"; date: string; status: AttendanceStatus }
);
export const plannerKey = (owner: string) => "studypilot.planner.v1." + owner;
export const emptyPlanner = (owner: string): PlannerData => ({
  owner,
  revision: 0,
  series: [],
  deadlines: [],
  receipts: {},
});
export const dueKind = (d: DeadlineDraft) => d.dueKind ?? 'datetime';
// Non-timed records have no instant. Zero is a storage sentinel, never a display date.
export const deadlineInstant = (d: DeadlineDraft) => dueKind(d) === 'datetime' ? resolveLocal(d.date, d.time, d.timezone, d.fold) : 0;
export const deadlineDate = (d: Deadline, zone: string) => dueKind(d) === 'none' ? '' : dueKind(d) === 'date' ? d.date : localParts(d.due, zone).date;
export const deadlineLabel = (d: Deadline, now: number, zone: string) => dueKind(d) === 'none' ? 'No due date' : dueKind(d) === 'date' ? d.date + ' ? Date only' : dueLabel(d.due, now, zone);
export const deadlineOverdue = (d: Deadline, now: number) => !d.done && (dueKind(d) === 'date' ? d.date < localParts(now, d.timezone).date : dueKind(d) === 'datetime' && d.due < now);
export function compareDeadlines(a: Deadline, b: Deadline) {
  if(dueKind(a)==='datetime'&&dueKind(b)==='datetime')return a.due-b.due||a.id.localeCompare(b.id);
  const dateA = a.date || '9999-99-99', dateB = b.date || '9999-99-99';
  return dateA.localeCompare(dateB) || (a.time || '99:99').localeCompare(b.time || '99:99') || a.id.localeCompare(b.id);
}
export function reminderInstants(rules: ReminderRule[] = [], anchor?: number) {
  return rules.map(r => ({ id: r.id, at: r.kind === 'absolute' ? resolveLocal(r.date, r.time, r.timezone, r.fold) : anchor === undefined ? NaN : anchor - (r.kind === 'relative' ? r.minutes * 60000 : 0) }));
}
export function validReminderRules(rules: unknown): rules is ReminderRule[] {
  if (rules === undefined) return true;
  if (!Array.isArray(rules) || rules.length > 8 || new Set(rules.map(r => r?.id)).size !== rules.length) return false;
  return rules.every(r => {
    if (!r || typeof r.id !== 'string' || !r.id || r.id.length > 100 || !['relative','absolute','at-due'].includes(r.kind)) return false;
    if (r.kind === 'relative') return Number.isInteger(r.minutes) && r.minutes >= 1 && r.minutes <= 525600;
    if (r.kind === 'at-due') return true;
    try { return Number.isFinite(resolveLocal(r.date, r.time, r.timezone, r.fold)); } catch { return false; }
  });
}
export function validateClass(d: ClassDraft, academics: AcademicData) {
  const e: Record<string, string> = {};
  if (d.recurrence !== undefined && !['once','weekly'].includes(d.recurrence)) e.recurrence = 'Choose once or weekly.';
  if (d.until && !validDate(d.until)) e.until = 'Use a real end date.';
  if (d.instructor !== undefined && (typeof d.instructor !== 'string' || d.instructor.length > 160)) e.instructor = 'Use 160 characters or fewer.';
  if (!validReminderRules(d.reminderRules)) e.reminderRules = 'Check reminder rules.';
  if (
    !academics.courses.some(
      (c) => c.id === d.courseId && c.periodId === d.periodId,
    )
  )
    e.courseId = "Choose an owned course in this period.";
  if (!academics.periods.some((p) => p.id === d.periodId))
    e.periodId = "Choose an academic period.";
  if (
    !Array.isArray(d.days) ||
    !d.days.length ||
    new Set(d.days).size !== d.days.length ||
    d.days.some((n) => !Number.isInteger(n) || n < 0 || n > 6)
  )
    e.days = "Select at least one weekday.";
  if (!validTime(d.start)) e.start = "Use 24-hour HH:MM.";
  if (!validTime(d.end) || d.end <= d.start)
    e.end =
      "End must follow start. Split overnight classes into separate sessions.";
  if (!validTimezone(d.timezone)) e.timezone = "Enter a valid IANA timezone.";
  if (typeof d.room !== "string" || d.room.length > 160)
    e.room = "Use 160 characters or fewer.";
  if (
    !["", "earlier", "later"].includes(d.fold) ||
    typeof d.cancelled !== "boolean"
  )
    e.fold = "Choose a valid clock-change option.";
  return e;
}
export function validateDeadline(d: DeadlineDraft, academics: AcademicData) {
  const e: Record<string, string> = {};
  if (
    typeof d.title !== "string" ||
    !d.title.trim() ||
    d.title.trim().length > 160
  )
    e.title = "Enter a title of 1–160 characters.";
  if (d.courseId && !academics.courses.some((c) => c.id === d.courseId))
    e.courseId = "Choose an owned course.";
  if (!deadlineTypes.includes(d.type))
    e.type = "Choose an assignment, quiz, exam, or project.";
  if (
    !["", "Lab report"].includes(d.subtype) ||
    (d.subtype && d.type !== "Assignment")
  )
    e.subtype = "Lab report belongs to Assignments.";
  const kind = dueKind(d);
  if (!['none','date','datetime'].includes(kind)) e.dueKind = 'Choose a due date type.';
  if (kind !== 'none' && !validDate(d.date)) e.date = "Use a real date in YYYY-MM-DD format.";
  if (kind === 'none' && (d.date || d.time)) e.date = 'An undated task has no date or time.';
  if (kind === 'date' && d.time) e.time = 'A date-only item has no time.';
  if (kind === 'datetime' && !validTime(d.time)) e.time = "Use 24-hour HH:MM.";
  if (d.type === 'Exam' && kind === 'none') e.date = 'An exam needs a date.';
  if (d.type === 'Reminder' && kind !== 'datetime') e.time = 'A reminder needs an exact time.';
  if (d.location !== undefined && (typeof d.location !== 'string' || d.location.length > 160)) e.location = 'Use 160 characters or fewer.';
  if (d.end && (kind !== 'datetime' || !validTime(d.end) || d.end <= d.time)) e.end = 'End must follow start on the same day.';
  if (!validReminderRules(d.reminderRules) || (kind !== 'datetime' && (d.reminderRules?.some(r => r.kind !== 'absolute') || d.reminders.length))) e.reminderRules = 'Relative reminders need a timed due date.';
  if (!validTimezone(d.timezone)) e.timezone = "Enter a valid IANA timezone.";
  if (!["", "earlier", "later"].includes(d.fold))
    e.fold = "Choose a valid clock-change option.";
  if (kind === 'datetime' && !e.date && !e.time && !e.timezone && !e.fold) {
    try {
      resolveLocal(d.date, d.time, d.timezone, d.fold);
    } catch (error) {
      e.time = (error as Error).message;
    }
  }
  if (typeof d.notes !== "string" || d.notes.length > 5000)
    e.notes = "Use 5,000 characters or fewer.";
  if (
    !Array.isArray(d.reminders) ||
    d.reminders.length > 8 ||
    new Set(d.reminders).size !== d.reminders.length ||
    d.reminders.some((n) => !Number.isInteger(n) || n <= 0 || n > 525600)
  )
    e.reminders = "Choose distinct positive reminder offsets, up to one year.";
  return e;
}
export function versionOn(series: Series, date: string) {
  return series.versions.filter((v) => v.from <= date).at(-1);
}
export function occurrenceOn(series: Series, date: string): Occurrence | null {
  const v = versionOn(series, date);
  if (!v) return null;
  if ((v.recurrence === 'once' && date !== v.from) || (v.until && date > v.until)) return null;
  const exception = series.exceptions.find((e) => e.date === date);
  if (
    !exception &&
    ((v.recurrence !== 'once' && !v.days.includes(weekday(date))) ||
      (v.periodStart && date < v.periodStart) ||
      (v.periodEnd && date > v.periodEnd))
  )
    return null;
  const record = { ...v, ...exception };
  let startAt = NaN,
    endAt = NaN,
    issue = "";
  try {
    startAt = resolveLocal(date, record.start, v.timezone, record.fold);
    endAt = resolveLocal(date, record.end, v.timezone, record.fold);
    if (endAt <= startAt) throw new Error("End must follow start.");
  } catch (e) {
    issue = (e as Error).message;
  }
  if (series.removedFrom !== undefined && startAt >= series.removedFrom && !series.preservedDates?.includes(date)) record.cancelled = true;
  return {
    ...record,
    id: series.id + ":" + date,
    seriesId: series.id,
    date,
    startAt,
    endAt,
    issue,
    conflict: false,
  };
}
export function occurrences(
  data: PlannerData,
  from: string,
  to: string,
  zone: string,
): Occurrence[] {
  const result: Occurrence[] = [];
  // A recurrence date may display on an adjacent date in the study timezone.
  for (
    let date = addDays(from, -1), n = 0;
    date <= addDays(to, 1) && n < 370;
    date = addDays(date, 1), n++
  )
    for (const series of data.series) {
      const o = occurrenceOn(series, date);
      if (!o) continue;
      const display = Number.isFinite(o.startAt)
        ? localParts(o.startAt, zone).date
        : date;
      if (display >= from && display <= to) result.push(o);
    }
  result.sort(
    (a, b) =>
      a.startAt - b.startAt ||
      a.date.localeCompare(b.date) ||
      a.id.localeCompare(b.id),
  );
  return result.map((a) => ({
    ...a,
    conflict:
      !a.cancelled &&
      !a.issue &&
      result.some(
        (b) =>
          a.id !== b.id &&
          !b.cancelled &&
          !b.issue &&
          a.startAt < b.endAt &&
          b.startAt < a.endAt,
      ),
  }));
}
export function summary(data: PlannerData, now: number, zone: string) {
  const today = localParts(now, zone).date,
    week = monday(today);
  const all = occurrences(data, today, addDays(today, 7), zone).filter(
    (o) => !o.cancelled && !o.issue,
  );
  const pending = data.deadlines
    .filter((d) => !d.done)
    .sort(compareDeadlines);
  return {
    today,
    week,
    next:
      all.find((o) => o.startAt <= now && now < o.endAt) ??
      all.find((o) => o.startAt > now),
    classesToday: all.filter((o) => localParts(o.startAt, zone).date === today)
      .length,
    weekDeadlines: pending.filter((d) => {
      const date = deadlineDate(d, zone);
      return date >= week && date <= addDays(week, 6);
    }),
    overdue: pending.filter((d) => deadlineOverdue(d, now)),
    upcoming: pending.filter((d) => dueKind(d) !== 'none' && !deadlineOverdue(d, now)),
  };
}
export function applyPlannerChange(
  current: PlannerData,
  change: PlannerChange,
  academics: AcademicData,
  now: number,
): PlannerData {
  if (current.owner !== academics.owner)
    throw new Error("Workspace identity changed.");
  if (!change.operation || !change.id || !Number.isSafeInteger(change.revision))
    throw new Error("Invalid change identity.");
  const fingerprint = JSON.stringify(change);
  if (current.receipts[change.operation]) {
    if (current.receipts[change.operation] !== fingerprint)
      throw new Error("This retry has different data.");
    return current;
  }
  if (current.revision !== change.revision)
    throw new Error(
      "Your planner changed elsewhere. Reload saved data and review your draft.",
    );
  const next: PlannerData = {
    ...current,
    series: [...current.series],
    deadlines: [...current.deadlines],
    revision: current.revision + 1,
    receipts: { ...current.receipts, [change.operation]: fingerprint },
  };
  if (change.kind === "attendance") {
    const series = current.series.find(s => s.id === change.id);
    const o = series && validDate(change.date) ? occurrenceOn(series, change.date) : null;
    if (!o || o.cancelled || o.issue || !Number.isFinite(o.startAt) || o.startAt > now || !academics.courses.some(c => c.id === o.courseId && c.periodId === o.periodId))
      throw new Error("Only started, non-cancelled classes in your workspace can be marked.");
    if (!["Attended", "Missed", "Unmarked"].includes(change.status)) throw new Error("Choose an attendance status.");
    next.attendance = { ...current.attendance, [o.id]: { status: change.status, revision: (current.attendance?.[o.id]?.revision ?? 0) + 1 } };
  } else if (change.kind === "deadline" || change.kind === "complete") {
    const index = next.deadlines.findIndex((d) => d.id === change.id),
      prior = next.deadlines[index];
    let record: Deadline;
    if (change.kind === "complete") {
      if (!prior || typeof change.done !== "boolean")
        throw new Error("Deadline unavailable.");
      record = {
        ...prior,
        done: change.done,
        revision: prior.revision + 1,
        reminderRevision: prior.revision + 1,
      };
    } else {
      if (Object.keys(validateDeadline(change.draft, academics)).length)
        throw new Error("Check the deadline fields.");
      const d = change.draft;
      const revision = (prior?.revision ?? 0) + 1;
      record = {
        ...d,
        title: d.title.trim(),
        id: change.id,
        due: deadlineInstant(d),
        done: prior?.done ?? false,
        revision,
        reminderRevision: revision,
      };
    }
    if (index < 0) {
      if (next.deadlines.length >= 2000)
        throw new Error("Planner limit: 2,000 deadlines.");
      next.deadlines.push(record);
    } else next.deadlines[index] = record;
  } else {
    const index = next.series.findIndex((s) => s.id === change.id),
      prior = next.series[index];
    if (change.kind === "class") {
      const d = change.draft;
      if (
        Object.keys(validateClass(d, academics)).length ||
        !validDate(change.from)
      )
        throw new Error("Check the class fields and start date.");
      const old = prior?.versions.at(-1);
      // Future series changes start no earlier than tomorrow in both saved zones.
      // Today's individual session can still be changed before it starts.
      if (
        old &&
        (change.from <= localParts(now, old.timezone).date ||
          change.from <= localParts(now, d.timezone).date ||
          change.from < old.from ||
          old.courseId !== d.courseId ||
          old.periodId !== d.periodId)
      )
        throw new Error(
          "Future changes must start tomorrow or later, after the latest revision, and keep the original course.",
        );
      const period = academics.periods.find((p) => p.id === d.periodId)!;
      if (d.until && (d.until < change.from || (period.end && d.until > period.end))) throw new Error('Check the recurrence end date.');
      if (period.end && change.from > period.end)
        throw new Error("The recurrence starts after the period ends.");
      const v: ClassVersion = {
        ...d,
        from: change.from,
        room: d.room.trim(),
        periodStart: period.start,
        periodEnd: period.end,
      };
      const record = {
        ...prior,
        id: change.id,
        versions: [
          ...(prior?.versions.filter((v) => v.from < change.from) ?? []),
          v,
        ],
        exceptions: prior?.exceptions ?? [],
      };
      if (index < 0) {
        if (next.series.length >= 500)
          throw new Error("Planner limit: 500 class series.");
        next.series.push(record);
      } else next.series[index] = record;
    } else {
      if (!prior || !validDate(change.draft.date))
        throw new Error("Occurrence unavailable.");
      const o = occurrenceOn(prior, change.draft.date),
        d = change.draft;
      if (
        !o ||
        d.date < localParts(now, o.timezone).date ||
        (Number.isFinite(o.startAt) && o.startAt <= now)
      )
        throw new Error(
          "Historical and in-progress occurrences are preserved. Choose a future occurrence.",
        );
      if (
        !validReminderRules(d.reminderRules) ||
        (d.instructor !== undefined && (typeof d.instructor !== 'string' || d.instructor.length > 160)) ||
        !validTime(d.start) ||
        !validTime(d.end) ||
        d.end <= d.start ||
        typeof d.room !== "string" ||
        d.room.length > 160 ||
        typeof d.cancelled !== "boolean" ||
        !["", "earlier", "later"].includes(d.fold)
      )
        throw new Error("Check the occurrence fields.");
      if (
        !d.cancelled &&
        (resolveLocal(d.date, d.start, o.timezone, d.fold) <= now ||
          resolveLocal(d.date, d.end, o.timezone, d.fold) <=
            resolveLocal(d.date, d.start, o.timezone, d.fold))
      )
        throw new Error("Choose a future start and a later end.");
      next.series[index] = {
        ...prior,
        exceptions: [
          ...prior.exceptions.filter((e) => e.date !== d.date),
          { ...d, room: d.room.trim() },
        ],
      };
    }
  }
  return next;
}
export function parsePlanner(raw: string | null, owner: string): PlannerData {
  if (!raw) return emptyPlanner(owner);
  try {
    const d = JSON.parse(raw) as PlannerData;
    if (
      d.owner !== owner ||
      !Number.isSafeInteger(d.revision) ||
      d.revision < 0 ||
      !Array.isArray(d.series) ||
      !Array.isArray(d.deadlines) ||
      !d.receipts ||
      typeof d.receipts !== "object" ||
      Array.isArray(d.receipts)
    )
      throw new Error();
    if (
      new Set(d.series.map((s) => s.id)).size !== d.series.length ||
      new Set(d.deadlines.map((s) => s.id)).size !== d.deadlines.length
    )
      throw new Error();
    for (const s of d.series) {
      if (
        !s.id ||
        !Array.isArray(s.versions) ||
        !s.versions.length ||
        !Array.isArray(s.exceptions)
      )
        throw new Error();
      for (const v of s.versions)
        if (
          (v.recurrence !== undefined && !['once','weekly'].includes(v.recurrence)) ||
          (v.until && (!validDate(v.until) || v.until < v.from)) ||
          !validReminderRules(v.reminderRules) ||
          !validDate(v.from) ||
          !validTime(v.start) ||
          !validTime(v.end) ||
          v.end <= v.start ||
          !validTimezone(v.timezone) ||
          !Array.isArray(v.days) ||
          !v.days.length ||
          v.days.some((n) => !Number.isInteger(n) || n < 0 || n > 6) ||
          typeof v.room !== "string" ||
          typeof v.cancelled !== "boolean" ||
          !["", "earlier", "later"].includes(v.fold) ||
          (v.periodStart && !validDate(v.periodStart)) ||
          (v.periodEnd && !validDate(v.periodEnd))
        )
          throw new Error();
      if (s.versions.some((v, i) => i > 0 && v.from <= s.versions[i - 1].from))
        throw new Error();
      for (const e of s.exceptions)
        if (
          !validDate(e.date) ||
          !validTime(e.start) ||
          !validTime(e.end) ||
          e.end <= e.start ||
          typeof e.room !== "string" ||
          typeof e.cancelled !== "boolean" ||
          !["", "earlier", "later"].includes(e.fold)
        )
          throw new Error();
    }
    for (const item of d.deadlines)
      if (
        !item.id ||
        typeof item.title !== "string" ||
        !deadlineTypes.includes(item.type) ||
        !validReminderRules(item.reminderRules) ||
        !Number.isFinite(item.due) ||
        deadlineInstant(item) !==
          item.due ||
        typeof item.done !== "boolean" ||
        !Array.isArray(item.reminders) ||
        !Number.isSafeInteger(item.revision) ||
        item.reminderRevision !== item.revision
      )
        throw new Error();
    if (d.attendance !== undefined) {
      if (!d.attendance || typeof d.attendance !== 'object' || Array.isArray(d.attendance)) throw new Error();
      for (const [id, record] of Object.entries(d.attendance)) {
        const split = id.lastIndexOf(':');
        const series = d.series.find(s => s.id === id.slice(0, split));
        const date = id.slice(split + 1);
        if (!series || !validDate(date) || !occurrenceOn(series, date) || !record || !['Attended','Missed','Unmarked'].includes(record.status) || !Number.isSafeInteger(record.revision) || record.revision < 1) throw new Error();
      }
    }
    return d;
  } catch {
    throw new Error(
      "Saved planner data could not be read. Stored data has not been replaced.",
    );
  }
}
