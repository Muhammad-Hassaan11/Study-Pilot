// On-device timetable reading (spec 029 REQ-OCR-002): OCR rows become the same class rows the server returns,
// validated by the shared parseExtraction. Reads three layouts: days across the top, time slots across the top,
// or one class per line under day headings. Pure TypeScript (REQ-ML-007).
import { parseExtraction, type ExtractedClass } from '../timetable-import/schema.ts';
import { allDays, courseFrom, findDay, findRoom, findTimes, isBlank, ocrRows, type Cell, type Day, type OcrResult, type Row } from './text.ts';

type Slot = { start: string | null; end: string | null; guessed?: boolean };
type Column<T> = { value: T; x: number | null; index: number };

function classFrom(text: string, day: Day | null, slot: Slot | null, unsure: boolean): ExtractedClass | null {
  if (isBlank(text)) return null;
  let s = text;
  const own = findTimes(s); if (own) s = own.rest;
  const room = findRoom(s); if (room) s = room.rest;
  const { course, coded } = courseFrom(s);
  if (!course) return null;
  const when = own?.value ?? slot;
  return { course, day, start: when?.start ?? null, end: when?.end ?? null, room: room?.value ?? null, needs_review: unsure || !coded || !!when?.guessed, review_reason: null };
}

/** Which header column a cell belongs to: nearest by position when frames exist, otherwise by order. */
function columnFor<T>(cols: Column<T>[], cell: Cell, order: number): Column<T> | undefined {
  if (cell.x !== null && cols.every(c => c.x !== null)) return cols.reduce((a, b) => (Math.abs(b.x! - cell.x!) < Math.abs(a.x! - cell.x!) ? b : a));
  return cols[order];
}

function dayGrid(rows: Row[], at: number): ExtractedClass[] {
  const cols: Column<Day>[] = rows[at].cells.flatMap((c, index) => { const d = findDay(c.text); return d ? [{ value: d.value, x: c.x, index }] : []; });
  const out: ExtractedClass[] = [];
  for (const row of rows.slice(at + 1)) {
    const timeAt = row.cells.findIndex(c => findTimes(c.text));
    if (timeAt < 0) continue;
    const slot = findTimes(row.cells[timeAt].text)!.value;
    const rest = row.cells.filter((_, i) => i !== timeAt);
    const positional = rest.every(c => c.x !== null);
    // Without positions an empty cell shifts the columns, so the student checks every class in that row.
    const unsure = !positional && rest.length !== cols.length;
    rest.forEach((cell, i) => {
      const col = columnFor(cols, cell, i);
      const item = col && classFrom(cell.text, col.value, slot, unsure);
      if (item) out.push(item);
    });
  }
  return out;
}

function timeGrid(rows: Row[], at: number): ExtractedClass[] {
  const cols: Column<Slot>[] = rows[at].cells.flatMap((c, index) => { const t = findTimes(c.text); return t?.value.end ? [{ value: t.value, x: c.x, index }] : []; });
  const out: ExtractedClass[] = [];
  for (const row of rows.slice(at + 1)) {
    const dayAt = row.cells.findIndex(c => findDay(c.text) && isBlank(findDay(c.text)!.rest));
    if (dayAt < 0) continue;
    const day = findDay(row.cells[dayAt].text)!.value;
    const rest = row.cells.filter((_, i) => i !== dayAt);
    const unsure = !rest.every(c => c.x !== null) && rest.length !== cols.length;
    rest.forEach((cell, i) => {
      const col = columnFor(cols, cell, i);
      const item = col && classFrom(cell.text, day, col.value, unsure);
      if (item) out.push(item);
    });
  }
  return out;
}

function list(rows: Row[]): ExtractedClass[] {
  const out: ExtractedClass[] = [];
  let carryDay: Day | null = null;
  for (const row of rows) {
    let s = row.text;
    const day = findDay(s); if (day) s = day.rest;
    const times = findTimes(s); if (times) s = times.rest;
    if (day && isBlank(s.replace(/\b(?:day|din)\b/gi, ''))) { carryDay = day.value; continue; }
    if (!times) continue;
    const item = classFrom(s, day?.value ?? carryDay, times.value, false);
    if (item) out.push(item);
  }
  return out;
}

export function parseTimetableText(ocr: OcrResult) {
  const rows = ocrRows(ocr);
  const daysAt = rows.findIndex(r => new Set(allDays(r.text)).size >= 3);
  const timesAt = rows.findIndex(r => r.cells.filter(c => findTimes(c.text)?.value.end).length >= 2);
  const found = daysAt >= 0 && (timesAt < 0 || daysAt <= timesAt) ? dayGrid(rows, daysAt) : timesAt >= 0 ? timeGrid(rows, timesAt) : list(rows);
  const classes = found.filter((c, i) => found.findIndex(o => o.course === c.course && o.day === c.day && o.start === c.start) === i).slice(0, 60);
  return parseExtraction({ timetable_found: classes.length > 0, classes });
}

/** Classes the student could add without fixing anything; flagged rows don't count toward the device threshold. */
export const validClasses = (classes: ExtractedClass[]) => classes.filter(c => !c.needs_review && c.course && c.day && c.start && c.end && c.end > c.start).length;
