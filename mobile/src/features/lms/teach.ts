// The rules and words of the teacher's pages (spec 031, Tasks 6 and 7). Pure: no React or React Native imports.
import { addDays, localParts } from '../planner/time.ts';
import { closedAfterDue, instant, notOpenYet } from './rules.ts';
import type { AttemptQuestion, LmsCourse, LmsDraft, LmsItem, Question } from './types.ts';
import { DEMO_MAX_BYTES, MAX_QUESTIONS, validateQuestion, type DraftErrors, type DraftField } from './validate.ts';
import { courseTitle, dueText, many, opensText, spoken } from './view.ts';

type DateTime = { date: string; time: string };
/** Dates are chosen in the study timezone and kept as a moment. */
export const toFields = (at: number | null, zone: string): DateTime | null => (at === null ? null : localParts(at, zone));
export const fromFields = (value: DateTime | null, zone: string): number | null => value && instant(value.date, value.time, zone);

export const TIME_LIMITS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180];

/** Opens now, due in 7 days at 23:59, 10 marks, PDF and DOCX. The class is left open, so it is never the wrong one by accident. */
export function newDraft({ id, type, week, now, zone }: Pick<LmsDraft, 'id' | 'type' | 'week'> & { now: number; zone: string }): LmsDraft {
  const quiz = type === 'quiz';
  return {
    id, type, courseId: '', week, title: '', note: '', attachment: null, opens: now, due: instant(addDays(localParts(now, zone).date, 7), '23:59', zone),
    marks: quiz ? null : 10, fileTypes: quiz ? [] : ['pdf', 'docx'], allowLate: false, notify: false, group: null,
    minutes: quiz ? 15 : null, questions: [], updatedAt: now,
  };
}

// The database refuses the character U+0000.
const tidy = (text: string) => text.replaceAll('\u0000', '').trim();
const tidyQuestion = (q: Question): Question =>
  ({ ...q, text: tidy(q.text), correct: tidy(q.correct), options: q.kind === 'choice' ? q.options.map(tidy) : [] });

/** The draft as it is checked and published: clean text, and a quiz is worth the marks of its questions.
 *  An opening time that has passed becomes the moment of publishing, because nobody could see it before. */
export function finalDraft(d: LmsDraft, now: number): LmsDraft {
  const opens = d.opens === null || d.opens <= now ? now : d.opens;
  const base = { ...d, title: tidy(d.title), note: tidy(d.note), opens };
  if (d.type !== 'quiz') return { ...base, questions: [], minutes: null, group: d.type === 'project' ? d.group : null };
  const questions = d.questions.map(tidyQuestion), marks = questions.reduce((n, q) => n + q.marks, 0);
  return { ...base, questions, marks: marks > 0 && marks <= 1000 ? marks : null, attachment: null, fileTypes: [], allowLate: false, group: null };
}

/** In the order of the page, so the first one is the first that the teacher sees. */
const ORDER: DraftField[] = ['title', 'courseId', 'group', 'note', 'due', 'minutes', 'opens', 'marks', 'fileTypes', 'questions'];
export const firstError = (errors: DraftErrors): DraftField | null => ORDER.find((f) => errors[f]) ?? null;

// ---- preview ----

/** What a student would see if this were published now. */
export function previewItem(draft: LmsDraft, now: number): LmsItem {
  const d = finalDraft(draft, now);
  return {
    id: d.id, courseId: d.courseId, week: d.week, type: d.type, title: d.title || 'No title yet', note: d.note, opens: d.opens, due: d.due,
    status: notOpenYet(d, now) ? 'not-open' : closedAfterDue(d, now) ? 'closed' : 'todo', published: 'draft', file: null,
    attachment: d.attachment, marks: d.marks, fileTypes: d.fileTypes, maxBytes: DEMO_MAX_BYTES, allowLate: d.allowLate, group: d.group,
    quiz: d.type === 'quiz' ? { minutes: d.minutes ?? 0, questions: d.questions.length } : null, submission: null,
  };
}
/** Without the answers. */
export const previewQuestions = (draft: LmsDraft): AttemptQuestion[] =>
  draft.questions.map(tidyQuestion).map(({ id, kind, text, options, marks }) => ({ id, kind, text, options, marks }));

// ---- questions ----

export const KINDS: { kind: Question['kind']; tab: string; name: string }[] = [
  { kind: 'choice', tab: 'Multiple choice', name: 'Multiple choice' }, { kind: 'truefalse', tab: 'True / false', name: 'True or false' },
  { kind: 'short', tab: 'Short', name: 'Short answer' },
];
/** What the question page holds. Every kind keeps its own answer while the page is open, so changing the kind loses nothing. */
export type QuestionForm = { kind: Question['kind']; text: string; options: string[]; pick: number; fact: string; short: string; marks: string };
export const newQuestion = (id: string): Question => ({ id, kind: 'choice', text: '', options: ['', ''], correct: '', marks: 1, reviewed: false });
export const questionForm = (q: Question): QuestionForm => ({
  kind: q.kind, text: q.text, options: q.kind === 'choice' ? q.options : ['', ''], pick: q.kind === 'choice' && q.correct ? q.options.indexOf(q.correct) : -1,
  fact: q.kind === 'truefalse' ? q.correct : '', short: q.kind === 'short' ? q.correct : '', marks: q.marks ? String(q.marks) : '',
});
export const fromForm = (id: string, f: QuestionForm, reviewed: boolean): Question => ({
  id, kind: f.kind, text: f.text, options: f.kind === 'choice' ? f.options : [], marks: wholeNumber(f.marks) ?? 0, reviewed,
  correct: f.kind === 'choice' ? f.options[f.pick] ?? '' : f.kind === 'truefalse' ? f.fact : f.short,
});
/** Taking an answer away keeps the mark on the same correct answer. */
export const withoutOption = (f: QuestionForm, at: number): QuestionForm =>
  ({ ...f, options: f.options.filter((_, i) => i !== at), pick: f.pick === at ? -1 : f.pick > at ? f.pick - 1 : f.pick });
