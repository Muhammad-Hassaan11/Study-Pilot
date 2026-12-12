import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { screens } from '../src/features/lms/screens.ts';
import type { Attempt, LmsCourse, LmsItem, LmsWeek } from '../src/features/lms/types.ts';
import {
  courseSections, courseTitle, deckTitle, detailsLine, dueNext, dueParts, dueText, filterCourses, itemHref, itemRow, leftText, mainAction,
  opensText, sizeText, statusLine, typesText, weekSummary,
} from '../src/features/lms/view.ts';

const Z = 'Asia/Karachi'; // UTC+5, no clock changes
const at = (local: string) => Date.parse(`${local}:00+05:00`);
const NOW = at('2026-12-10T10:00'); // a Thursday
const item = (o: Partial<LmsItem> = {}): LmsItem => ({
  id: 'a', courseId: 'c', week: 14, type: 'assignment', title: 'Assignment 3', note: '', opens: at('2026-12-09T09:00'), due: at('2026-12-13T23:59'),
  status: 'todo', published: 'live', file: null, attachment: null, marks: 10, fileTypes: ['pdf', 'docx'], maxBytes: 1, allowLate: false,
  group: null, quiz: null, submission: null, ...o,
});
const slides = item({ id: 's', type: 'material', title: 'Week 14 slides', due: null, opens: null, status: 'none', marks: null, fileTypes: [],
  file: { id: 'f', name: 'Week 14.pdf', downloaded: false, pages: Array.from({ length: 8 }, () => ({ title: '', lines: [] })) } });
const quiz = item({ id: 'q', type: 'quiz', title: 'Short quiz', due: at('2026-12-15T23:59'), quiz: { minutes: 15, questions: 5 }, fileTypes: [] });
const sent = { at: at('2026-12-10T18:20'), files: [{ name: 'a.pdf', size: 184_320 }] };
const can = { files: true, submit: true, quiz: true, create: false };
const all = { slides: true, submit: true, quiz: true }, none = { slides: false, submit: false, quiz: false };

test('a due date of exactly 00:00 reads as 11:59 PM of the day before, everywhere', () => {
  const midnight = at('2026-12-14T00:00'), minute = at('2026-12-13T23:59');
  assert.deepEqual(dueParts(midnight, Z), { date: '2026-12-13', time: '23:59' });
  for (const due of [midnight, minute]) {
    assert.equal(dueText(due, NOW, Z), 'Due Sunday night');
    assert.equal(leftText(due, NOW, Z).text, '3 days');
    assert.equal(statusLine(item({ due }), null, NOW, Z)!.text, 'Due Sunday night · 3 days left');
    assert.equal(itemRow(item({ due }), NOW, Z).detail, 'Due Sunday night');
    assert.equal(dueText(due, at('2026-12-13T09:00'), Z), 'Due tonight');
    assert.equal(dueText(due, at('2026-12-12T09:00'), Z), 'Due tomorrow night');
    assert.equal(dueText(due, at('2026-12-06T09:00'), Z), 'Due Sun 13 Dec, 11:59 PM');
    assert.equal(dueText(due, at('2026-12-14T00:01'), Z), 'Was due yesterday');
  }
  // One minute after midnight is the new day.
  assert.equal(dueText(at('2026-12-14T00:01'), NOW, Z), 'Due Monday, 12:01 AM');
});

test('the same moment follows the zone of the profile', () => {
  const due = at('2026-12-14T00:00'); // 19:00 on Sunday in London, 14:00 in New York
  assert.equal(dueText(due, NOW, 'Europe/London'), 'Due Sunday, 7:00 PM');
  assert.equal(dueText(due, NOW, 'America/New_York'), 'Due Sunday, 2:00 PM');
  assert.equal(dueText(due, NOW, 'Asia/Tokyo'), 'Due Monday, 4:00 AM');
  assert.equal(leftText(due, NOW, 'Asia/Tokyo').text, '4 days');
  // 00:00 in London on the day the clocks change: the day before is one hour away from a normal day.
  const change = Date.parse('2026-10-25T00:00:00+01:00');
  assert.equal(dueText(change, Date.parse('2026-10-22T10:00:00+01:00'), 'Europe/London'), 'Due Saturday night');
  assert.equal(leftText(Date.parse('2026-10-27T00:00:00Z'), Date.parse('2026-10-24T10:00:00+01:00'), 'Europe/London').text, '2 days');
});

