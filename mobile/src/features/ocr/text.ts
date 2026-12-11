// Pure helpers that turn on-device OCR output (ML Kit blocks/lines) into table rows and read dates, times,
// course codes, rooms and day names from them (spec 029 REQ-OCR-002, REQ-ML-007). No native imports here.
import { days } from '../timetable-import/schema.ts';

export type OcrFrame = { top: number; left: number; width: number; height: number };
export type OcrLine = { text: string; frame?: OcrFrame };
export type OcrResult = { text: string; blocks: { text: string; lines: OcrLine[] }[] };
export type Cell = { text: string; x: number | null };
export type Row = { text: string; cells: Cell[] };
export type Day = (typeof days)[number];
type Hit<T> = { value: T; rest: string };

const splitCells = (t: string) => t.split(/\s*\|\s*|\t+|\s{2,}/).map(c => c.trim()).filter(Boolean);

/** Lines that sit at the same height become one row (cells left to right). Without frames, each text line is a row. */
export function ocrRows(ocr: OcrResult): Row[] {
  const lines = ocr.blocks.flatMap(b => b.lines).filter(l => l.text.trim());
  const framed = lines.length > 0 && lines.every(l => l.frame && l.frame.height > 0);
  if (!framed) {
    const source = lines.length ? lines.map(l => l.text) : ocr.text.split(/\r?\n/);
    return source.map(splitCells).filter(c => c.length).map(cells => ({ text: cells.join(' | '), cells: cells.map(text => ({ text, x: null })) }));
  }
  const mid = (l: OcrLine) => l.frame!.top + l.frame!.height / 2;
  const sorted = [...lines].sort((a, b) => mid(a) - mid(b));
  const heights = sorted.map(l => l.frame!.height).sort((a, b) => a - b);
  const tolerance = heights[Math.floor(heights.length / 2)] * 0.6;
  const groups: OcrLine[][] = [];
  for (const line of sorted) {
    const last = groups.at(-1);
    const center = last ? last.reduce((s, l) => s + mid(l), 0) / last.length : 0;
    if (last && Math.abs(mid(line) - center) <= tolerance) last.push(line); else groups.push([line]);
  }
  return groups.map(g => {
    const cells = [...g].sort((a, b) => a.frame!.left - b.frame!.left).map(l => ({ text: l.text.trim(), x: l.frame!.left + l.frame!.width / 2 }));
    return { text: cells.map(c => c.text).join(' | '), cells };
  });
}

const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const monthWord = String.raw`(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?`;
const pad = (n: number) => String(n).padStart(2, '0');
function dateValue(day: number, month: number, year?: number) {
  if (month < 1 || month > 12 || day < 1 || day > [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]) return null;
  return `${year ? `${year < 100 ? 2000 + year : year}-` : ''}${pad(month)}-${pad(day)}`;
}
const cut = (s: string, m: RegExpExecArray) => `${s.slice(0, m.index)} ${s.slice(m.index + m[0].length)}`;

/** First date in the text: 2026-12-14, 14/12/2026, 14-12, 14.12.26, 14 Dec 2026, 14-Dec-26, Dec 14, 2026. YYYY-MM-DD or MM-DD. */
export function findDate(s: string): Hit<string> | null {
  // Times are blanked out first (same length, so positions still match) so "9:00-12:00" never reads as a date.
  const masked = s.replace(/(?<!\d)\d{1,2}(?::\d{2}\s*(?:[ap]\.?m\b\.?)?|\s*[ap]\.?m\b\.?)/gi, m => ' '.repeat(m.length));
  const patterns: [RegExp, (m: RegExpExecArray) => string | null][] = [
    [/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/, m => dateValue(+m[3], +m[2], +m[1])],
    [/(?<![\d:.])(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?![\d:])/, m => dateValue(+m[1], +m[2], +m[3])],
    [new RegExp(String.raw`\b(\d{1,2})(?:st|nd|rd|th)?[\s-]+${monthWord}(?:[\s,-]+(\d{4}|'?\d{2}(?![:.]\d)))?\b`, 'i'), m => dateValue(+m[1], months.indexOf(m[2].toLowerCase().slice(0, 3)) + 1, m[3] ? +m[3].replace("'", '') : undefined)],
    [new RegExp(String.raw`\b${monthWord}\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(\d{4}))?`, 'i'), m => dateValue(+m[2], months.indexOf(m[1].toLowerCase().slice(0, 3)) + 1, m[3] ? +m[3] : undefined)],
    // Bare day-month last, and never when it reads as an hour range such as "9-12" (end after start, both hours).
    [/(?<![\d:.A-Za-z-])(\d{1,2})([-/])(\d{1,2})(?![\d:/-])/, m => (m[2] === '-' && +m[3] <= 23 && +m[3] > +m[1] ? null : dateValue(+m[1], +m[3]))],
  ];
  for (const [re, read] of patterns) {
    const m = re.exec(masked);
    const value = m && read(m);
    if (m && value) return { value, rest: cut(s, m) };
  }
  return null;
}

