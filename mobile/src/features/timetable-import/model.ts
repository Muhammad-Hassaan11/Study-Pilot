import { days, type ExtractedClass } from './schema.ts';
import { occurrences, validateClass, type ClassDraft, type PlannerData, type PlannerChange } from '../planner/model.ts';
import { addDays } from '../planner/time.ts';
import { courseColors, validDate, type AcademicData, type Course } from '../courses/model.ts';

export type Proposal = ExtractedClass & { id: string; courseId: string; reviewed: boolean; skipped: boolean; recurrence?: 'once'|'weekly'; date?: string };
export const normalize = (s: string) => s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
// Each class is linked by its course name: an active course of that name in the period, otherwise a
// new course shared by every row with the same name. New ids are kept across edits so retries reuse them.
export function linkCourses(rows: Proposal[], academics: AcademicData, periodId: string, newId: () => string): Proposal[] {
  const created = new Map<string, string>();
  return rows.map(r => {
    const key = normalize(r.course || '');
    if (!key) return { ...r, courseId: '' };
    const existing = academics.courses.find(c => !c.archived && c.periodId === periodId && normalize(c.name) === key);
    if (existing) return { ...r, courseId: existing.id };
    if (!created.has(key)) {
      const kept = r.courseId && !academics.courses.some(c => c.id === r.courseId) && ![...created.values()].includes(r.courseId);
      created.set(key, kept ? r.courseId : newId());
    }
    return { ...r, courseId: created.get(key)! };
  });
}
// Courses the import will add to My Courses, from the selected rows that are not linked to a saved course.
export function newCourses(rows: Proposal[], academics: AcademicData, periodId: string): Course[] {
  const result: Course[] = [], colors = courseColors.filter(c => c.value);
  for (const r of rows) {
    if (r.skipped || !r.courseId || academics.courses.some(c => c.id === r.courseId) || result.some(c => c.id === r.courseId)) continue;
    const color = colors[(academics.courses.length + result.length) % colors.length].value;
    result.push({ id: r.courseId, periodId, name: (r.course || '').trim(), code: '', credits: '', color, archived: false });
  }
  return result;
}
// Academic data as it will be once the new courses are saved, so classes can be checked before saving.
export const withNewCourses = (rows: Proposal[], academics: AcademicData, periodId: string): AcademicData =>
  ({ ...academics, courses: [...academics.courses, ...newCourses(rows, academics, periodId)] });
export const startFor = (p: Proposal, from: string) => p.recurrence==='once' ? p.date||'' : from;
export function draftFor(p: Proposal, academics: AcademicData, timezone: string, until: string): ClassDraft {
  return { courseId: p.courseId, periodId: academics.courses.find(c => c.id === p.courseId)?.periodId || '',
    days: p.day ? [days.indexOf(p.day)] : [], start: p.start || '', end: p.end || '',
    timezone, room: p.room || '', fold: '', cancelled: false, recurrence: p.recurrence||'weekly', until: p.recurrence==='once'?p.date:until };
}
export function proposalErrors(p: Proposal, academics: AcademicData, timezone: string, from: string, until: string) {
  const checks = validateClass(draftFor(p, academics, timezone, until), academics);
  if (!p.courseId) { checks.courseId = 'Enter the course name.'; delete checks.periodId; }
  const errors = Object.values(checks);
  if (!validDate(from) || !validDate(until) || until < from) errors.push('Choose a valid first and last recurrence date.');
  if (validDate(from) && validDate(until) && until > addDays(from, 365)) errors.push('Import at most one year at a time.');
  const period = academics.periods.find(v => v.id === draftFor(p, academics, timezone, until).periodId);
  if (period && ((period.start && from < period.start) || (period.end && until > period.end))) errors.push('Dates must be inside the selected academic period.');
  if (p.needs_review && !p.reviewed) errors.push(p.review_reason || 'Review this class.');
  if(p.recurrence==='once'&&(!p.date||!validDate(p.date)||p.date<from||p.date>until||new Date(p.date+'T12:00:00Z').getUTCDay()!==days.indexOf(p.day!))) errors.push('Choose a date matching this weekday inside the import range.');
  if(p.recurrence!=='once'&&validDate(from)&&validDate(until)&&p.day){
    const first=addDays(from,(days.indexOf(p.day)-new Date(from+'T12:00:00Z').getUTCDay()+7)%7);
    if(first>until)errors.push('The selected range does not include this weekday.');
  }
  return errors;
}
export function conflicts(proposals: Proposal[], academics: AcademicData, data: PlannerData, timezone: string, from: string, until: string) {
  if (!validDate(from) || !validDate(until) || until < from || until > addDays(from,365)) return [];
  const selected = proposals.filter(p => !p.skipped && !proposalErrors(p, academics, timezone, from, until).length);
  const ids = new Set(selected.map(p => p.id));
  const candidate = selected.map(p => {
    const draft = draftFor(p, academics, timezone, until), period = academics.periods.find(v => v.id === draft.periodId)!;
    return { id: p.id, versions: [{ ...draft, from:startFor(p,from), periodStart: period.start, periodEnd: period.end }], exceptions: [] };
  });
  const entries = occurrences({ ...data, series: [...data.series.filter(s => !ids.has(s.id)), ...candidate] }, from, until, timezone);
  const result = new Map<string, { kind: 'duplicate'|'overlap'|'clock'; id: string; message: string }>();
  for (const a of entries.filter(e => ids.has(e.seriesId) && !e.cancelled)) {
    if (a.issue) result.set(`clock:${a.seriesId}`, { kind:'clock', id:a.seriesId, message:`Clock change needs review on ${a.date}. Edit the import dates or skip this class.` });
    for (const b of entries) {
      if (a.seriesId === b.seriesId || b.cancelled || a.issue || b.issue || !(a.startAt < b.endAt && b.startAt < a.endAt)) continue;
      const courseA = academics.courses.find(c=>c.id===a.courseId), courseB = academics.courses.find(c=>c.id===b.courseId);
      const duplicate = a.startAt === b.startAt && a.endAt === b.endAt && (a.courseId === b.courseId || normalize(courseA?.name||a.courseId)===normalize(courseB?.name||b.courseId));
      const kind = duplicate ? 'duplicate' : 'overlap';
      const key = [a.seriesId,b.seriesId].sort().join(':')+kind;
      result.set(key,{kind,id:a.seriesId,message:`${courseA?.name || 'Class'} ${duplicate?'duplicates':'overlaps'} ${courseB?.name || 'another class'} on ${a.date}.${duplicate && a.room!==b.room?' Rooms differ.':''}`});
    }
  }
  return [...result.values()];
}

// Retain this queue and its current operation across retries, including partial saves.
export async function saveImport(
  queue: PlannerChange[],
  start: number,
  save: (change: PlannerChange) => Promise<PlannerData>,
  accepted: (count: number) => void,
) {
  for (let i=start;i<queue.length;i++) {
    const next = await save(queue[i]);
    if (queue[i+1]) queue[i+1] = { ...queue[i+1], revision:next.revision };
    accepted(i+1);
  }
}
