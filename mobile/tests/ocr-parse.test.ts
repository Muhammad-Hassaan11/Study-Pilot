import test from 'node:test';
import assert from 'node:assert/strict';
import { findDate, findTimes, findRoom, findCode, findDay, ocrRows, type OcrResult } from '../src/features/ocr/text.ts';
import { parseExamText, validExams } from '../src/features/ocr/parse-exams.ts';
import { parseTimetableText, validClasses } from '../src/features/ocr/parse-timetable.ts';
import { scanWithFallback, OFFLINE_SCAN_MESSAGE } from '../src/features/ocr/flow.ts';

// OCR text as ML Kit returns it for a plain photo: one line per row, no positions. Fictional institution and courses.
const plain = (text: string): OcrResult => ({ text, blocks: [{ text, lines: text.split('\n').map(t => ({ text: t })) }] });

const datesheet = plain(`EXAMPLE INSTITUTE OF TECHNOLOGY
Final Term Examination Fall 2026 - Datesheet
Semester IV (BS Computer Science)
Sr. | Date / Tareekh | Day / Din | Time / Waqt | Subject / Mazmoon | Room / Kamra
1 | 14/12/2026 | Monday | 09:00 AM - 12:00 PM | CSC-105 Data Structures | Room 105
2 | 15-12-2026 | Tue | 9:00-12:00 | MTH 201 Linear Algebra | Hall A
3 | 17 Dec 2026 | Thursday | 2:00 - 5:00 PM | ENG101 Communication Skills | Lab 2
4 | 18-Dec-26 | Juma | 10am-1pm | Islamic Studies | Kamra 12
Note: Bring your admit card. Mobile phones are not allowed.
Controller of Examinations
page 1 of 1`);

test('datesheet table: dates, times, codes and rooms are read into exam rows', () => {
  const { datesheet_found, exams } = parseExamText(datesheet);
  assert.equal(datesheet_found, true);
  assert.equal(exams.length, 4);
  assert.deepEqual(exams[0], { course: 'CSC-105 Data Structures', date: '2026-12-14', start: '09:00', end: '12:00', room: 'Room 105', needs_review: false, review_reason: null });
  assert.deepEqual([exams[1].course, exams[1].date, exams[1].start, exams[1].end, exams[1].room], ['MTH-201 Linear Algebra', '2026-12-15', '09:00', '12:00', 'Hall A']);
  assert.deepEqual([exams[2].course, exams[2].date, exams[2].start, exams[2].end, exams[2].room], ['ENG-101 Communication Skills', '2026-12-17', '14:00', '17:00', 'Lab 2']);
  // No course code: kept, but flagged for the student to check, like server rows.
  assert.deepEqual([exams[3].course, exams[3].date, exams[3].start, exams[3].end, exams[3].room, exams[3].needs_review], ['Islamic Studies', '2026-12-18', '10:00', '13:00', 'Room 12', true]);
  assert.equal(exams[3].review_reason, 'Please compare this exam with the photo.');
  assert.equal(validExams(exams), 3); // the uncoded row is flagged, so it does not count
});

test('datesheet grouped under date headings carries the date down', () => {
  const { exams } = parseExamText(plain(`Monday, 14 December
CSC-105 Data Structures 9:00 - 11:00
PHY-110 Physics 1:00-3:00
Wednesday 16 Dec
MTH-201 Linear Algebra 09:30-11:30`));
  assert.deepEqual(exams.map(x => [x.course, x.date, x.start, x.end]), [
    ['CSC-105 Data Structures', '12-14', '09:00', '11:00'],
    ['PHY-110 Physics', '12-14', '13:00', '15:00'], // AM/PM guessed: flagged below
    ['MTH-201 Linear Algebra', '12-16', '09:30', '11:30'],
  ]);
  assert.deepEqual(exams.map(x => x.needs_review), [false, true, false]);
  assert.equal(validExams(exams), 2);
});

test('dates are never read from time ranges, and a written month wins over a bare N-N', () => {
  assert.equal(findDate('9-12'), null);
  assert.equal(findDate('9:00-12:00'), null);
  assert.equal(findDate('10am-1pm'), null);
  assert.equal(findDate('Mon 17 Dec 2026 9-12')?.value, '2026-12-17');
  assert.equal(findDate('9-12 | 17 Dec 2026')?.value, '2026-12-17');
  assert.equal(findDate('17/12')?.value, '12-17');
  assert.equal(findDate('17-12')?.value, '12-17');
  assert.equal(findDate('14.12.26 9:00')?.value, '2026-12-14');
  const { exams } = parseExamText(plain('5 | 9-12 | CSC-105 Data Structures | Mon 17 Dec 2026'));
  assert.equal(exams[0].date, '2026-12-17');
});

test('dated noise lines do not count as valid rows, so the AI scan still runs', () => {
  const { exams } = parseExamText(plain(`Issued on 10 Dec 2026 by the Controller of Examinations
Revised 12 Dec 2026 after the holiday notice
Students must reach the hall 15 minutes early`));
  assert.ok(exams.every(x => x.needs_review));
  assert.equal(validExams(exams), 0);
});

test('noise-only text gives no exams, and a missing date is flagged', () => {
  assert.equal(parseExamText(plain('Final Term Examination\nGood luck to all students\n')).datesheet_found, false);
  const { exams } = parseExamText(plain('CSC-105 Data Structures 9:00-12:00'));
  assert.equal(exams[0].date, null);
  assert.equal(exams[0].needs_review, true);
  assert.equal(validExams(exams), 0);
});

