import { days, type ExtractedClass } from './schema.ts';
import { occurrences, validateClass, type ClassDraft, type PlannerData, type PlannerChange } from '../planner/model.ts';
import { addDays } from '../planner/time.ts';
import { validDate, type AcademicData } from '../courses/model.ts';

export type Proposal = ExtractedClass & { id: string; courseId: string; reviewed: boolean; skipped: boolean; recurrence?: 'once'|'weekly'; date?: string };
export const normalize = (s: string) => s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
export const startFor = (p: Proposal, from: string) => p.recurrence==='once' ? p.date||'' : from;
export function draftFor(p: Proposal, academics: AcademicData, timezone: string, until: string): ClassDraft {
  return { courseId: p.courseId, periodId: academics.courses.find(c => c.id === p.courseId)?.periodId || '',
    days: p.day ? [days.indexOf(p.day)] : [], start: p.start || '', end: p.end || '',
    timezone, room: p.room || '', fold: '', cancelled: false, recurrence: p.recurrence||'weekly', until: p.recurrence==='once'?p.date:until };
}
export function proposalErrors(p: Proposal, academics: AcademicData, timezone: string, from: string, until: string) {
  const errors = Object.values(validateClass(draftFor(p, academics, timezone, until), academics));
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
