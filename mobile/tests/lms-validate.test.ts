import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateDraft, validateFiles, validateQuestion } from '../src/features/lms/validate.ts';
import type { LmsDraft, Question } from '../src/features/lms/types.ts';

const MB = 1024 * 1024;
const NOW = 1_800_000_000_000;
const rules = { fileTypes: ['pdf', 'docx'] as ('pdf' | 'docx')[], maxBytes: 10 * MB };
const f = (name: string, size = 100) => ({ name, size });

test('validateFiles: count, type, empty, size', () => {
  assert.equal(validateFiles([f('a.pdf')], rules), null);
  assert.equal(validateFiles([f('a.PDF'), f('b.docx')], rules), null);
  assert.match(validateFiles([], rules)!, /at least 1/);
  assert.equal(validateFiles([1, 2, 3, 4, 5].map((n) => f(`${n}.pdf`)), rules), null);
  assert.match(validateFiles([1, 2, 3, 4, 5, 6].map((n) => f(`${n}.pdf`)), rules)!, /up to 5/);
  assert.equal(validateFiles([f('a.png')], rules), 'Only PDF and DOCX files are accepted.');
  assert.equal(validateFiles([f('noext')], rules), 'Only PDF and DOCX files are accepted.');
  assert.equal(validateFiles([f('a.pdf', 0)], rules), 'a.pdf is empty.');
  assert.equal(validateFiles([f('a.pdf', 10 * MB)], rules), null);
  assert.match(validateFiles([f('a.pdf', 10 * MB + 1)], rules)!, /too large.*10 MB/);
  assert.match(validateFiles([f('a.pdf', 6 * MB), f('b.pdf', 5 * MB)], rules)!, /too large/);
  assert.equal(validateFiles([f('a.png')], { fileTypes: ['pdf', 'docx', 'png'], maxBytes: MB }), null);
  assert.equal(validateFiles([f('a.jpeg')], { fileTypes: ['jpg'], maxBytes: MB }), null);
  assert.equal(validateFiles([f('a.zip')], { fileTypes: ['pdf'], maxBytes: MB }), 'Only PDF files are accepted.');
});

const q = (o: Partial<Question> = {}): Question => ({ id: 'q', kind: 'choice', text: 'Which?', options: ['a', 'b'], correct: 'a', marks: 1, reviewed: true, ...o });

test('validateQuestion: text and marks', () => {
  assert.equal(validateQuestion(q()), null);
  assert.ok(validateQuestion(q({ text: '  ' })));
  assert.equal(validateQuestion(q({ text: 'x'.repeat(500) })), null);
  assert.ok(validateQuestion(q({ text: 'x'.repeat(501) })));
  assert.ok(validateQuestion(q({ marks: 0 })));
  assert.equal(validateQuestion(q({ marks: 100 })), null);
  assert.ok(validateQuestion(q({ marks: 101 })));
  assert.ok(validateQuestion(q({ marks: 1.5 })));
});

test('validateQuestion: choice', () => {
  assert.ok(validateQuestion(q({ options: ['a'], correct: 'a' })));
  assert.equal(validateQuestion(q({ options: ['a', 'b', 'c', 'd', 'e', 'f'] })), null);
  assert.ok(validateQuestion(q({ options: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] })));
  assert.ok(validateQuestion(q({ options: ['a', ''] })));
  assert.ok(validateQuestion(q({ options: ['a', 'a'] })));
  assert.ok(validateQuestion(q({ correct: 'z' })));
  assert.ok(validateQuestion(q({ correct: '' })));
});

test('validateQuestion: true/false and short answer', () => {
  assert.equal(validateQuestion(q({ kind: 'truefalse', options: [], correct: 'True' })), null);
  assert.equal(validateQuestion(q({ kind: 'truefalse', options: [], correct: 'False' })), null);
  assert.ok(validateQuestion(q({ kind: 'truefalse', options: [], correct: 'true' })));
  assert.equal(validateQuestion(q({ kind: 'short', options: [], correct: 'photosynthesis' })), null);
  assert.ok(validateQuestion(q({ kind: 'short', options: [], correct: '  ' })));
});

const draft = (o: Partial<LmsDraft> = {}): LmsDraft => ({
  id: 'd', type: 'assignment', courseId: 'c', week: 1, title: 'T', note: '', attachment: null, opens: NOW, due: NOW + 1000, marks: 10,
  fileTypes: ['pdf'], allowLate: false, notify: false, group: null, minutes: null, questions: [], updatedAt: 0, ...o,
});

