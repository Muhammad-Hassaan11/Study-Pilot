// Pure helpers for the exam datesheet import (no React Native or network imports, so tests can load them).
import type { Course } from '@/features/courses/model';

/** "MM-DD" without a year becomes the next date on or after today; "YYYY-MM-DD" stays as is. */
export function fullDate(date: string | null, today: string) {
  if (!date) return '';
  if (/^\d{4}-/.test(date)) return date;
  const year = Number(today.slice(0, 4));
  const candidate = `${year}-${date}`;
  return candidate >= today ? candidate : `${year + 1}-${date}`;
}

const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Matches a scanned course name to one of the student's courses by code or name. */
export function matchCourse(name: string | null, courses: Course[]) {
  if (!name) return null;
  const n = norm(name);
  const live = courses.filter(c => !c.archived);
  return live.find(c => c.code && n.includes(norm(c.code)))
    ?? live.find(c => norm(c.name) === n)
    ?? live.find(c => n.includes(norm(c.name)) || norm(c.name).includes(n))
    ?? null;
}