const T = String.raw`(\d{1,2})(?:[:.](\d{2}))?\s*([ap])?\.?(?:m\b\.?)?`;
const rangeRe = new RegExp(String.raw`(?<![\d-])${T}\s*(?:-|–|—|to|till|until)\s*${T}(?![\d])`, 'i');
const singleRe = /(?<![\d-])(?:(\d{1,2})[:.](\d{2})\s*(?:([ap])\.?m\b\.?)?|(\d{1,2})\s*([ap])\.?m\b\.?)/i;
type Clock = { h: number; m: number; mer: 'a' | 'p' | null };
const clock = (h?: string, m?: string, mer?: string): Clock => ({ h: +(h ?? 0), m: +(m ?? 0), mer: mer ? (mer.toLowerCase() as 'a' | 'p') : null });
function apply(c: Clock, mer: 'a' | 'p' | null) {
  if (mer === 'p' && c.h < 12) return (c.h + 12) * 60 + c.m;
  if (mer === 'a' && c.h === 12) return c.m;
  return c.h * 60 + c.m;
}
/** No AM/PM written: 1:00-6:59 are afternoon classes, as on most university timetables. */
const guess = (c: Clock) => apply(c, c.h >= 1 && c.h <= 6 ? 'p' : null);
const hhmm = (mins: number | null) => mins === null || mins < 0 || mins >= 24 * 60 ? null : `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
const sane = (c: Clock) => c.h <= (c.mer ? 12 : 23) && c.m <= 59;

/** Start and end in 24h HH:MM. Ranges need minutes or AM/PM on one side so "9-12" in a table cell is not read as a time. */
/** guessed: no AM/PM written and the afternoon guess was used, so the student should check it. */
export function findTimes(s: string): Hit<{ start: string | null; end: string | null; guessed: boolean }> | null {
  const r = rangeRe.exec(s);
  if (r) {
    const a = clock(r[1], r[2], r[3]), b = clock(r[4], r[5], r[6]);
    if ((r[2] || r[3] || r[5] || r[6]) && sane(a) && sane(b)) {
      let start: number, end: number;
      if (b.mer && !a.mer) { end = apply(b, b.mer); start = apply(a, b.mer); if (start > end) start = apply(a, 'a'); }
      else if (a.mer && !b.mer) { start = apply(a, a.mer); end = apply(b, a.mer); if (end <= start && b.h < 12) end = apply(b, 'p'); }
      else if (a.mer && b.mer) { start = apply(a, a.mer); end = apply(b, b.mer); }
      else { start = guess(a); end = guess(b); }
      const guessed = !a.mer && !b.mer && [a, b].some(c => c.h >= 1 && c.h <= 6);
      return { value: { start: hhmm(start), end: hhmm(end), guessed }, rest: cut(s, r) };
    }
  }
  const one = singleRe.exec(s);
  if (one) {
    const c = one[1] ? clock(one[1], one[2], one[3]) : clock(one[4], '0', one[5]);
    if (sane(c)) return { value: { start: hhmm(c.mer ? apply(c, c.mer) : guess(c)), end: null, guessed: !c.mer && c.h >= 1 && c.h <= 6 }, rest: cut(s, one) };
  }
  return null;
}

const roomRe = /\b(room|rm|hall|lab|kamra|lt|lh|cr)\b\.?\s*[-#:]?\s*(?:no\.?\s*)?([A-Z]?\d{1,4}[A-Z]?|[A-Z](?![a-z]))(?![\w-])/i;
/** Room, hall or lab with its number ("Room 105", "Lab 2", "Hall A"). Kamra is written as Room. */
export function findRoom(s: string): Hit<string> | null {
  const m = roomRe.exec(s);
  if (!m) return null;
  const word = m[1].toLowerCase();
  const label = word === 'kamra' || word === 'rm' ? 'Room' : word.length <= 2 ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1);
  return { value: `${label} ${m[2].toUpperCase()}`, rest: cut(s, m) };
}

const notCode = new Set(['ROOM', 'RM', 'HALL', 'LAB', 'LT', 'LH', 'CR', 'SEM', 'SEC', 'NO', 'PAGE', 'BATCH', 'FALL', 'SPRING', 'SUMMER', 'YEAR', 'PART', 'TERM', 'BS', 'MS', 'UNIT']);
const codeRe = /\b([A-Z]{2,5})\s?[-–]?\s?(\d{3,4}[A-Z]?)\b/g;
/** Course code such as CSC-105, MTH 201 or ENG101, written as LETTERS-NUMBER. */
export function findCode(s: string): Hit<string> | null {
  for (const m of s.matchAll(codeRe)) {
    if (notCode.has(m[1]) || months.includes(m[1].toLowerCase().slice(0, 3)) && m[1].length <= 4) continue;
    return { value: `${m[1]}-${m[2]}`, rest: `${s.slice(0, m.index)} ${s.slice(m.index! + m[0].length)}` };
  }
  return null;
}

// English names and abbreviations, plus Roman Urdu names often used on Pakistani timetables.
const dayWords: [RegExp, Day][] = [
  [/\b(?:mon(?:day)?|peer|pir)\b/i, 'monday'],
  [/\b(?:tue(?:s(?:day)?)?|mangal)\b/i, 'tuesday'],
  [/\b(?:wed(?:s|nesday)?|budh|bud)\b/i, 'wednesday'],
  [/\b(?:thu(?:r(?:s(?:day)?)?)?|jume?raat|jumerat|jumairat)\b/i, 'thursday'],
  [/\b(?:fri(?:day)?|jum(?:m)?a)\b/i, 'friday'],
  [/\b(?:sat(?:urday)?|hafta|haftah|sanichar)\b/i, 'saturday'],
  [/\b(?:sun(?:day)?|itwa+r|itvar)\b/i, 'sunday'],
];
export function findDay(s: string): Hit<Day> | null {
  let best: { day: Day; m: RegExpExecArray } | null = null;
  for (const [re, day] of dayWords) {
    const m = re.exec(s);
    if (m && (!best || m.index < best.m.index)) best = { day, m };
  }
  return best ? { value: best.day, rest: cut(s, best.m) } : null;
}
export const allDays = (s: string) => dayWords.filter(([re]) => re.test(s)).map(([, d]) => d);

// Column headings (English and Roman Urdu) and labels that never belong to a course name.
const headingWords = /\b(?:sr|s\.?\s?no|serial|date|dates|tareekh|tarikh|day|din|time|timing|timings|waqt|subject|subjects|mazmoon|course|courses|title|code|paper|papers|room|rooms|venue|kamra|teacher|instructor|ustad|session|shift|slot)\b\.?/gi;
/** What is left of a cell once dates/times/rooms/days are removed: tidy separators and serial numbers. */
export function tidy(s: string) {
  return s.replace(/[|•·:;,()[\]{}_]/g, ' ').replace(/(^|\s)[-–—/.]+(?=\s|$)/g, ' ').replace(/^\s*\d{1,2}[.)]?\s+/, ' ').replace(/\s+/g, ' ').trim().replace(/^[-–—.]+|[-–—.]+$/g, '').trim();
}
export const isHeading = (s: string) => !!s && !tidy(s.replace(headingWords, ' ')).replace(/[^A-Za-z]/g, '');
export const hasWords = (s: string) => /[A-Za-z]{3,}/.test(s);
const blankCell = /^(?:-+|–|—|x|free|break|lunch|prayer|namaz|off|holiday|chutti|n\/?a)$/i;
export const isBlank = (s: string) => !tidy(s) || blankCell.test(tidy(s));
export const clip = (s: string) => s.slice(0, 160).trim();

/** Course name from a cell: "CSC-105 Data Structures", or the plain name when no code is written. */
export function courseFrom(s: string): { course: string | null; coded: boolean } {
  const code = findCode(s);
  const title = tidy((code ? code.rest : s).replace(headingWords, m => (/[A-Z]{2}/.test(m) ? m : ' ')));
  if (code) return { course: clip(title ? `${code.value} ${title}` : code.value), coded: true };
  return { course: hasWords(title) ? clip(title) : null, coded: false };
}
