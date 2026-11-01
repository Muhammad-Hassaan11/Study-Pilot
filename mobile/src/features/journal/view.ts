import type { JournalEntry } from './model.ts';
import { noteToHTML } from '../notes/rich-content.ts';

// What an entry is about, shown as the timeline dot and used by the filter chips.
export type EntryKind = 'study' | 'wellness' | 'personal';
export const ENTRY_KINDS: EntryKind[] = ['study', 'wellness', 'personal'];
export const KIND_LABEL: Record<EntryKind, string> = { study: 'Study', wellness: 'Wellness', personal: 'Personal' };
// Sync status worth showing: only problems, never the routine "synced" message.
export const syncProblem = (message: string) => /offline|could not|failed|not configured|error|unavailable/i.test(message);
const WELLNESS_TAGS = new Set(['wellness', 'workout', 'gym', 'fitness', 'exercise', 'health']);

export function entryKind(entry: Pick<JournalEntry, 'courseId' | 'tags'>): EntryKind {
  if (entry.courseId) return 'study';
  if (entry.tags.some((t) => WELLNESS_TAGS.has(t.trim().replace(/^#/, '').toLowerCase()))) return 'wellness';
  return 'personal';
}

export function readMinutes(body: string): number {
  const words = body.trim() ? body.trim().split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / 200));
}

const PROMPTS = [
  'What made you smile today?',
  'What is one thing you learned today?',
  'What felt hard today, and why?',
  'Who made your day a little better?',
  'What are you proud of this week?',
  'What do you want to remember about today?',
  'What would make tomorrow a good day?',
  'What drained your energy today?',
  'What are three things you are grateful for?',
  'What did you finish today?',
];
// One prompt per calendar day, the same on every device.
export function promptFor(date: string): string {
  const days = Math.floor(Date.parse(date + 'T12:00:00Z') / 86400000);
  return PROMPTS[((Number.isFinite(days) ? days : 0) % PROMPTS.length + PROMPTS.length) % PROMPTS.length];
}

// Weeks (Monday first) covering the month of `month` ("YYYY-MM"); days outside the month are ''.
export function monthGrid(month: string): string[][] {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)), days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: string[] = Array.from({ length: (first.getUTCDay() + 6) % 7 }, () => '');
  for (let d = 1; d <= days; d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7) cells.push('');
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

// A readable plain-text copy of one entry, for sharing or keeping outside the app.
export function entryText(entry: Pick<JournalEntry, 'title' | 'date' | 'mood' | 'body' | 'tags'>): string {
  const body = noteToHTML(entry.body)
    .replace(/<input[^>]*checked[^>]*>/gi, '[x] ').replace(/<input[^>]*>/gi, '[ ] ')
    .replace(/<li[^>]*>/gi, '• ').replace(/<\/(?:div|p|h[1-6]|li)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (e) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' })[e] ?? e)
    .replace(/• (\[[ x]\] )/g, '$1').replace(/\n{3,}/g, '\n\n').trim();
  const day = new Date(entry.date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const tags = entry.tags.filter(Boolean);
  return [entry.title || 'Journal entry', day, entry.mood ? `Mood: ${entry.mood.charAt(0).toUpperCase() + entry.mood.slice(1)}` : '', tags.length ? `Tags: ${tags.join(', ')}` : '', '', body].filter((line, i) => line || i === 4).join('\n') + '\n';
}
