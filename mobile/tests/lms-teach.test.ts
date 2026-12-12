import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLES } from '../src/features/lms/demo/samples.ts';
import { seed } from '../src/features/lms/demo/seed.ts';
import { SLIDES } from '../src/features/lms/demo/slides.ts';
import {
  addSamples, classDetail, draftRow, finalDraft, firstError, fromFields, fromForm, isBlank, moveQuestion, newDraft, newQuestion, previewItem,
  previewQuestions, publishedLines, publishedRow, questionForm, questionRow, questionsReason, quizLine, toFields, wholeNumber, withoutOption,
} from '../src/features/lms/teach.ts';
import type { LmsCourse, LmsDraft, Question } from '../src/features/lms/types.ts';
import { itemBytes, MAX_ITEM_BYTES, questionProblem, validateDraft, validateQuestion } from '../src/features/lms/validate.ts';

const Z = 'Asia/Karachi', DAY = 86_400_000;
const NOW = Date.parse('2026-12-12T10:00:00Z'); // Saturday, 3:00 PM
const course: LmsCourse = { id: 'cs110-l', view: 'teach', code: 'CS-110', name: 'Programming', part: 'Lab', section: 'Section A', teacher: 'Teacher A', week: 14, weeks: 15, dueCount: 0, nextDue: null, students: 42 };
const start = (type: LmsDraft['type'], o: Partial<LmsDraft> = {}): LmsDraft => ({ ...newDraft({ id: 'd', type, week: 14, now: NOW, zone: Z }), title: 'Arrays', courseId: 'cs110-l', ...o });
const q = (o: Partial<Question> = {}): Question => ({ id: 'q1', kind: 'choice', text: 'Which?', options: ['a', 'b'], correct: 'a', marks: 1, reviewed: true, ...o });

test('a new form: opens now, due in 7 days at 23:59 in the study timezone, 10 marks, PDF and DOCX, no class yet', () => {
  for (const zone of [Z, 'America/New_York', 'UTC']) {
    const d = newDraft({ id: 'd', type: 'assignment', week: 14, now: NOW, zone });
    assert.deepEqual(toFields(d.due, zone), { date: '2026-12-19', time: '23:59' }, zone);
    assert.deepEqual([d.opens, d.marks, d.fileTypes, d.week], [NOW, 10, ['pdf', 'docx'], 14]);
    assert.deepEqual(Object.keys(validateDraft(d, NOW)), ['title', 'courseId']);
  }
  assert.deepEqual(validateDraft(start('project'), NOW), {});
});

test('dates go from the dropdowns to a moment and back, also when the clocks change', () => {
  const value = { date: '2026-12-20', time: '23:59' };
  assert.equal(fromFields(value, Z), Date.parse('2026-12-20T18:59:00Z'));
  assert.deepEqual(toFields(fromFields(value, Z), Z), value);
  assert.equal(fromFields(null, Z), null);
  assert.equal(toFields(null, Z), null);
  // 2:30 AM does not exist on this day in New York.
  assert.deepEqual(toFields(fromFields({ date: '2026-03-08', time: '02:30' }, 'America/New_York'), 'America/New_York'), { date: '2026-03-08', time: '03:30' });
});

test('the first problem is the first one on the page', () => {
  assert.equal(firstError({ due: 'x', title: 'y' }), 'title');
  assert.equal(firstError({ marks: 'x', due: 'y' }), 'due');
  assert.equal(firstError({}), null);
});

test('publishing cleans the draft, and a quiz never carries fields it does not show', () => {
  const later = NOW + DAY;
  assert.equal(finalDraft(start('assignment'), later).opens, later); // an old draft opens when it is published
  assert.equal(finalDraft(start('assignment', { opens: later }), NOW).opens, later);
  assert.equal(finalDraft(start('assignment', { title: '  A\u0000 ', group: 'Group A' }), NOW).title, 'A');
  assert.equal(finalDraft(start('assignment', { group: 'Group A' }), NOW).group, null);
  assert.equal(finalDraft(start('project', { group: 'Group A' }), NOW).group, 'Group A');
  const quiz = finalDraft(start('quiz', { group: 'Group B', allowLate: true, fileTypes: ['pdf'], attachment: { uri: 'u', name: 'n', size: 1 },
    questions: [q({ options: [' a ', 'b'], correct: ' a ' }), q({ id: 'q2', kind: 'truefalse', correct: 'True', marks: 2 }), q({ id: 'q3', kind: 'short', correct: 'x' })] }), NOW);
  assert.deepEqual([quiz.group, quiz.allowLate, quiz.fileTypes, quiz.attachment, quiz.marks], [null, false, [], null, 4]);
  assert.deepEqual(quiz.questions.map((x) => x.options), [['a', 'b'], [], []]); // the server wants [] for the other kinds
  assert.equal(quiz.questions[0].correct, 'a');
});

