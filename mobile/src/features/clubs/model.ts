import type { Palette } from '../../theme/tokens.ts';

export type ClubCategory = 'music' | 'sports' | 'photography' | 'art' | 'reading' | 'coding' | 'other';
export type ClubRole = 'owner' | 'admin' | 'member';
export type Rsvp = 'going' | 'maybe' | 'cant';

type ColorKey = keyof Palette;
// Each category sets the club's colour, icon and the word used for its events.
export const CLUB_CATEGORIES: Record<ClubCategory, { label: string; word: string; icon: string; tint: ColorKey; cover: ColorKey; dark: boolean }> = {
  music: { label: 'Music', word: 'Jam', icon: 'guitar-acoustic', tint: 'goldSoft', cover: 'gold', dark: false },
  sports: { label: 'Sports', word: 'Match', icon: 'soccer', tint: 'mint', cover: 'mintStrong', dark: false },
  photography: { label: 'Photography', word: 'Photo walk', icon: 'camera-outline', tint: 'feelingTiredBg', cover: 'feelingTiredBg', dark: false },
  art: { label: 'Art', word: 'Session', icon: 'palette-outline', tint: 'dangerSurface', cover: 'dangerSurface', dark: false },
  reading: { label: 'Reading', word: 'Meeting', icon: 'book-open-page-variant-outline', tint: 'feelingGreatBg', cover: 'feelingGreatBg', dark: false },
  coding: { label: 'Coding', word: 'Hackathon', icon: 'laptop', tint: 'mint', cover: 'accent', dark: true },
  other: { label: 'Other', word: 'Meetup', icon: 'star-outline', tint: 'goldSoft', cover: 'goldSoft', dark: false },
};
export const clubCategories = Object.keys(CLUB_CATEGORIES) as ClubCategory[];
export const categoryOf = (value: string): ClubCategory => (value in CLUB_CATEGORIES ? value : 'other') as ClubCategory;

export type ClubEvent = {
  id: string; club: string; title: string; startsAt: number; endsAt: number; timezone: string; place: string; notes: string;
  revision: number; cancelled: boolean; going: number; maybe: number; cant: number; mine: Rsvp | null; goingNames: string[];
};
export type Challenge = { id: string; title: string; description: string; endsAt: number; entries: number; joined?: boolean };
export type ClubSummary = {
  id: string; name: string; category: ClubCategory; description: string; role: ClubRole; muted: boolean;
  members: number; unread: number; nextEvent: ClubEvent | null; avatarPath?: string | null; coverPath?: string | null;
};
export type ClubMember = { id: string; name: string; role: ClubRole };
export type ClubProfile = ClubSummary & {
  rules: string; revision: number; ownerUserId: string; pinned: { text: string; at: number; by: string | null } | null;
  memberList: ClubMember[]; shared: number; events: number; files: number; challenge: Challenge | null;
};
export type ClubMessage = {
  id: string; club: string; author: string; authorName: string; kind: 'text' | 'poll' | 'event'; body: string; hidden: boolean;
  at: number; cursor: string; poll: { options: string[]; counts: number[]; mine: number | null } | null; event: ClubEvent | null;
  reactions: { emoji: string; count: number; mine: boolean }[];
};
export type ClubPost = {
  id: string; club: string; author: string; authorName: string; title: string; caption: string; mediaKind: 'photo' | 'video' | 'text';
  mediaPath: string | null; thumbPath: string | null; width: number | null; height: number | null; durationS: number | null;
  challenge: string | null; at: number; cursor: string; likes: number; liked: boolean;
};
export type ClubFile = { id: string; title: string; filename: string; type: string; size: number; path: string; by: string; mine: boolean; at: number };

export const canManage = (role: ClubRole | undefined) => role === 'owner' || role === 'admin';
export const MAX_MEMBERS = 50;

export function validateClub(draft: { name: string; category: string; description: string; rules: string }) {
  const errors: Record<string, string> = {};
  if (!draft.name.trim() || draft.name.trim().length > 60) errors.name = 'Name the club in 1–60 characters.';
  if (!(draft.category in CLUB_CATEGORIES)) errors.category = 'Choose what the club is about.';
  if (draft.description.trim().length > 160) errors.description = 'Keep the description under 160 characters.';
  if (draft.rules.trim().length > 2000) errors.rules = 'Keep the rules under 2,000 characters.';
  return errors;
}
export function validateEvent(draft: { title: string; startsAt: number; endsAt: number; place: string; notes: string }, now: number) {
  const errors: Record<string, string> = {};
  if (!draft.title.trim() || draft.title.trim().length > 100) errors.title = 'Name the event in 1–100 characters.';
  if (!Number.isFinite(draft.startsAt) || draft.startsAt < now - 3600000) errors.startsAt = 'Choose a start time that has not passed.';
  if (!Number.isFinite(draft.endsAt) || draft.endsAt <= draft.startsAt) errors.endsAt = 'End the event after it starts.';
  else if (draft.endsAt - draft.startsAt > 86400000) errors.endsAt = 'Keep an event within 24 hours.';
  if (draft.place.trim().length > 120) errors.place = 'Keep the place under 120 characters.';
  if (draft.notes.trim().length > 1000) errors.notes = 'Keep notes under 1,000 characters.';
  return errors;
}
export const PHOTO_MAX = 8000000, VIDEO_MAX = 50000000, VIDEO_SECONDS = 60, FILE_MAX = 10000000;
export function validatePost(draft: { title: string; caption: string; mediaKind: ClubPost['mediaKind']; size?: number; durationS?: number }) {
  const errors: Record<string, string> = {};
  if (!draft.title.trim() || draft.title.trim().length > 80) errors.title = 'Give it a title of 1–80 characters.';
  if (draft.caption.trim().length > 500) errors.caption = 'Keep the caption under 500 characters.';
  if (draft.mediaKind === 'photo' && (draft.size ?? 0) > PHOTO_MAX) errors.media = 'Photos must be 8 MB or smaller.';
  if (draft.mediaKind === 'video' && ((draft.size ?? 0) > VIDEO_MAX || (draft.durationS ?? 0) > VIDEO_SECONDS + 1)) errors.media = 'Videos must be 60 seconds and 50 MB or smaller.';
  return errors;
}
export function pollOptions(values: string[]) {
  const options = values.map(v => v.trim()).filter(Boolean);
  return options.length >= 2 && options.length <= 6 && options.every(o => o.length <= 80) ? options : null;
}

// "now", "in 45 min", "in 3 hr", "tomorrow", "in 2 days".
export function untilText(at: number, now: number) {
  const minutes = Math.round((at - now) / 60000);
  if (minutes <= 0) return 'now';
  if (minutes < 60) return `in ${minutes} min`;
  if (minutes < 24 * 60) return `in ${Math.round(minutes / 60)} hr`;
  const days = Math.round(minutes / (24 * 60));
  return days === 1 ? 'tomorrow' : `in ${days} days`;
}

// Newest first, one copy per id; later copies (fresher reads) win.
export function mergeById<T extends { id: string; at: number }>(current: T[], incoming: T[]) {
  const map = new Map(current.map(item => [item.id, item]));
  for (const item of incoming) map.set(item.id, item);
  return [...map.values()].sort((a, b) => b.at - a.at || b.id.localeCompare(a.id));
}

export function fileSize(bytes: number) {
  return bytes >= 1000000 ? `${(bytes / 1000000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;
}