test('validateDraft: a good draft has no errors', () => {
  assert.deepEqual(validateDraft(draft(), NOW), {});
  assert.deepEqual(validateDraft(draft({ opens: null, marks: null }), NOW), {});
});

test('validateDraft: title and note limits', () => {
  assert.ok(validateDraft(draft({ title: ' ' }), NOW).title);
  assert.equal(validateDraft(draft({ title: 'x'.repeat(160) }), NOW).title, undefined);
  assert.ok(validateDraft(draft({ title: 'x'.repeat(161) }), NOW).title);
  assert.equal(validateDraft(draft({ note: 'x'.repeat(5000) }), NOW).note, undefined);
  assert.ok(validateDraft(draft({ note: 'x'.repeat(5001) }), NOW).note);
});

test('validateDraft: due is required, after opens and after now', () => {
  assert.ok(validateDraft(draft({ due: null }), NOW).due);
  assert.ok(validateDraft(draft({ opens: NOW + 2000, due: NOW + 2000 }), NOW).due);
  assert.equal(validateDraft(draft({ opens: NOW + 2000, due: NOW + 2001 }), NOW).due, undefined);
  assert.ok(validateDraft(draft({ opens: null, due: NOW }), NOW).due);
  assert.equal(validateDraft(draft({ opens: null, due: NOW + 1 }), NOW).due, undefined);
});

test('validateDraft: marks, file types and project group', () => {
  assert.equal(validateDraft(draft({ marks: 1 }), NOW).marks, undefined);
  assert.equal(validateDraft(draft({ marks: 1000 }), NOW).marks, undefined);
  assert.ok(validateDraft(draft({ marks: 0 }), NOW).marks);
  assert.ok(validateDraft(draft({ marks: 1001 }), NOW).marks);
  assert.ok(validateDraft(draft({ fileTypes: [] }), NOW).fileTypes);
  assert.ok(validateDraft(draft({ type: 'project', fileTypes: [] }), NOW).fileTypes);
  assert.equal(validateDraft(draft({ type: 'project', group: null }), NOW).group, undefined); // Everyone
  assert.equal(validateDraft(draft({ type: 'project', group: 'Group A' }), NOW).group, undefined);
  assert.ok(validateDraft(draft({ type: 'project', group: ' ' }), NOW).group);
});

test('validateDraft: quiz needs minutes and 1-50 reviewed, valid questions', () => {
  const qs = (n: number): Question[] => Array.from({ length: n }, (_, i) => q({ id: `q${i}` }));
  const quiz = (o: Partial<LmsDraft> = {}) => draft({ type: 'quiz', fileTypes: [], minutes: 20, questions: qs(2), ...o });
  assert.deepEqual(validateDraft(quiz(), NOW), {});
  assert.ok(validateDraft(quiz({ minutes: null }), NOW).minutes);
  assert.ok(validateDraft(quiz({ minutes: 0 }), NOW).minutes);
  assert.equal(validateDraft(quiz({ minutes: 180 }), NOW).minutes, undefined);
  assert.ok(validateDraft(quiz({ minutes: 181 }), NOW).minutes);
  assert.ok(validateDraft(quiz({ questions: [] }), NOW).questions);
  assert.equal(validateDraft(quiz({ questions: qs(50) }), NOW).questions, undefined);
  assert.ok(validateDraft(quiz({ questions: qs(51) }), NOW).questions);
  assert.ok(validateDraft(quiz({ questions: [q({ correct: 'z' })] }), NOW).questions);
  assert.match(validateDraft(quiz({ questions: [q({ reviewed: false })] }), NOW).questions!, /Review/);
  assert.equal(validateDraft(quiz({ fileTypes: [] }), NOW).fileTypes, undefined);
});

test('validateDraft: NaN dates and duplicate question ids', () => {
  assert.ok(validateDraft(draft({ due: NaN }), NOW).due);
  assert.ok(validateDraft(draft({ opens: NaN }), NOW).due);
  const dup = [q({ id: 'same' }), q({ id: 'same' })];
  assert.ok(validateDraft(draft({ type: 'quiz', fileTypes: [], minutes: 5, questions: dup }), NOW).questions);
});