test('limits of the class server: 500 characters per answer and 32 KB per item', () => {
  const long = (n: number) => q({ options: ['x'.repeat(n), 'b'], correct: 'b' });
  assert.equal(validateQuestion(long(500)), null);
  assert.equal(validateQuestion(long(501)), 'An answer can be up to 500 characters.');
  assert.deepEqual(questionProblem(q({ text: ' ' })), { field: 'text', text: 'Write the question.' });
  assert.equal(questionProblem(q({ correct: '' }))!.field, 'answers');
  assert.equal(questionProblem(q({ marks: 0 }))!.field, 'marks');

  // The database counts the bytes of its own text form, which has a space after each comma and colon.
  const small = start('assignment', { title: 'é', note: '', opens: 1, due: 2 });
  const text = '{"id": "d", "courseId": "cs110-l", "week": 14, "type": "assignment", "title": "é", "note": "", "opens": 1, "due": 2, "marks": 10, '
    + '"fileTypes": ["pdf", "docx"], "allowLate": false, "group": null, "hasFile": false, "quiz": null}';
  assert.equal(itemBytes(small), Buffer.byteLength(text));

  const quiz = (n: number) => start('quiz', { questions: Array.from({ length: 50 }, (_, i) => q({ id: `q${i}`, text: 'x'.repeat(n) })) });
  assert.deepEqual(validateDraft(quiz(400), NOW), {});
  assert.ok(itemBytes(quiz(500)) <= MAX_ITEM_BYTES);
  const urdu = start('quiz', { questions: Array.from({ length: 40 }, (_, i) => q({ id: `q${i}`, text: 'س'.repeat(400) })) });
  assert.equal(validateDraft(urdu, NOW).questions, 'This quiz is too large. Shorten or remove some questions.');
  assert.equal(validateDraft(start('assignment', { note: '\u0001'.repeat(5000), title: '\u0001'.repeat(160) }), NOW).note, undefined); // 5000 characters always fit
  // Old answers of another kind do not travel, so they do not count.
  assert.equal(itemBytes(start('quiz', { questions: [q({ kind: 'short', options: ['x'.repeat(900)] })] })), itemBytes(start('quiz', { questions: [q({ kind: 'short', options: [] })] })));
});

test('the preview is the student\'s view, without answers', () => {
  const bank = [q({ options: ['SECRET', 'no'], correct: 'SECRET' }), q({ id: 'q2', kind: 'short', options: [], correct: 'HIDDEN' })];
  const d = start('quiz', { questions: bank });
  assert.deepEqual(previewQuestions(d).map((x) => Object.keys(x)), [['id', 'kind', 'text', 'options', 'marks'], ['id', 'kind', 'text', 'options', 'marks']]);
  assert.ok(!JSON.stringify([previewQuestions(d), previewItem(d, NOW)]).includes('HIDDEN'));
  assert.deepEqual(previewItem(d, NOW).quiz, { minutes: 15, questions: 2 });
  assert.equal(previewItem(d, NOW).status, 'todo');
  assert.equal(previewItem(start('project', { opens: NOW + DAY }), NOW).status, 'not-open');
  assert.equal(previewItem(start('project', { title: ' ' }), NOW).title, 'No title yet');
});

test('the question page keeps each kind of answer, and never stores a number that is not one', () => {
  const f = { ...questionForm(q({ options: ['a', 'b', 'c'], correct: 'c' })) };
  assert.equal(f.pick, 2);
  assert.deepEqual(fromForm('q1', f, true), q({ options: ['a', 'b', 'c'], correct: 'c' }));
  assert.equal(fromForm('q1', { ...f, options: ['a', 'b', 'new'] }, true).correct, 'new'); // the mark stays on the answer while it is rewritten
  assert.deepEqual(fromForm('q1', { ...f, kind: 'truefalse', fact: 'True' }, true).options, []);
  assert.equal(fromForm('q1', { ...f, kind: 'short', short: 'loop' }, true).correct, 'loop');
  assert.equal(withoutOption(f, 0).pick, 1);
  assert.equal(withoutOption(f, 2).pick, -1);
  assert.equal(fromForm('q1', { ...f, marks: '' }, true).marks, 0);
  assert.deepEqual(['', 'abc', '12', '-3', '1234567'].map(wholeNumber), [null, null, 12, 3, 123456]);
  assert.ok(isBlank(newQuestion('n')));
  assert.ok(!isBlank(q()));
});

