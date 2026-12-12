// What the More part of the bottom bar shows, and what holding an icon offers (approved picture: 028 more-grows-mix.png).
import type { IconName } from '@/components/icon';
import type { ShortcutId } from './preferences';

type Tone = 'green' | 'blue' | 'purple' | 'amber' | 'rose';
/** The round icons keep these colours in the light and the dark theme. */
export const tones: Record<Tone, { back: string; line: string }> = {
  green: { back: '#DCF3E2', line: '#237760' }, blue: { back: '#E0ECFA', line: '#2A62A8' }, purple: { back: '#EDE6FA', line: '#6A4BBC' },
  amber: { back: '#FFF1D6', line: '#8F5B00' }, rose: { back: '#FBE6EA', line: '#B23A5E' },
};
/** `id` is the page as a bottom tab. Only pages the owner listed for More; Activities is left out on purpose. */
export type MoreItem = { name: string; icon: IconName; href: string; tone: Tone; id: ShortcutId; actions: { title: string; icon: IconName; href: string }[] };
export const moreRows: { title: string; items: MoreItem[] }[][] = [
  [
    { title: 'Study', items: [
      { name: 'Classroom', icon: 'cap', href: '/classroom', tone: 'green', id: 'classroom', actions: [{ title: 'Add deadline', icon: 'plus', href: '/deadline-editor' }, { title: 'Timetable', icon: 'calendar', href: '/timetable' }] },
      { name: 'Project Rooms', icon: 'people', href: '/rooms', tone: 'blue', id: 'rooms', actions: [{ title: 'New room', icon: 'plus', href: '/room-editor' }, { title: 'Join a room', icon: 'people', href: '/join-room' }] },
    ] },
    { title: 'Together', items: [
      { name: 'Clubs', icon: 'smile', href: '/clubs', tone: 'purple', id: 'clubs', actions: [{ title: 'Join a club', icon: 'people', href: '/join-club' }, { title: 'Create a club', icon: 'plus', href: '/club-editor' }] },
      { name: 'Hisaab', icon: 'wallet', href: '/hisaab', tone: 'amber', id: 'hisaab', actions: [{ title: 'Add today’s spending', icon: 'plus', href: '/hisaab-report' }, { title: 'Debit / Credit', icon: 'people', href: '/hisaab-ledger' }] },
    ] },
  ],
  [
    { title: 'For you', items: [
      { name: 'Wellness', icon: 'heart', href: '/wellness', tone: 'rose', id: 'wellness', actions: [{ title: 'Log a workout', icon: 'plus', href: '/wellness-log' }] },
      { name: 'Journal', icon: 'document', href: '/journal', tone: 'green', id: 'journal', actions: [{ title: 'Write an entry', icon: 'edit', href: '/journal-entry' }] },
      { name: 'Careers', icon: 'briefcase', href: '/career', tone: 'blue', id: 'career', actions: [{ title: 'Add application', icon: 'plus', href: '/career-editor' }, { title: 'My CVs', icon: 'document', href: '/cv-list' }] },
    ] },
  ],
];