test('other times are named, and time left turns urgent on the last day', () => {
  assert.equal(dueText(at('2026-12-10T17:00'), NOW, Z), 'Due today, 5:00 PM');
  assert.equal(dueText(at('2026-12-11T12:00'), NOW, Z), 'Due tomorrow, 12:00 PM');
  assert.equal(dueText(at('2026-12-17T17:00'), NOW, Z), 'Due Thu 17 Dec, 5:00 PM');
  assert.equal(dueText(at('2026-12-10T09:00'), NOW, Z), 'Was due today, 9:00 AM');
  assert.equal(dueText(at('2026-12-06T17:00'), NOW, Z), 'Was due Sun 6 Dec');
  assert.deepEqual(leftText(at('2026-12-12T09:00'), NOW, Z), { text: '2 days', urgent: false });
  assert.deepEqual(leftText(at('2026-12-11T23:59'), NOW, Z), { text: '1 day', urgent: false });
  assert.deepEqual(leftText(at('2026-12-11T10:00'), NOW, Z), { text: '1 day', urgent: true }, 'exactly 24 hours');
  assert.deepEqual(leftText(at('2026-12-13T23:59'), at('2026-12-12T00:30'), Z), { text: '1 day', urgent: false }, '47 hours');
  assert.deepEqual(leftText(at('2026-12-11T09:30'), NOW, Z), { text: '23 hours', urgent: true });
  assert.deepEqual(leftText(at('2026-12-10T11:00'), NOW, Z), { text: '1 hour', urgent: true });
  assert.deepEqual(leftText(at('2026-12-10T10:20'), NOW, Z), { text: '20 minutes', urgent: true });
  assert.deepEqual(leftText(NOW, NOW, Z), { text: 'Less than a minute', urgent: true });
  assert.equal(opensText(at('2026-12-14T09:00'), NOW, Z), 'Opens Monday, 9:00 AM');
  assert.equal(opensText(at('2026-12-14T00:00'), NOW, Z), 'Opens Monday');
});

test('due next: the open task with the nearest date that is not submitted', () => {
  const soon = at('2026-12-11T09:00'), later = at('2026-12-12T09:00');
  const pick = (...items: LmsItem[]) => dueNext(items, NOW)?.id ?? null;
  assert.equal(pick(), null);
  assert.equal(pick(item({ id: 'b', due: later }), item({ id: 'a', due: soon })), 'a');
  for (const status of ['submitted', 'late', 'closed', 'not-open', 'none'] as const) {
    assert.equal(pick(item({ id: 'x', due: soon, status }), item({ id: 'b', due: later })), 'b', status);
    assert.equal(pick(item({ id: 'x', due: soon, status })), null, status);
  }
  assert.equal(pick(item({ id: 'b', due: later }), item({ id: 'r', due: soon, status: 'in-progress' })), 'r');
  // Equal dates keep a fixed order; no due date is never "due next".
  assert.equal(pick(item({ id: 'b', due: soon }), item({ id: 'a', due: soon })), 'a');
  assert.equal(pick(item({ due: null })), null);
  // Past its date but still accepted: after everything that can be on time. The source closes a quiz.
  const past = item({ id: 'p', due: at('2026-12-09T09:00'), allowLate: true });
  assert.equal(pick(past, item({ id: 'b', due: later })), 'b');
  assert.equal(pick(past), 'p');
  assert.equal(pick({ ...past, type: 'quiz', status: 'closed' }), null);
});

test('rows: one detail, one status, and one sentence for the screen reader', () => {
  const row = (o: Partial<LmsItem>) => { const r = itemRow(item(o), NOW, Z); return [r.detail, r.status.kind === 'text' ? r.status.text : r.status.kind, r.label]; };
  assert.deepEqual(itemRow(slides, NOW, Z), { detail: '8 pages', status: { kind: 'go' }, label: 'Week 14 slides, 8 pages.' });
  assert.deepEqual(row({}), ['Due Sunday night', '3 days', 'Assignment 3, due Sunday night, 3 days left.']);
  assert.deepEqual(row({ ...quiz }), ['5 questions · 15 min', '5 days', 'Short quiz, 5 questions, 15 minutes, due Tuesday night, 5 days left.']);
  assert.deepEqual(row({ type: 'project', title: 'Guide', group: 'Group A', status: 'submitted', submission: sent }), ['Group A', 'done', 'Guide, project, Group A, submitted.']);
  assert.deepEqual(row({ status: 'submitted', submission: sent }), ['Submitted Thu 10 Dec', 'done', 'Assignment 3, submitted Thu 10 Dec.']);
  assert.deepEqual(row({ status: 'late', submission: sent }), ['Submitted Thu 10 Dec', 'Late', 'Assignment 3, submitted Thu 10 Dec, submitted late.']);
  assert.deepEqual(row({ status: 'closed', due: at('2026-12-06T17:00') }), ['Was due Sun 6 Dec', 'Closed', 'Assignment 3, was due Sun 6 Dec, closed.']);
  assert.deepEqual(row({ status: 'not-open', opens: at('2026-12-14T09:00') }), ['Due Sunday night', 'Opens Mon', 'Assignment 3, due Sunday night, opens Monday, 9:00 AM.']);
  assert.equal(row({ status: 'not-open', opens: at('2026-12-22T09:00') })[1], 'Opens 22 Dec');
  assert.equal(row({ ...quiz, status: 'in-progress' })[1], 'Started');
  assert.equal(row({ due: at('2026-12-09T09:00'), allowLate: true })[1], 'Past due');
  assert.deepEqual(row({ status: 'not-open', opens: null }).slice(1), ['Not open', 'Assignment 3, due Sunday night, not open yet.']);
  assert.deepEqual(row({ due: null }), ['No due date', 'go', 'Assignment 3, no due date.']);
  assert.deepEqual(itemRow({ ...slides, file: { ...slides.file!, downloaded: true } }, NOW, Z), { detail: '8 pages · Downloaded', status: { kind: 'done' }, label: 'Week 14 slides, 8 pages, Downloaded.' });
  // Danger only for closed and for 24 hours or less.
  const urgent = (o: Partial<LmsItem>) => { const s = itemRow(item(o), NOW, Z).status; return s.kind === 'text' && s.urgent; };
  assert.deepEqual([{}, { due: at('2026-12-11T09:59') }, { status: 'closed' as const }, { status: 'late' as const }, { due: NOW - 1, allowLate: true }].map(urgent), [false, true, true, false, false]);
});

