export type Appearance = 'light' | 'dark' | 'system';
export type Profile = {
  id: string; name: string; university: string; timezone: string;
  appearance: Appearance; revision: number;
};
export type Account = { id: string; kind: 'device' | 'anonymous' | 'google'; email?: string };
export type ProfileDraft = Pick<Profile, 'name' | 'university' | 'timezone'>;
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
  return { id, name: '', university: '', timezone, appearance: 'system', revision: 0 };
}
export function validateProfile(draft: ProfileDraft): ProfileErrors {
  const errors: ProfileErrors = {};
  if (!draft.name.trim()) errors.name = 'Enter your name.';
  else if (draft.name.trim().length > 80) errors.name = 'Use 80 characters or fewer.';
  if (draft.university.trim().length > 160) errors.university = 'Use 160 characters or fewer.';
  if (!validTimezone(draft.timezone)) errors.timezone = 'Choose a valid study timezone.';
  return errors;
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
  return { id: p.id, name: p.name, university: p.university, timezone: p.timezone, appearance: p.appearance, revision: p.revision };
}
// Invalidates asynchronous work as soon as an identity changes, even before React renders.
export class IdentityEpoch {
  private epoch = 0;
  advance() { return ++this.epoch; }
  capture() { return this.epoch; }
  isCurrent(ticket: number) { return ticket === this.epoch; }
}
export const destinations = [
  { id: 'ai-planner', title: 'StudyPilot AI', icon: 'sparkle', href: '/ai-planner', available: true },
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
