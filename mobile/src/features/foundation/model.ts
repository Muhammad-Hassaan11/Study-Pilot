export type Appearance = 'light' | 'dark' | 'system';
export type Profile = {
  id: string; name: string; university: string; timezone: string;
  appearance: Appearance; revision: number;
  degree: string | null; semester: number | null; bio: string | null;
};
export type Account = { id: string; kind: 'device' | 'anonymous' | 'google'; email?: string };
// Optional details are editable text (semester as a whole number or null); empty means "not set".
export type ProfileDraft = Pick<Profile, 'name' | 'university' | 'timezone'> & {
  degree?: string | null; semester?: number | null; bio?: string | null;
};
export type ProfileErrors = Partial<Record<keyof ProfileDraft, string>>;
export const DEVICE_KEY = 'studypilot.foundation.device.v1';

// Creating an Intl.DateTimeFormat is slow on Hermes/Android and this runs per class occurrence.
const timezoneValidity = new Map<string, boolean>();
export function validTimezone(value: string) {
  let valid = timezoneValidity.get(value);
  if (valid === undefined) {
    try { new Intl.DateTimeFormat('en', { timeZone: value }).format(); valid = value.trim().length > 0; }
    catch { valid = false; }
    timezoneValidity.set(value, valid);
  }
  return valid;
}
export function defaultTimezone() {
  const value = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return validTimezone(value) ? value : 'UTC';
}
export function newProfile(id: string, timezone = defaultTimezone()): Profile {
  return { id, name: '', university: '', timezone, appearance: 'system', revision: 0, degree: null, semester: null, bio: null };
}
export function validateProfile(draft: ProfileDraft): ProfileErrors {
  const errors: ProfileErrors = {};
  if (!draft.name.trim()) errors.name = 'Enter your name.';
  else if (draft.name.trim().length > 80) errors.name = 'Use 80 characters or fewer.';
  if (draft.university.trim().length > 160) errors.university = 'Use 160 characters or fewer.';
  if (!validTimezone(draft.timezone)) errors.timezone = 'Choose a valid study timezone.';
  if (Array.from(draft.degree?.trim() ?? '').length > DETAIL_MAX) errors.degree = 'Keep it under 80 characters.';
  if (Array.from(draft.bio?.trim() ?? '').length > DETAIL_MAX) errors.bio = 'Keep it under 80 characters.';
  if (draft.semester !== undefined && draft.semester !== null
    && (!Number.isInteger(draft.semester) || draft.semester < 1 || draft.semester > 12)) errors.semester = 'Semester must be 1–12.';
  return errors;
}
export const DETAIL_MAX = 80;
function trimmedOrNull(value: string | null | undefined) {
  const text = (value ?? '').trim();
  return text ? text : null;
}
// Trims text, turns empty text into null and an unset semester into null.
export function normalizeProfileDetails(draft: Pick<ProfileDraft, 'degree' | 'semester' | 'bio'>) {
  return { degree: trimmedOrNull(draft.degree), semester: draft.semester ?? null, bio: trimmedOrNull(draft.bio) };
}
// Per field: undefined keeps the stored value; null or empty text clears it; otherwise trimmed value.
export function mergeProfileDetails(current: Pick<Profile, 'degree' | 'semester' | 'bio'>, draft: Pick<ProfileDraft, 'degree' | 'semester' | 'bio'>) {
  const n = normalizeProfileDetails(draft);
  return {
    degree: draft.degree !== undefined ? n.degree : current.degree,
    semester: draft.semester !== undefined ? n.semester : current.semester,
    bio: draft.bio !== undefined ? n.bio : current.bio,
  };
}
// Reads stored values defensively: older saved profiles have none of these fields.
export function readProfileDetails(raw: { degree?: unknown; semester?: unknown; bio?: unknown } | null | undefined) {
  const text = (v: unknown) => typeof v === 'string' && v.trim() && Array.from(v.trim()).length <= DETAIL_MAX ? v.trim() : null;
  const n = typeof raw?.semester === 'number' ? raw.semester : null;
  return { degree: text(raw?.degree), semester: n !== null && Number.isInteger(n) && n >= 1 && n <= 12 ? n : null, bio: text(raw?.bio) };
}
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words.length ? [words[0], ...(words.length > 1 ? [words[words.length - 1]] : [])].map(w => Array.from(w)[0]).join('').toUpperCase() : '';
}
export function parseDeviceProfile(raw: string | null): Profile | null {
  if (!raw) return null;
  const p = JSON.parse(raw) as Profile;
  if (!p || typeof p.id !== 'string' || !p.id.startsWith('device-') || typeof p.name !== 'string' || typeof p.university !== 'string' || !validTimezone(p.timezone) || !['light', 'dark', 'system'].includes(p.appearance) || !Number.isSafeInteger(p.revision) || p.revision < 0) {
    throw new Error('This saved workspace could not be read. Your stored data has not been changed.');
  }
  return { id: p.id, name: p.name, university: p.university, timezone: p.timezone, appearance: p.appearance, revision: p.revision, ...readProfileDetails(p) };
}
// Invalidates asynchronous work as soon as an identity changes, even before React renders.
export class IdentityEpoch {
  private epoch = 0;
  advance() { return ++this.epoch; }
  capture() { return this.epoch; }
  isCurrent(ticket: number) { return ticket === this.epoch; }
}
export const destinations = [
  { id: 'ai-planner', title: 'Kaivo AI', icon: 'sparkle', href: '/ai-planner', available: true },
  { id: 'overview', title: 'Overview', icon: 'home', href: '/overview', available: true },
  { id: 'timetable', title: 'Timetable', icon: 'calendar', href: '/timetable', available: true },
  { id: 'exams', title: 'Exams', icon: 'document', href: '/exams', available: true },
  { id: 'deadlines', title: 'Deadlines', icon: 'document', href: '/deadlines', available: true },
  { id: 'focus', title: 'Focus', icon: 'clock', href: '/focus', available: true },
  { id: 'courses', title: 'My courses', icon: 'book', href: '/courses', available: true },
  { id: 'rooms', title: 'Project rooms', icon: 'people', href: '/rooms', available: true },
  { id: 'career', title: 'Career Toolkit · Career Tracker', icon: 'briefcase', href: '/career', available: true },
  { id: 'settings', title: 'Settings', icon: 'settings', href: '/settings', available: true },
] as const;
