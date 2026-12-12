import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acceptLine, addFiles, confirmWords, MAX_PHOTOS, photoName, photosHtml, photosName, photoWay, pickerTypes, planned, type Entry } from '../src/features/lms/submit.ts';

const MB = 1024 * 1024;
const item = { title: 'Lab task 10: Temperatures', fileTypes: ['pdf', 'docx'] as ('pdf' | 'docx')[], maxBytes: 10 * MB };
const file = (name: string, size = 100): Entry => ({ uri: name, name, size, photo: false });
const photo = (n: number, size = 100): Entry => ({ uri: `p${n}`, name: `Photo ${n}.jpg`, size, photo: true });

test('how photos are sent', () => {
  assert.equal(photoWay(['pdf', 'docx'], true), 'pdf');
  assert.equal(photoWay(['pdf', 'docx'], false), null);
  assert.equal(photoWay(['pdf', 'jpg'], true), 'pdf');
  assert.equal(photoWay(['pdf', 'jpg'], false), 'photo');
  assert.equal(photoWay(['cpp'], true), null);
});

test('the accepted line and the types for the file picker', () => {
  assert.equal(acceptLine(item), 'PDF or DOCX, up to 10 MB');
  assert.equal(acceptLine({ fileTypes: [], maxBytes: MB }), 'up to 1 MB');
  assert.equal(pickerTypes(['pdf', 'jpg']).length, 2);
  assert.deepEqual(pickerTypes(['cpp', 'zip', 'pdf']), ['*/*']);
  assert.deepEqual(pickerTypes([]), ['*/*']);
});

test('adding keeps what fits and explains what does not', () => {
  const r = addFiles([], [file('a.pdf'), file('b.exe'), file('c.docx')], item, 'pdf');
  assert.deepEqual([r.entries.map((e) => e.name), r.refused.map((e) => e.name)], [['a.pdf', 'c.docx'], ['b.exe']]);
  assert.equal(r.error, 'b.exe was not added. Only PDF and DOCX files are accepted.');
  assert.equal(addFiles([], [file('a.pdf', 0)], item, 'pdf').error, 'a.pdf is empty.');
  assert.match(addFiles([file('a.pdf', 6 * MB)], [file('b.pdf', 5 * MB)], item, 'pdf').error, /^b\.pdf was not added\. .*10 MB/);
  assert.match(addFiles([1, 2, 3, 4, 5].map((n) => file(`${n}.pdf`)), [file('6.pdf')], item, 'pdf').error, /up to 5 files/);
  assert.deepEqual(addFiles([file('a.pdf')], [], item, 'pdf'), { entries: [file('a.pdf')], refused: [], error: '' }); // cancelled
});

test('many photos count as one PDF; as plain photos each one counts', () => {
  const many = Array.from({ length: 8 }, (_, i) => photo(i + 1));
  assert.equal(addFiles([file('a.pdf')], many, item, 'pdf').entries.length, 9);
  assert.deepEqual(planned([photo(1, 5), file('a.pdf', 1), photo(2, 7)], 'pdf', item.title), [{ ...file('a.pdf', 1) }, { name: 'Lab task 10 Temperatures photos.pdf', size: 12 }]);
  assert.equal(addFiles([], many, { ...item, fileTypes: ['jpg'] as never }, 'photo').entries.length, 5);
  assert.match(addFiles([], [photo(1, 0)], item, 'pdf').error, /empty/);
  assert.match(addFiles(Array.from({ length: MAX_PHOTOS }, (_, i) => photo(i + 1)), [photo(99)], item, 'pdf').error, /20 photos/);
});

test('names of photos and of the PDF', () => {
  assert.equal(photoName([], 'jpg'), 'Photo 1.jpg');
  assert.equal(photoName([photo(1), photo(3), file('Photo 9.pdf')], 'png'), 'Photo 4.png');
  assert.equal(photosName('a/b\\c:*?"<>|'), 'a b c photos.pdf');
  assert.equal(photosName('???'), 'photos.pdf');
});

test('the question names the group, late work and a replacement', () => {
  const base = { title: 'Guide', type: 'assignment' as const, group: null, submission: null };
  assert.deepEqual(confirmWords(base, [file('a.pdf')], false), { title: 'Submit 1 file for Guide?', text: 'a.pdf' });
  const all = confirmWords({ ...base, type: 'project', group: 'Group A', submission: { at: 1, files: [] } }, [file('a.pdf'), file('b.pdf')], true);
  assert.equal(all.title, 'Submit 2 files for Guide?');
  for (const part of [/a\.pdf\nb\.pdf/, /for Group A\./, /marked as late/, /replaces/]) assert.match(all.text, part);
});

test('one page per photo', () => {
  assert.equal(photosHtml(['AAA', 'BBB']).match(/<section>/g)!.length, 2);
  assert.match(photosHtml(['AAA']), /data:image\/jpeg;base64,AAA/);
});
