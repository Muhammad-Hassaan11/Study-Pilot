// Types and the source interface for the LMS demo (spec 031). Pure: no React or React Native imports.

export type LmsView = 'learn' | 'teach';
export type LmsItemType = 'material' | 'link' | 'notice' | 'assignment' | 'project' | 'quiz';
export type LmsWorkStatus = 'none' | 'not-open' | 'todo' | 'in-progress' | 'submitted' | 'late' | 'closed';
export type LmsPublishStatus = 'draft' | 'scheduled' | 'live' | 'closed';
export type FileKind = 'pdf' | 'docx' | 'pptx' | 'jpg' | 'png' | 'zip' | 'cpp';
export type Picked = { uri: string; name: string; size: number };
/** `code` is a program or a formula, shown in a monospaced block after `lines`; `after` follows it. */
export type SlidePage = { title: string; lines: string[]; code?: string[]; after?: string[] };
export type LmsFile = { id: string; name: string; pages: SlidePage[]; downloaded: boolean };
export type LmsCourse = { id: string; view: LmsView; code: string; name: string; part: 'Theory' | 'Lab' | null;
  section: string; teacher: string; week: number; weeks: number; dueCount: number; nextDue: number | null; students: number | null };
export type LmsItem = { id: string; courseId: string; week: number; type: LmsItemType; title: string; note: string;
  opens: number | null; due: number | null; status: LmsWorkStatus; published: LmsPublishStatus;
  file: LmsFile | null; attachment: Picked | null; marks: number | null; fileTypes: FileKind[]; maxBytes: number;
  allowLate: boolean; group: string | null; quiz: { minutes: number; questions: number } | null;
  submission: { at: number; files: { name: string; size: number }[] } | null };
export type LmsWeek = { n: number; start: string; end: string; items: LmsItem[] };
export type Question = { id: string; kind: 'choice' | 'truefalse' | 'short'; text: string; options: string[];
  correct: string; marks: number; reviewed: boolean };
export type AttemptQuestion = Omit<Question, 'correct' | 'reviewed'>;
export type Attempt = { id: string; itemId: string; startedAt: number; endsAt: number; answers: Record<string, string>;
  finishedAt: number | null; questions: AttemptQuestion[] };
export type LmsDraft = { id: string; type: 'assignment' | 'project' | 'quiz'; courseId: string; week: number; title: string;
  note: string; attachment: Picked | null; opens: number | null; due: number | null; marks: number | null; fileTypes: FileKind[];
  allowLate: boolean; notify: boolean; group: string | null; minutes: number | null; questions: Question[]; updatedAt: number };

/** `fresh`: items a student has not opened yet. `waiting`: items a teacher published that wait for a connection.
 *  `ended`: the joined class is over. `problem`: a sentence to show, or null. The code has 6 digits and no space. */
export type LmsClassState = { code: string | null; fresh: number; waiting: number; ended: boolean; problem: string | null };
/** Whether a published item reached the class. `reason` only when it failed. */
export type LmsDelivery = { state: 'sent' | 'sending' | 'waiting' | 'failed'; reason: string | null };
/** Teacher and student on different phones (spec 031, Task 9). Errors carry a sentence to show. */
export interface LmsClassroom {
  state(): Promise<LmsClassState>;
  delivery(itemId: string): Promise<LmsDelivery>;
  join(code: string): Promise<void>;        // one class at a time: joining another one leaves the first
  leave(): Promise<void>;                   // also removes the student's work on its items
  seen(itemId: string): Promise<void>;
  refresh(): Promise<void>;                 // pull to refresh
}

export interface LmsSource {
  readonly id: string;
  readonly badge: string | null;   // 'Demo data'; not null means: show the demo menu on the home page
  readonly place: string;          // 'Demo University'
  readonly sentLine: string;       // 'Submitted in the demo. Nothing was sent to a real LMS.'
  readonly publishedLine: string;  // 'Published in the demo. Students with your class code can see it.'
  readonly reminderLine: string;   // 'Not scheduled in the demo.'
  readonly suggestLine: string;    // see Task 7
  readonly views: readonly LmsView[];
  readonly can: { files: boolean; submit: boolean; quiz: boolean; create: boolean };
  readonly classroom: LmsClassroom;
  subscribe(listener: () => void): () => void;
  courses(view: LmsView): Promise<LmsCourse[]>;
  course(id: string, view: LmsView): Promise<{ course: LmsCourse; weeks: LmsWeek[] }>;
  item(id: string, view: LmsView): Promise<LmsItem>;
  download(itemId: string): Promise<void>;
  removeDownload(itemId: string): Promise<void>;
  pdf(itemId: string): Promise<string>;                        // a temporary file to share; the source clears it later
  submit(itemId: string, files: Picked[], operation: string): Promise<void>;
  startAttempt(itemId: string): Promise<Attempt>;              // returns the open attempt if there is one
  attempt(itemId: string): Promise<Attempt | null>;
  saveAnswers(attemptId: string, answers: Record<string, string>): Promise<void>;
  finishAttempt(attemptId: string): Promise<void>;
  recent(): Promise<LmsItem[]>;                                // published items, newest first
  drafts(): Promise<LmsDraft[]>;
  saveDraft(draft: LmsDraft): Promise<void>;
  deleteDraft(id: string): Promise<void>;
  publish(draft: LmsDraft, operation: string): Promise<LmsItem>;
  groups(courseId: string): Promise<string[]>;
  suggestQuestions(courseId: string, week: number): Promise<Question[]>;
}
