// Pure validation for the LMS demo (spec 031). No React or React Native imports.
import type { FileKind, LmsDraft, Question } from './types.ts';

/** What the class server accepts for one item (backend migration 202612120001_lms_demo.sql). */
export const MAX_ITEM_BYTES = 32_768, MAX_QUESTIONS = 50, MAX_OPTIONS = 6;

export const MAX_FILES = 5;
export const DEMO_MAX_BYTES = 10 * 1024 * 1024;

const extOf = (name: string): string => {
  const i = name.lastIndexOf('.');
  return i < 0 ? '' : name.slice(i + 1).toLowerCase();
};
const kindOf = (name: string): string => {
  const e = extOf(name);
  return e === 'jpeg' ? 'jpg' : e;
};
const list = (kinds: readonly string[]): string => {
  const up = kinds.map((k) => k.toUpperCase());
  if (up.length <= 1) return up.join('');
  return `${up.slice(0, -1).join(', ')} and ${up[up.length - 1]}`;
};
const megabytes = (bytes: number): string => `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;

/** Returns a sentence describing the first problem, or null when the files are acceptable. */
export function validateFiles(
  files: readonly { name: string; size: number }[],
  item: { fileTypes: readonly FileKind[]; maxBytes: number },
): string | null {
  if (files.length < 1) return 'Add at least 1 file.';
  if (files.length > MAX_FILES) return `You can add up to ${MAX_FILES} files.`;
  const allowed: readonly string[] = item.fileTypes;
  for (const f of files) {
    if (allowed.length > 0 && !allowed.includes(kindOf(f.name))) return `Only ${list(allowed)} files are accepted.`;
    if (!(f.size > 0)) return `${f.name} is empty.`;
  }
  const total = files.reduce((n, f) => n + f.size, 0);
  if (total > item.maxBytes) return `The files are too large. The limit is ${megabytes(item.maxBytes)} in total.`;
  return null;
}

export type DraftField = 'title' | 'courseId' | 'note' | 'opens' | 'due' | 'marks' | 'fileTypes' | 'group' | 'minutes' | 'questions';
export type DraftErrors = Partial<Record<DraftField, string>>;

export type QuestionProblem = { field: 'text' | 'answers' | 'marks'; text: string };
/** The first problem of a question, and the field it belongs to. */
export function questionProblem(q: Question): QuestionProblem | null {
  const at = (field: QuestionProblem['field'], text: string): QuestionProblem => ({ field, text });
  const text = q.text.trim();
  if (text.length < 1) return at('text', 'Write the question.');
  if (text.length > 500) return at('text', 'The question can be up to 500 characters.');
  if (q.kind === 'choice') {
    const opts = q.options.map((o) => o.trim());
    if (opts.length < 2 || opts.length > MAX_OPTIONS) return at('answers', `Add 2 to ${MAX_OPTIONS} answers.`);
    if (opts.some((o) => o.length === 0)) return at('answers', 'Answers cannot be empty.');
    if (opts.some((o) => o.length > 500)) return at('answers', 'An answer can be up to 500 characters.');
    if (new Set(opts).size !== opts.length) return at('answers', 'Answers must be different.');
    if (!opts.includes(q.correct.trim())) return at('answers', 'Tap the correct answer.');
  } else if (q.kind === 'truefalse') {
    if (q.correct !== 'True' && q.correct !== 'False') return at('answers', 'Choose True or False.');
  } else if (!q.correct.trim()) return at('answers', 'Write the expected answer.');
  if (!Number.isInteger(q.marks) || q.marks < 1 || q.marks > 100) return at('marks', 'Marks must be a whole number from 1 to 100.');
  return null;
}
export const validateQuestion = (q: Question): string | null => questionProblem(q)?.text ?? null;

/** JSON as the database writes it, with a space after every comma and colon. Its size is what the limit counts. */
const databaseText = (v: unknown): string => (Array.isArray(v) ? `[${v.map(databaseText).join(', ')}]`
  : typeof v === 'object' && v !== null ? `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${databaseText(x)}`).join(', ')}}` : JSON.stringify(v));
/** The size of a draft as a published item in a class: no answers, and only whether there is a file. */
export function itemBytes(d: LmsDraft): number {
  const quiz = d.type === 'quiz' ? { minutes: d.minutes, questions: d.questions.map(({ id, kind, text, options, marks }) =>
    ({ id, kind, text, options: kind === 'choice' ? options : [], marks })) } : null;
  return new TextEncoder().encode(databaseText({
    id: d.id, courseId: d.courseId, week: d.week, type: d.type, title: d.title, note: d.note, opens: d.opens, due: d.due, marks: d.marks,
    fileTypes: d.fileTypes, allowLate: d.allowLate, group: d.group, hasFile: d.attachment !== null, quiz,
  })).length;
}

export function validateDraft(draft: LmsDraft, now: number): DraftErrors {
  const e: DraftErrors = {};
  const title = draft.title.trim();
  if (title.length < 1) e.title = 'Add a title.';
  else if (title.length > 160) e.title = 'The title can be up to 160 characters.';
  if (!draft.courseId) e.courseId = 'Choose a class.';
  if (draft.note.length > 5000) e.note = 'The instructions can be up to 5000 characters.';
  if (draft.due == null) e.due = 'Set a due date.';
  else if (!Number.isFinite(draft.due)) e.due = 'Set a due date.';
  else if (draft.opens != null && (!Number.isFinite(draft.opens) || draft.due <= draft.opens)) e.due = 'The due date must be after it opens.';
  else if (draft.due <= now) e.due = 'The due date must be in the future.';
  if (draft.marks != null && (!Number.isInteger(draft.marks) || draft.marks < 1 || draft.marks > 1000)) {
    e.marks = 'Marks must be a whole number from 1 to 1000.';
  }
  if ((draft.type === 'assignment' || draft.type === 'project') && draft.fileTypes.length < 1) {
    e.fileTypes = 'Choose at least one file type.';
  }
  // null means "Everyone"; only a blank name is invalid.
  if (draft.type === 'project' && draft.group !== null && draft.group.trim().length < 1) e.group = 'Choose a group or Everyone.';
  if (draft.type === 'quiz') {
    const m = draft.minutes;
    if (m == null || !Number.isInteger(m) || m < 1 || m > 180) e.minutes = 'The time limit must be 1 to 180 minutes.';
    const n = draft.questions.length;
    if (n < 1 || n > MAX_QUESTIONS) e.questions = `Add 1 to ${MAX_QUESTIONS} questions.`;
    else if (new Set(draft.questions.map((q) => q.id)).size !== n) e.questions = 'Every question needs its own id.';
    else if (draft.questions.some((q) => validateQuestion(q) !== null)) e.questions = 'Fix the questions marked with a problem.';
    else if (draft.questions.some((q) => !q.reviewed)) e.questions = 'Review every question before publishing.';
  }
  if (itemBytes(draft) > MAX_ITEM_BYTES) {
    if (draft.type === 'quiz') e.questions ??= 'This quiz is too large. Shorten or remove some questions.';
    else e.note ??= 'This is too large. Shorten the instructions.';
  }
  return e;
}