export const isBlank = (q: Question): boolean => !q.text.trim() && !q.correct.trim() && q.options.every((o) => !o.trim());
/** Typed digits as a number. null when the field is empty. */
export function wholeNumber(text: string): number | null {
  const digits = text.replace(/\D/g, '').slice(0, 6);
  return digits ? Number(digits) : null;
}

export function moveQuestion(list: readonly Question[], id: string, by: 1 | -1): Question[] {
  const from = list.findIndex((q) => q.id === id), to = from + by, next = [...list];
  if (from < 0 || to < 0 || to >= list.length) return next;
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
/** Adds the sample questions that are not in the quiz yet. `problem` explains why nothing was added. `weeks` are the ones
 *  that have samples. */
export function addSamples(list: readonly Question[], samples: readonly Question[], week: number, weeks: readonly number[] = []): { questions: Question[]; problem: string } {
  const fresh = samples.filter((s) => !list.some((q) => q.id === s.id));
  const problem = !samples.length ? `There are no sample questions for week ${week}.${weeks.length ? ` Choose week ${weeks.join(' or ')}.` : ''}`
    : !fresh.length ? 'The sample questions are already in this quiz.'
      : list.length + fresh.length > MAX_QUESTIONS ? `A quiz can have up to ${MAX_QUESTIONS} questions.` : '';
  return { questions: problem ? [...list] : [...list, ...fresh], problem };
}
/** Why the questions cannot be published yet, or null. */
export function questionsReason(questions: readonly Question[]): string | null {
  if (!questions.length) return 'Add a question to publish';
  const broken = questions.findIndex((q) => validateQuestion(q) !== null), open = questions.findIndex((q) => !q.reviewed);
  return broken >= 0 ? `Finish question ${broken + 1} to publish` : open >= 0 ? `Review question ${open + 1} to publish` : null;
}
export function questionRow(q: Question, index: number): { title: string; detail: string; review: boolean; label: string } {
  const title = q.text.trim() || 'No question yet', kind = KINDS.find((k) => k.kind === q.kind)!.name;
  const detail = `${kind} · ${many(q.marks, 'mark')}`, review = !q.reviewed || validateQuestion(q) !== null;
  return { title, detail, review, label: `Question ${index + 1}. ${title} ${spoken(detail)}. ${review ? 'Review it.' : 'Edit it.'}` };
}

// ---- rows and lines ----

const when = (d: Pick<LmsItem, 'opens' | 'due'>, now: number, zone: string) =>
  (d.opens !== null && notOpenYet(d, now) ? opensText(d.opens, now, zone) : d.due === null ? 'No due date' : dueText(d.due, now, zone));
const line = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ');
const name = (course: LmsCourse | undefined) => course && courseTitle(course);
const STATUS = { draft: 'Draft', scheduled: 'Scheduled', live: 'Live', closed: 'Closed' } as const;

export type TeachRow = { title: string; detail: string; status: string; label: string };
function row(title: string, type: string, detail: string, status: string): TeachRow {
  const kind = title.toLowerCase().includes(type) ? '' : `, ${type}`;
  return { title, detail, status, label: `${title}${kind}, ${spoken(detail)}, ${status}.` };
}
export const publishedRow = (item: LmsItem, course: LmsCourse | undefined, now: number, zone: string): TeachRow =>
  row(item.title, item.type, line(name(course), when(item, now, zone)), STATUS[item.published]);
export const draftRow = (d: LmsDraft, course: LmsCourse | undefined): TeachRow =>
  row(d.title.trim() || `New ${d.type}`, d.type, name(course) ?? 'No class yet', STATUS.draft);

/** "Programming Fundamentals · Due Sat 19 Dec, 11:59 PM · 15 min" */
export const quizLine = (d: LmsDraft, course: LmsCourse | undefined, now: number, zone: string): string =>
  line(name(course), when(d, now, zone), d.minutes === null ? null : `${d.minutes} min`);
/** What was published, for the confirmation. */
export const publishedLines = (d: LmsDraft, course: LmsCourse | undefined, now: number, zone: string): string[] =>
  [d.title, line(name(course), d.type === 'quiz' ? `${many(d.questions.length, 'question')} · ${d.minutes} min` : d.group && `Only for ${d.group}`), when(d, now, zone)];
/** "Section A · CS-110 · 42 students" */
export const classDetail = (c: LmsCourse): string => line(c.section, c.code, c.students === null ? null : many(c.students, 'student'));