test('the large line covers every state', () => {
  const line = (o: Partial<LmsItem>, attempt: Attempt | null = null) => statusLine(item(o), attempt, NOW, Z)?.text ?? null;
  const open: Attempt = { id: 't', itemId: 'q', startedAt: NOW, endsAt: NOW + 7.5 * 60_000, answers: {}, finishedAt: null, questions: [] };
  assert.equal(statusLine(slides, null, NOW, Z), null);
  assert.equal(line({ status: 'submitted', submission: sent }), 'Submitted · Thu 10 Dec, 6:20 PM');
  assert.equal(line({ status: 'late', submission: sent }), 'Submitted late · Thu 10 Dec, 6:20 PM');
  assert.equal(line({ ...quiz, status: 'submitted' }, { ...open, finishedAt: sent.at }), 'Finished · Thu 10 Dec, 6:20 PM');
  assert.equal(line({ ...quiz, status: 'in-progress' }, open), 'Started · 8 minutes left');
  assert.equal(line({ status: 'not-open', opens: at('2026-12-14T09:00') }), 'Opens Monday, 9:00 AM');
  assert.equal(line({ status: 'closed', due: at('2026-12-06T17:00') }), 'Closed · was due Sun 6 Dec');
  assert.equal(line({ due: at('2026-12-06T17:00'), allowLate: true }), 'Was due Sun 6 Dec · late work is accepted');
  assert.equal(line({ status: 'closed', due: null }), 'Closed');
  assert.equal(line({ due: null }), 'No due date');
});

test('one main button: what it says, where it goes, and why it is off', () => {
  const act = (o: Partial<LmsItem>, ready = all) => { const a = mainAction(item(o), can, NOW, ready); return a && [a.title, a.href, a.reason]; };
  assert.deepEqual(act({ id: 'a/1' }), ['Submit work', '/lms/submit/a%2F1', null]);
  assert.deepEqual(act({ status: 'submitted', submission: sent }), ['Submit again', '/lms/submit/a', null]);
  assert.equal(act({ status: 'submitted', submission: sent, due: NOW })![0], 'Submit again');
  assert.equal(act({ status: 'submitted', submission: sent, due: NOW - 1 }), null);
  assert.equal(act({ status: 'late', submission: sent, due: NOW - 1, allowLate: true }), null);
  assert.equal(act({ due: NOW - 1, allowLate: true })![1], '/lms/submit/a');
  assert.deepEqual(act({ status: 'closed' }), ['Submit work', null, 'Work can no longer be submitted.']);
  assert.deepEqual(act({ status: 'not-open' }), ['Submit work', null, 'You can submit when it opens.']);
  assert.deepEqual(act(quiz), ['Start quiz', '/lms/quiz/q', null]);
  assert.deepEqual(act({ ...quiz, status: 'in-progress' }), ['Continue quiz', '/lms/quiz/q', null]);
  assert.equal(act({ ...quiz, status: 'submitted' }), null);
  assert.deepEqual(act({ ...quiz, status: 'closed' }), ['Start quiz', null, 'This quiz can no longer be started.']);
  assert.deepEqual(act(slides), ['Open slides', '/lms/slides/s', null]);
  assert.equal(act({ type: 'notice', status: 'none' }), null);
  // A screen that does not exist yet, or a source that cannot do it, never gives a link.
  for (const i of [item(), quiz, slides, item({ status: 'submitted' })]) {
    const a = mainAction(i, can, NOW, none)!;
    assert.deepEqual([a.href, a.reason], [null, 'This is not available yet.']);
  }
  assert.equal(mainAction(item(), { ...can, submit: false }, NOW, all)!.href, null);
  assert.equal(itemHref(slides, all), '/lms/slides/s');
  assert.equal(itemHref(slides, none), '/lms/item/s');
  assert.equal(itemHref(quiz, all), '/lms/item/q');
});

