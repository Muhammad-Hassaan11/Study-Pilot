import test from 'node:test';
import assert from 'node:assert/strict';
import { aiPageNote, checkPicked, combinePages, hasText, pagesToRead, pdfErrorMessage, PDF_MESSAGES } from '../src/features/pdf/model.ts';
import { parseTimetableText } from '../src/features/ocr/parse-timetable.ts';

const line = (text: string, top: number, left = 10) => ({ text, frame: { top, left, width: 100, height: 20 } });

test('only PDFs up to 20 MB are accepted', () => {
  assert.equal(checkPicked({ name: 'sheet.pdf', mimeType: 'application/pdf', size: 1000 }), null);
  assert.equal(checkPicked({ name: 'sheet.PDF', mimeType: null, size: 1000 }), null);
  assert.equal(checkPicked({ name: 'photo.jpg', mimeType: 'image/jpeg', size: 1000 }), PDF_MESSAGES.notPdf);
  assert.equal(checkPicked({ name: 'notes.docx', mimeType: 'application/octet-stream' }), PDF_MESSAGES.notPdf);
  assert.equal(checkPicked({ name: 'big.pdf', mimeType: 'application/pdf', size: 21 * 1024 * 1024 }), PDF_MESSAGES.tooLarge);
});

test('at most five pages are read, with a note when more exist', () => {
  assert.deepEqual(pagesToRead(3), { pages: [0, 1, 2], note: '' });
  const many = pagesToRead(9);
  assert.deepEqual(many.pages, [0, 1, 2, 3, 4]);
  assert.match(many.note, /9 pages.*first 5/);
  assert.deepEqual(pagesToRead(0).pages, []);
  assert.equal(aiPageNote(1), '');
  assert.match(aiPageNote(2), /only page 1/);
});

test('pages combine in order and lines from two pages never share a row', () => {
  const p1 = { text: 'Monday', blocks: [{ text: 'Monday', lines: [line('Monday', 500)] }] };
  const p2 = { text: 'Tuesday', blocks: [{ text: 'Tuesday', lines: [line('Tuesday', 500), { text: 'no frame' }] }] };
  const out = combinePages([{ ocr: p1, height: 1000 }, { ocr: null, height: 1000 }, { ocr: p2, height: 1000 }]);
  assert.equal(out.text, 'Monday\nTuesday');
  assert.equal(out.blocks[0].lines[0].frame?.top, 500);
  assert.equal(out.blocks[1].lines[0].frame?.top, 2700);
  assert.equal(out.blocks[1].lines[1].frame, undefined);
  assert.equal(hasText(combinePages([{ ocr: { text: ' . ', blocks: [] }, height: 10 }])), false);
});

test('a timetable split over two pages gives the same rows as the photo path', () => {
  const page = (rows: string[]) => ({ text: rows.join('\n'), blocks: [{ text: '', lines: rows.map(t => ({ text: t })) }] });
  const out = combinePages([{ ocr: page(['Monday', 'CSC-105 Data Structures 9:00-10:30 Room 12']), height: 800 }, { ocr: page(['Tuesday', 'MTH-201 Calculus 11:00-12:30 Room 4']), height: 800 }]);
  const classes = parseTimetableText(out).classes;
  assert.ok(classes.some(c => c.day === 'monday' && c.course?.startsWith('CSC-105')));
  assert.ok(classes.some(c => c.day === 'tuesday' && c.course?.startsWith('MTH-201')));
});

test('errors become calm sentences', () => {
  assert.equal(pdfErrorMessage({ code: 'PDF_PASSWORD', message: 'x' }), PDF_MESSAGES.password);
  assert.equal(pdfErrorMessage({ code: 'PDF_INVALID' }), PDF_MESSAGES.broken);
  assert.equal(pdfErrorMessage({ code: 'PDF_UNAVAILABLE' }), PDF_MESSAGES.unavailable);
  assert.equal(pdfErrorMessage(new Error(PDF_MESSAGES.noText)), PDF_MESSAGES.noText);
  assert.equal(pdfErrorMessage(new Error('java.lang.SecurityException: file requires a password')), PDF_MESSAGES.password);
  assert.equal(pdfErrorMessage(new Error('java.io.IOException at line 4')), PDF_MESSAGES.failed);
});