test('the order of questions', () => {
  const list = ['a', 'b', 'c'].map((id) => q({ id })), ids = (l: Question[]) => l.map((x) => x.id).join('');
  assert.equal(ids(moveQuestion(list, 'b', -1)), 'bac');
  assert.equal(ids(moveQuestion(list, 'b', 1)), 'acb');
  assert.equal(ids(moveQuestion(list, 'a', -1)), 'abc');
  assert.equal(ids(moveQuestion(list, 'c', 1)), 'abc');
});

test('publishing waits for every question, and says which one', () => {
  assert.equal(questionsReason([]), 'Add a question to publish');
  assert.equal(questionsReason([q(), q({ id: 'q2', reviewed: false })]), 'Review question 2 to publish');
  assert.equal(questionsReason([q(), q({ id: 'q2', reviewed: false }), q({ id: 'q3', text: '' })]), 'Finish question 3 to publish');
  assert.equal(questionsReason([q()]), null);
  assert.deepEqual(questionRow(q({ marks: 2, reviewed: false }), 2), { title: 'Which?', detail: 'Multiple choice · 2 marks', review: true, label: 'Question 3. Which? Multiple choice, 2 marks. Review it.' });
});

test('sample questions: 3 to 5 valid ones for the week 13 and 14 slides of every teacher course, all to be reviewed', () => {
  const decks = seed(NOW, Z).courses.filter((c) => c.views.includes('teach')).flatMap((c) => [13, 14].map((w) => `${c.id}-w${w}`));
  assert.deepEqual(Object.keys(SAMPLES).sort(), decks.sort());
  for (const [deck, list] of Object.entries(SAMPLES)) {
    assert.ok(SLIDES[deck], deck);
    assert.ok(list.length >= 3 && list.length <= 5, deck);
    assert.deepEqual(new Set(list.map((x) => x.kind)).size, 3, deck);
    for (const x of list) { assert.equal(validateQuestion(x), null, x.id); assert.equal(x.reviewed, false); assert.match(x.id, /^[A-Za-z0-9_-]{1,100}$/); }
  }
});

test('adding samples twice adds them once, and never passes 50 questions', () => {
  const samples = SAMPLES['cs110-t-w14'], once = addSamples([q()], samples, 14);
  assert.deepEqual([once.questions.length, once.problem], [1 + samples.length, '']);
  assert.equal(addSamples(once.questions, samples, 14).problem, 'The sample questions are already in this quiz.');
  assert.equal(addSamples(once.questions.slice(0, 2), samples, 14).questions.length, 1 + samples.length);
  assert.equal(addSamples([], [], 12).problem, 'There are no sample questions for week 12.');
  assert.equal(addSamples([], [], 12, [13, 14]).problem, 'There are no sample questions for week 12. Choose week 13 or 14.');
  const full = addSamples(Array.from({ length: 48 }, (_, i) => q({ id: `x${i}` })), samples, 14);
  assert.deepEqual([full.questions.length, full.problem], [48, 'A quiz can have up to 50 questions.']);
});

test('rows and lines on the teacher pages', () => {
  const item = previewItem(start('assignment', { title: 'Lab task 10' }), NOW);
  assert.deepEqual(publishedRow({ ...item, published: 'live' }, course, NOW, Z), {
    title: 'Lab task 10', detail: 'Programming · Lab · Due Sat 19 Dec, 11:59 PM', status: 'Live', label: 'Lab task 10, assignment, Programming, Lab, Due Sat 19 Dec, 11:59 PM, Live.' });
  assert.equal(publishedRow({ ...item, opens: NOW + 2 * DAY, published: 'scheduled' }, course, NOW, Z).detail, 'Programming · Lab · Opens Monday, 3:00 PM');
  assert.deepEqual(draftRow(start('project', { title: ' ', courseId: '' }), undefined), { title: 'New project', detail: 'No class yet', status: 'Draft', label: 'New project, No class yet, Draft.' });
  const quiz = start('quiz', { title: 'Quiz: Arrays', questions: [q()] });
  assert.equal(quizLine(quiz, course, NOW, Z), 'Programming · Lab · Due Sat 19 Dec, 11:59 PM · 15 min');
  assert.deepEqual(publishedLines(quiz, course, NOW, Z), ['Quiz: Arrays', 'Programming · Lab · 1 question · 15 min', 'Due Sat 19 Dec, 11:59 PM']);
  assert.equal(publishedLines(start('project', { group: 'Group B' }), course, NOW, Z)[1], 'Programming · Lab · Only for Group B');
  assert.equal(classDetail(course), 'Section A · CS-110 · 42 students');
});
