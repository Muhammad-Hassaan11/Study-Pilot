// The rules that the demo model, its source and the screens share (spec 031), so each is written once. Pure.
import { localCandidates } from '../planner/time.ts';
import type { LmsItem, LmsItemType } from './types.ts';

/** The instant of a local wall time. A time skipped by a clock change moves forward one hour. */
export function instant(date: string, time: string, zone: string): number {
  const later = `${String(Number(time.slice(0, 2)) + 1).padStart(2, '0')}:${time.slice(3)}`;
  return localCandidates(date, time, zone)[0] ?? localCandidates(date, later, zone)[0] ?? Date.parse(`${date}T${time}:00Z`);
}

export const isWorkType = (t: LmsItemType): boolean => t === 'assignment' || t === 'project' || t === 'quiz';

export const notOpenYet = (item: Pick<LmsItem, 'opens'>, now: number): boolean => item.opens != null && now < item.opens;
/** After the due time. The due moment itself is still on time. */
export const pastDue = (item: Pick<LmsItem, 'due'>, at: number): boolean => item.due != null && at > item.due;

/** Past due with no way to hand in. A quiz cannot be started after its due time, so late work never applies to it. */
export const closedAfterDue = (item: Pick<LmsItem, 'type' | 'due' | 'allowLate'>, now: number): boolean =>
  isWorkType(item.type) && pastDue(item, now) && (item.type === 'quiz' || !item.allowLate);

/** Whether files can be handed in now. Sending again is only possible until the due time, so work that was on time never becomes late. */
export const acceptsFiles = (item: Pick<LmsItem, 'type' | 'opens' | 'due' | 'allowLate' | 'submission'>, now: number): boolean =>
  (item.type === 'assignment' || item.type === 'project') && !notOpenYet(item, now)
  && !closedAfterDue(item, now) && !(item.submission != null && pastDue(item, now));

/** Open and not handed in yet. `status` is the one the source gave. */
export const isOpen = (item: Pick<LmsItem, 'status'>): boolean => item.status === 'todo' || item.status === 'in-progress';
/** What counts as "due" for a student: in "Due next", in a course's "2 due" and in the filter. Work without a date is not due. */
export const isDue = (item: Pick<LmsItem, 'status' | 'due'>): boolean => isOpen(item) && item.due !== null;