const weekly = plain(`EXAMPLE COLLEGE - CLASS TIMETABLE
BS (CS) Semester II Section B
Time | Monday | Tuesday | Wednesday | Thursday | Friday
08:30-10:00 | CSC-102 Programming Room 12 | MTH-105 Calculus Room 4 | CSC-102 Programming Lab 1 | ENG-110 English Room 4 | PHY-101 Physics Room 9
10:00-10:30 | Break | Break | Break | Break | Break
10:30-12:00 | PHY-101 Physics Room 9 | CSC-102 Programming Lab 1 | MTH-105 Calculus Room 4 | ISL-101 Islamiat Room 2 | ENG-110 English Room 4
Printed by timetable office`);

test('weekly grid with days across the top becomes one class per cell', () => {
  const { timetable_found, classes } = parseTimetableText(weekly);
  assert.equal(timetable_found, true);
  assert.equal(classes.length, 10);
  assert.deepEqual(classes[0], { course: 'CSC-102 Programming', day: 'monday', start: '08:30', end: '10:00', room: 'Room 12', needs_review: false, review_reason: null });
  assert.deepEqual([classes[9].course, classes[9].day, classes[9].start, classes[9].end, classes[9].room], ['ENG-110 English', 'friday', '10:30', '12:00', 'Room 4']);
  assert.equal(validClasses(classes), 10);
});

test('Roman Urdu day headings with one class per line', () => {
  const { classes } = parseTimetableText(plain(`Haftawar Schedule
Peer
8:00 AM - 9:30 AM  CSC-105 Data Structures  Room 105
11:00-12:30  MTH-201 Linear Algebra  Hall A
Mangal
1:00 - 2:30 Urdu Adab Kamra 7
Itwaar - chutti`));
  assert.deepEqual(classes.map(c => [c.course, c.day, c.start, c.end, c.room, c.needs_review]), [
    ['CSC-105 Data Structures', 'monday', '08:00', '09:30', 'Room 105', false],
    ['MTH-201 Linear Algebra', 'monday', '11:00', '12:30', 'Hall A', false],
    ['Urdu Adab', 'tuesday', '13:00', '14:30', 'Room 7', true],
  ]);
});

test('grid with time slots across the top, using OCR positions', () => {
  const line = (text: string, left: number, top: number) => ({ text, frame: { left, top, width: 80, height: 20 } });
  const ocr: OcrResult = { text: '', blocks: [{ text: '', lines: [
    line('Day', 0, 10), line('9:00-10:30', 100, 12), line('11:00-12:30', 200, 9), line('2:00-3:30', 300, 11),
    line('Mon', 0, 60), line('CSC-105 Room 1', 100, 61), line('MTH-201 Room 2', 300, 59),
    line('Wed', 0, 110), line('ENG-101 Lab 3', 200, 112),
  ] }] };
  assert.equal(ocrRows(ocr).length, 3);
  const { classes } = parseTimetableText(ocr);
  assert.deepEqual(classes.map(c => [c.course, c.day, c.start, c.end, c.room]), [
    ['CSC-105', 'monday', '09:00', '10:30', 'Room 1'],
    ['MTH-201', 'monday', '14:00', '15:30', 'Room 2'], // guessed PM
    ['ENG-101', 'wednesday', '11:00', '12:30', 'Lab 3'],
  ]);
});

test('field readers', () => {
  assert.equal(findDate('on 2026-01-05')?.value, '2026-01-05');
  assert.equal(findDate('05.01.27')?.value, '2027-01-05');
  assert.equal(findDate('Dec 3, 2026')?.value, '2026-12-03');
  assert.equal(findDate('3rd Jan')?.value, '01-03');
  assert.equal(findDate('31/02/2026'), null);
  assert.equal(findDate('CSC-105'), null);
  assert.deepEqual(findTimes('11:00 - 1:00 PM')?.value, { start: '11:00', end: '13:00', guessed: false });
  assert.deepEqual(findTimes('14:00 to 16:00')?.value, { start: '14:00', end: '16:00', guessed: false });
  assert.deepEqual(findTimes('2:00-3:30')?.value, { start: '14:00', end: '15:30', guessed: true });
  assert.deepEqual(findTimes('12:30pm')?.value, { start: '12:30', end: null, guessed: false });
  assert.equal(findTimes('Room 9-12'), null);
  assert.equal(findRoom('rm. 204B')?.value, 'Room 204B');
  assert.equal(findCode('Dec 2026'), null);
  assert.equal(findCode('cs 101 and CS101')?.value, 'CS-101');
  assert.equal(findDay('Jumeraat')?.value, 'thursday');
  assert.equal(findDay('Monthly test'), null);
});

test('on-device first, AI when fewer than 2 rows, quiet offline message', async () => {
  const device = (n: number) => async () => ({ rows: n });
  const ai = async () => ({ rows: 9 });
  const count = (r: { rows: number }) => r.rows;
  assert.deepEqual(await scanWithFallback({ device: device(3), server: ai, count, online: async () => true }), { result: { rows: 3 }, source: 'device' });
  assert.deepEqual(await scanWithFallback({ device: device(1), server: ai, count, online: async () => true }), { result: { rows: 9 }, source: 'ai' });
  assert.deepEqual(await scanWithFallback({ device: async () => null, server: ai, count, online: async () => true }), { result: { rows: 9 }, source: 'ai' });
  assert.deepEqual(await scanWithFallback({ device: device(1), server: ai, count, online: async () => false }), { offline: OFFLINE_SCAN_MESSAGE });
  assert.deepEqual(await scanWithFallback({ device: device(5), server: ai, count, online: async () => true, skipDevice: true }), { result: { rows: 9 }, source: 'ai' });
  assert.equal(OFFLINE_SCAN_MESSAGE, "Couldn't read this photo offline. Connect to the internet to scan with AI.");
});
