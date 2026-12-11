// On-device datesheet reading (spec 029 REQ-OCR-002): OCR rows become the same exam rows the server returns,
// validated by the shared parseExams. Pure TypeScript so it runs in Node tests (REQ-ML-007).
import { parseExams, type ExtractedExam } from '../timetable-import/schema.ts';
import { courseFrom, findDate, findDay, findRoom, findTimes, hasWords, isHeading, ocrRows, tidy, type OcrResult } from './text.ts';

export function parseExamText(ocr: OcrResult) {
  const exams: ExtractedExam[] = [];
  let carryDate: string | null = null, carryTimes: { start: string | null; end: string | null; guessed: boolean } | null = null;
  for (const row of ocrRows(ocr)) {
    let s = row.text;
    const date = findDate(s); if (date) s = date.rest;
    const times = findTimes(s); if (times) s = times.rest;
    const room = findRoom(s); if (room) s = room.rest;
    const day = findDay(s); if (day) s = day.rest;
    if (isHeading(s) && !date && !times) continue;
    const { course, coded } = courseFrom(s);
    // A date or time on its own row is a group heading for the papers below it.
    if (!coded && !(date && course)) {
      if (date || times) {
        if (date) { carryDate = date.value; carryTimes = times?.value ?? null; }
        else carryTimes = times!.value;
      }
      continue;
    }
    if (!coded && !hasWords(tidy(s))) continue;
    const when = times?.value ?? carryTimes;
    exams.push({
      course, date: date?.value ?? carryDate, start: when?.start ?? null, end: when?.end ?? null, room: room?.value ?? null,
      // Rows without a course code are easy to misread, so the student checks them against the photo.
      needs_review: !coded || !!when?.guessed, review_reason: null,
    });
  }
  const unique = exams.filter((x, i) => exams.findIndex(y => y.course === x.course && y.date === x.date && y.start === x.start) === i).slice(0, 60);
  return parseExams({ datesheet_found: unique.length > 0, exams: unique });
}

/** Rows the student could add without fixing anything. Flagged rows (no course code, guessed times) don't count, so
 * noise such as "Issued on 10 Dec 2026" never keeps a poor read from reaching the AI scan. */
export const validExams = (exams: ExtractedExam[]) => exams.filter(x => !x.needs_review && x.course && x.date && !(x.start && x.end && x.end <= x.start)).length;
