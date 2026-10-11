import type { Course } from '../courses/model.ts';
import { occurrenceOn, type Occurrence, type PlannerData } from '../planner/model.ts';
import { addDays, localParts } from '../planner/time.ts';
import { requirementUnits } from './requirements.ts';

export type AttendanceStatus = 'Attended' | 'Missed' | 'Unmarked';
export type AttendanceRecord = { status: AttendanceStatus; revision: number };
export function eligible(o: Occurrence | null, now: number): o is Occurrence {
  return !!o && !o.cancelled && !o.issue && Number.isFinite(o.startAt) && o.startAt <= now;
}
export function attendanceAdvice(attended: number, missed: number, requirement: string | undefined) {
  if (![attended, missed].every(n => Number.isSafeInteger(n) && n >= 0)) throw new Error('Invalid attendance counts.');
  const total = attended + missed, q = requirementUnits(requirement);
  const percentage = total ? 100 * attended / total : null;
  const display = percentage === null ? '—' : `${Number(percentage.toFixed(1))}%`;
  const base = { attended, missed, total, percentage, display, requirement: q, margin: null as number | null };
  if (q === null) return { ...base, risk: 'setup', label: 'Set your requirement', advice: 'Add a course requirement to see guidance.', count: null };
  if (q === 0) return { ...base, risk: 'none', label: 'No minimum', advice: 'This course has no minimum attendance requirement.', count: null };
  if (!total) return { ...base, risk: 'empty', label: 'No attendance recorded', advice: 'Mark a held class to see your attendance guidance.', count: null };
  // Integer cross-products preserve threshold decisions independently of display rounding.
  const a = BigInt(attended), t = BigInt(total), threshold = BigInt(q);
  const delta = a * 10000n - threshold * t;
  const margin = Number(delta) / total;
  if (delta < 0n) {
    if (q === 10000) return { ...base, margin, risk: 'below', label: 'Below requirement', advice: 'A missed class means 100% cannot be recovered with any finite number of future classes.', count: null };
    const denominator = 10000n - threshold;
    const count = Number((-delta + denominator - 1n) / denominator);
    return { ...base, margin, risk: 'below', label: 'Below requirement', advice: `Attend the next ${count} ${count === 1 ? 'class' : 'classes'} to recover.`, count };
  }
  const count = Number(delta / threshold), caution = delta <= 500n * t;
  return { ...base, margin, risk: caution ? 'caution' : 'track', label: caution ? 'Close to requirement' : 'On track', advice: count ? `Can miss the next ${count} ${count === 1 ? 'class' : 'classes'}.` : 'Cannot miss the next class.', count };
}

export function attendanceHistory(planner: PlannerData, courses: Course[], now: number) {
  const owned = new Set(courses.map(c => c.id));
  const rows: (Occurrence & { status: AttendanceStatus; revision: number })[] = [];
  for (const series of planner.series) {
    const last = series.versions.at(-1);
    if (!last || !owned.has(last.courseId)) continue;
    const today = localParts(now, last.timezone).date;
    // Iterate version intervals, preserving old schedules and skipping future dates.
    for (let i = 0; i < series.versions.length; i++) {
      const version = series.versions[i];
      const from = version.periodStart && version.periodStart > version.from ? version.periodStart : version.from;
      let end = series.versions[i + 1] ? addDays(series.versions[i + 1].from, -1) : today;
      if (version.periodEnd && version.periodEnd < end) end = version.periodEnd;
      if (today < end) end = today;
      for (let day = from; day <= end; day = addDays(day, 1)) {
        const o = occurrenceOn(series, day);
        if (!o) continue;
        if (!((!o.cancelled || (o.preserveAttendance && planner.attendance?.[o.id])) && !o.issue && Number.isFinite(o.startAt) && o.startAt <= now)) continue;
        const record = planner.attendance?.[o.id];
        rows.push({ ...o, status: record?.status ?? 'Unmarked', revision: record?.revision ?? 0 });
      }
    }
  }
  return rows.sort((a, b) => b.startAt - a.startAt || a.id.localeCompare(b.id));
}
export function attendanceSummaries(planner: PlannerData, courses: Course[], now: number) {
  const history = attendanceHistory(planner, courses, now);
  return courses.map(course => {
    const rows = history.filter(o => o.courseId === course.id);
    return { course, ...attendanceAdvice(rows.filter(o => o.status === 'Attended').length, rows.filter(o => o.status === 'Missed').length, course.attendanceRequirement), unmarked: rows.filter(o => o.status === 'Unmarked').length };
  }).sort((a, b) => (a.margin ?? Infinity) - (b.margin ?? Infinity) || a.course.name.localeCompare(b.course.name) || a.course.id.localeCompare(b.course.id));
}
