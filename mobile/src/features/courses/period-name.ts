export type Term = 'Fall' | 'Spring';
export const terms: Term[] = ['Fall', 'Spring'];

// Academic periods are named "Fall 2026" / "Spring 2027". Older free-text names are guessed from
// the start date (or today): July–December is Fall, January–June is Spring.
export function parseTerm(name: string, start: string, now: Date = new Date()): { term: Term; year: number } {
  const match = /^(Fall|Spring) (\d{4})$/.exec(name.trim());
  if (match) return { term: match[1] as Term, year: Number(match[2]) };
  const base = /^\d{4}-\d{2}-\d{2}$/.test(start) ? new Date(start + 'T12:00:00') : now;
  return { term: base.getMonth() >= 6 ? 'Fall' : 'Spring', year: base.getFullYear() };
}
export const termName = (term: Term, year: number) => `${term} ${year}`;
export function termYears(now: Date = new Date(), keep?: number) {
  const current = now.getFullYear(), years = [current - 1, current, current + 1, current + 2];
  return keep && !years.includes(keep) ? [...years, keep].sort() : years;
}
