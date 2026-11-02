import { occurrences, type Occurrence, type PlannerData } from './model.ts';
import { activePlanner } from './active-planner.ts';
import { localParts } from './time.ts';
import type { Course } from '../courses/model.ts';

// "14:05" -> "2:05 PM"
export function clock12(time: string) {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

// Classes (from active courses) that overlap the time between startAt and endAt.
export function classClashes(data: PlannerData, courses: Course[], startAt: number, endAt: number, zone: string): Occurrence[] {
  if (!Number.isFinite(startAt) || !Number.isFinite(endAt) || endAt <= startAt) return [];
  return occurrences(activePlanner(data, courses), localParts(startAt, zone).date, localParts(endAt, zone).date, zone)
    .filter(o => !o.cancelled && !o.issue && o.startAt < endAt && startAt < o.endAt);
}

// "Clashes with Data Structures (5:00 PM)", or "" when nothing overlaps.
export function clashLabel(clashes: Occurrence[], courses: Course[], zone: string) {
  const first = clashes[0];
  if (!first) return '';
  const name = courses.find(c => c.id === first.courseId)?.name || 'a class';
  const more = clashes.length > 1 ? ` +${clashes.length - 1}` : '';
  return `Clashes with ${name} (${clock12(localParts(first.startAt, zone).time)})${more}`;
}
