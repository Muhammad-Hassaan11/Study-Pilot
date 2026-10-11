import { validRequirement } from '../attendance/requirements.ts';
export type Period = { id: string; name: string; start: string; end: string };
export type Course = { id: string; periodId: string; name: string; code: string; credits: string; color: string; archived: boolean; attendanceRequirement?: string };
export type PeriodDraft = Omit<Period, 'id'>;
export type CourseDraft = Omit<Course, 'id' | 'archived' | 'attendanceRequirement'>;
export type AcademicData = { owner: string; revision: number; defaultAttendance?: string; periods: Period[]; courses: Course[]; receipts: Record<string, string> };
export type Change = { operation: string; revision: number } & (
  { kind: 'period'; id: string; draft: PeriodDraft } |
  { kind: 'course'; id: string; draft: CourseDraft } |
  { kind: 'archive'; id: string; archived: boolean } |
  { kind: 'requirement' | 'defaultAttendance'; id: string; value: string }
);
export const courseColors = [
  { name: 'None', value: '' }, { name: 'Mint', value: '#83D5B0' },
  { name: 'Lavender', value: '#B3ACFF' }, { name: 'Amber', value: '#FFC35C' },
  { name: 'Blue', value: '#8ABDEA' }, { name: 'Rose', value: '#EFAAB9' },
];
export const academicKey = (owner: string) => 'studypilot.academics.v1.' + owner;
export const emptyAcademics = (owner: string): AcademicData => ({ owner, revision: 0, periods: [], courses: [], receipts: {} });
export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01') return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function validatePeriod(draft: PeriodDraft) {
  const errors: Partial<Record<keyof PeriodDraft, string>> = {};
  if (!draft.name.trim() || draft.name.trim().length > 100) errors.name = 'Enter a period name of 1–100 characters.';
  if (draft.start && !validDate(draft.start)) errors.start = 'Use a real date in YYYY-MM-DD format.';
  if (draft.end && !validDate(draft.end)) errors.end = 'Use a real date in YYYY-MM-DD format.';
  if (!errors.start && !errors.end && draft.start && draft.end && draft.end < draft.start) errors.end = 'End date must be on or after the start date.';
  return errors;
}
export function validateCourse(draft: CourseDraft, periods: Period[]) {
  const errors: Partial<Record<keyof CourseDraft, string>> = {};
  if (!periods.some(p => p.id === draft.periodId)) errors.periodId = 'Choose an existing academic period.';
  if (!draft.name.trim() || draft.name.trim().length > 160) errors.name = 'Enter a course name of 1–160 characters.';
  if (draft.code.trim().length > 40) errors.code = 'Use 40 characters or fewer.';
  if (draft.credits && (!/^\d{1,3}(\.\d{1,2})?$/.test(draft.credits) || Number(draft.credits) <= 0 || Number(draft.credits) > 999.99)) errors.credits = 'Enter credits from 0.01 to 999.99, with up to two decimal places, or leave blank.';
  if (!courseColors.some(c => c.value === draft.color)) errors.color = 'Choose one of the course colors.';
  return errors;
}
export function courseTotals(courses: Course[]) {
  const hundredths = courses.reduce((total, c) => total + (c.credits ? Math.round(Number(c.credits) * 100) : 0), 0);
  return { count: courses.length, credits: String(hundredths / 100), missing: courses.filter(c => !c.credits).length };
}
export function applyChange(current: AcademicData, change: Change): AcademicData {
  const fingerprint = JSON.stringify(change);
  if (current.receipts[change.operation]) {
    if (current.receipts[change.operation] !== fingerprint) throw new Error('This retry has different data. Reload saved data before trying again.');
    return current;
  }
  if (change.revision !== current.revision) throw new Error('Your courses changed elsewhere. Reload saved data, review your draft, then save again.');
  const next = { ...current, periods: [...current.periods], courses: [...current.courses], receipts: { ...current.receipts, [change.operation]: fingerprint }, revision: current.revision + 1 };
  if (change.kind === 'requirement' || change.kind === 'defaultAttendance') {
    if (!validRequirement(change.value)) throw new Error('Enter 0–100 with up to two decimals, or leave blank.');
    if (change.kind === 'defaultAttendance') next.defaultAttendance = change.value;
    else {
      const index = next.courses.findIndex(c => c.id === change.id);
      if (index < 0) throw new Error('Course unavailable.');
      next.courses[index] = { ...next.courses[index], attendanceRequirement: change.value };
    }
  } else if (change.kind === 'period') {
    if (Object.keys(validatePeriod(change.draft)).length) throw new Error('Check the period fields.');
    const record = { ...change.draft, id: change.id, name: change.draft.name.trim() };
    const index = next.periods.findIndex(p => p.id === change.id);
    if (index < 0) { if (next.periods.length >= 100) throw new Error('This preview supports up to 100 periods.'); next.periods.push(record); }
    else next.periods[index] = record;
  } else {
    const index = next.courses.findIndex(c => c.id === change.id);
    if (change.kind === 'archive') {
      if (index < 0) throw new Error('This course is no longer available.');
      next.courses[index] = { ...next.courses[index], archived: change.archived };
    } else if (change.kind === 'course') {
      if (Object.keys(validateCourse(change.draft, next.periods)).length) throw new Error('Check the course fields.');
      if (index >= 0 && next.courses[index].periodId !== change.draft.periodId) throw new Error('An existing course stays in its original period. Create a separate instance for a retake.');
      const record = { ...change.draft, id: change.id, name: change.draft.name.trim(), code: change.draft.code.trim(), archived: index >= 0 ? next.courses[index].archived : false, attendanceRequirement: index >= 0 ? next.courses[index].attendanceRequirement ?? '' : current.defaultAttendance ?? '' };
      if (index < 0) { if (next.courses.length >= 500) throw new Error('This preview supports up to 500 courses.'); next.courses.push(record); }
      else next.courses[index] = record;
    }
  }
  return next;
}
export function parseAcademics(raw: string | null, owner: string): AcademicData {
  if (!raw) return emptyAcademics(owner);
  try {
    const value = JSON.parse(raw) as AcademicData;
    if (value.owner !== owner || !Number.isSafeInteger(value.revision) || value.revision < 0 || !Array.isArray(value.periods) || !Array.isArray(value.courses) || !value.receipts || typeof value.receipts !== 'object' || Array.isArray(value.receipts)) throw new Error();
    if (value.periods.some(p => typeof p.id !== 'string' || !p.id || typeof p.start !== 'string' || typeof p.end !== 'string' || Object.keys(validatePeriod(p)).length)) throw new Error();
    if (value.defaultAttendance !== undefined && !validRequirement(value.defaultAttendance)) throw new Error();
    if (value.courses.some(c => (c.attendanceRequirement !== undefined && !validRequirement(c.attendanceRequirement)) || typeof c.id !== 'string' || !c.id || typeof c.archived !== 'boolean' || typeof c.credits !== 'string' || Object.keys(validateCourse(c, value.periods)).length)) throw new Error();
    if (new Set(value.periods.map(p => p.id)).size !== value.periods.length || new Set(value.courses.map(c => c.id)).size !== value.courses.length) throw new Error();
    return value;
  } catch { throw new Error('Saved courses could not be read. Your stored data has not been replaced.'); }
}
