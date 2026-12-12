// The week as a table (owner, 2026-12-12): days across, time down. Pure, so it is tested.
import type { Occurrence } from './model';
import { localParts, minutes } from './time.ts';
import type { IconName } from '@/components/icon';

export type Block = { o: Occurrence; day: number; /** Minutes after midnight. */ start: number; end: number; lane: number; lanes: number };
export type WeekTable = { days: string[]; from: number; to: number; blocks: Block[] };

/** Monday to Friday, plus a weekend day only when it has a class. Classes that overlap share the width of the day. */
export function weekTable(dates: string[], onDate: (date: string) => Occurrence[], zone: string): WeekTable {
  const shown = (date: string) => onDate(date).filter(o => !o.cancelled && !o.issue);
  const days = dates.filter((date, i) => i < 5 || shown(date).length > 0);
  const blocks: Block[] = [];
  days.forEach((date, day) => {
    const minute = (instant: number) => { const p = localParts(instant, zone); return p.date > date ? 1440 : p.date < date ? 0 : minutes(p.time); };
    let group: Block[] = [], until = -1;
    const close = () => { const lanes = Math.max(0, ...group.map(b => b.lane + 1)); group.forEach(b => { b.lanes = lanes; }); group = []; };
    for (const o of [...shown(date)].sort((a, b) => a.startAt - b.startAt || a.endAt - b.endAt)) {
      const block: Block = { o, day, start: minute(o.startAt), end: minute(o.endAt), lane: 0, lanes: 1 };
      if (block.start >= until) close();
      while (group.some(b => b.lane === block.lane && b.end > block.start)) block.lane++;
      group.push(block); blocks.push(block); until = Math.max(until, block.end);
    }
    close();
  });
  const from = blocks.length ? Math.floor(Math.min(...blocks.map(b => b.start)) / 60) * 60 : 540;
  const to = blocks.length ? Math.ceil(Math.max(...blocks.map(b => b.end)) / 60) * 60 : 900;
  return { days, from, to: Math.max(to, from + 60), blocks };
}

/** A name that fits a narrow column: "Programming Fundamentals" is PF, "Calculus II" is Calc II, "English" stays. */
export function shortName(name: string): string {
  const words = name.trim().split(/[\s\-–&/]+/).filter(w => w && !/^(and|of|to|the|in|for|with|on)$/i.test(w));
  if (!words.length) return 'Class';
  const number = words.length > 1 && /^([IVX]+|\d+)$/.test(words[words.length - 1]) ? ' ' + words.pop() : '';
  const cut = (word: string) => word.length <= 7 ? word : word.slice(0, 4);
  return (words.length === 1 ? cut(words[0]) : words.slice(0, 4).map(w => w[0].toUpperCase()).join('')) + number;
}

const subjects: [RegExp, IconName][] = [
  [/program|software|comput|\bdata\b|database|coding|\bweb\b|algorithm|\boop\b|\bict\b/i, 'code'],
  [/calculus|math|algebra|statistic|probab|discrete|geometry/i, 'sigma'],
  [/physic|chemi|biolog|science|anatomy/i, 'flask'],
  [/english|communicat|urdu|language|writing|literature/i, 'chat'],
  [/business|management|account|econom|marketing|finance/i, 'briefcase'],
];
export const subjectIcon = (name: string): IconName => subjects.find(([words]) => words.test(name))?.[1] ?? 'book';

/** "2 h 15 min" or "25 min". */
export function spanText(ms: number): string {
  const all = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(all / 60), m = all % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}

/** The line on a course tile: "Now · Lab 2", "Today 12:00 · Room 110", "Mon 08:30 · 204". */
export function nextClassLine(next: Occurrence | undefined, hasSchedule: boolean, now: number, zone: string): string {
  if (!next) return hasSchedule ? 'No class this week' : 'Schedule not added';
  const at = localParts(next.startAt, zone), today = localParts(now, zone).date;
  const day = new Date(at.date + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
  return `${next.startAt <= now ? 'Now' : `${at.date === today ? 'Today' : day} ${at.time}`} · ${next.room || 'Room not added'}`;
}