test('`screens` says exactly which routes exist', () => {
  for (const [name, on] of Object.entries(screens)) {
    const file = new URL(`../src/app/lms/${name}/[id].tsx`, import.meta.url);
    assert.equal(on, existsSync(file), `${name}: set it in features/lms/screens.ts when the route is added`);
  }
});

test('the quiet line, file types and sizes', () => {
  assert.equal(detailsLine(item(), NOW, Z), '10 marks · Opened Wed 9 Dec · PDF or DOCX');
  assert.equal(detailsLine(item({ group: 'Group A', marks: 1, opens: null, fileTypes: ['pdf', 'docx', 'pptx'] }), NOW, Z), 'Group A · 1 mark · PDF, DOCX or PPTX');
  assert.equal(detailsLine(item({ marks: null, opens: NOW + 1, fileTypes: [] }), NOW, Z), '');
  assert.equal(typesText(['cpp']), 'CPP');
  assert.deepEqual([1, 184_320, 1_572_864].map(sizeText), ['1 KB', '180 KB', '1.5 MB']);
});

test('the topic of a deck', () => {
  assert.deepEqual(deckTitle('Week 14 slides: Arrays', 'Programming'), { top: 'Week 14 slides', topic: 'Arrays' });
  assert.deepEqual(deckTitle('Course outline', 'Programming'), { top: 'Course outline', topic: 'Programming' });
});

test('course filters', () => {
  const course = (o: Partial<LmsCourse>): LmsCourse => ({ id: 'c', view: 'learn', code: '', name: 'Programming', part: null, section: '', teacher: 'Teacher A',
    week: 14, weeks: 15, dueCount: 0, nextDue: null, students: null, ...o });
  const list = [course({ id: 'sun', nextDue: at('2026-12-14T00:00') }), course({ id: 'mon', nextDue: at('2026-12-14T00:01') }),
    course({ id: 'lab', part: 'Lab' }), course({ id: 'now', nextDue: NOW })];
  const ids = (f: 'all' | 'week' | 'labs', zone = Z) => filterCourses(list, f, NOW, zone).map((c) => c.id);
  assert.deepEqual(ids('all'), ['sun', 'mon', 'lab', 'now']);
  assert.deepEqual(ids('week'), ['sun', 'now'], '00:00 on Monday is still Sunday night');
  assert.deepEqual(ids('week', 'Europe/London'), ['sun', 'mon', 'now']);
  assert.deepEqual(ids('labs'), ['lab']);
  assert.deepEqual([list[2], list[0], course({ part: 'Theory' })].map(courseTitle), ['Programming · Lab', 'Programming', 'Programming']);
});

test('week summary', () => {
  const done = item({ status: 'submitted' });
  assert.equal(weekSummary([slides, slides, done]), '2 files · 1 task done');
  assert.equal(weekSummary([slides, done, item({ status: 'closed' })]), '1 file · 1 of 2 tasks done');
  assert.equal(weekSummary([item({ status: 'closed' })]), '1 task');
  assert.equal(weekSummary([]), '');
});

test('course page: every item once, open work from any week with this week, empty weeks hidden', () => {
  const week = (n: number, ...items: LmsItem[]): LmsWeek => ({ n, start: '', end: '', items: items.map((i) => ({ ...i, week: n })) });
  const closed = (id: string) => item({ id, status: 'closed' }), page = (id: string) => ({ ...slides, id });
  const weeks = [week(0, page('outline')), week(1), week(12, closed('old'), page('p12')), week(13, page('p13'), item({ id: 'open13', due: at('2026-12-11T09:00') })),
    week(14, item({ id: 'b', due: at('2026-12-15T09:00') }), item({ id: 'a' }), page('p14')), week(15, item({ id: 'next', status: 'not-open' }))];
  const s = courseSections(weeks, 14), ids = (items: LmsItem[]) => items.map((i) => i.id);
  assert.deepEqual(ids(s.current), ['p14', 'open13', 'a', 'b']);
  assert.deepEqual(ids(s.next), ['next']);
  assert.deepEqual(s.earlier.map((w) => [w.n, ids(w.items)]), [[13, ['p13']], [12, ['p12', 'old']]]);
  assert.deepEqual(ids(s.general), ['outline']);
  const shown = [...s.current, ...s.next, ...s.earlier.flatMap((w) => w.items), ...s.general];
  assert.equal(shown.length, weeks.flatMap((w) => w.items).length);
  assert.deepEqual(courseSections([], 14), { current: [], next: [], earlier: [], general: [] });
});
