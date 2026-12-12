// Invented demo content, dated from one start time (spec 031). Pure: no React or React Native imports.
// People are plain labels ("Teacher A") on purpose: an invented name can still match a real teacher.
import { addDays, localParts, monday } from '../../planner/time.ts';
import type { LmsCourse, LmsItem, LmsView, Question } from '../types.ts';
import { instant } from '../rules.ts';
import { DEMO_GROUP } from './model.ts';
import { SLIDES } from './slides.ts';

export const WEEKS = 15;
export const START_WEEK = 14;
export const GROUPS = [DEMO_GROUP, 'Group B', 'Group C'];
const MAX_BYTES = 10 * 1024 * 1024;

export type SeedCourse = Pick<LmsCourse, 'id' | 'code' | 'name' | 'part' | 'section' | 'teacher'> & {
  students: number; views: readonly LmsView[]; outline: string[]; notice: [title: string, note: string];
};
export type Seed = {
  courses: SeedCourse[];
  weeks: { n: number; start: string; end: string }[];
  items: LmsItem[];
  questions: Record<string, Question[]>;
};

const both: readonly LmsView[] = ['learn', 'teach'], learn: readonly LmsView[] = ['learn'];
const COURSES: SeedCourse[] = [
  { id: 'cs110-t', code: 'CS-110', name: 'Programming Fundamentals', part: 'Theory', section: 'Section A', teacher: 'Teacher A', students: 42, views: both,
    outline: ['Variables, decisions and loops', 'Functions', 'Arrays and text', 'Files and a small final program'],
    notice: ['Revision class', 'The revision class covers functions and arrays. Bring your own questions.'] },
  { id: 'cs110-l', code: 'CS-110', name: 'Programming Fundamentals', part: 'Lab', section: 'Section A', teacher: 'Teacher A', students: 42, views: both,
    outline: ['One exercise every week', 'Work in pairs, hand in your own file', 'Keep every program you write'],
    notice: ['Bring your last program', 'This week starts from the program you wrote last week.'] },
  { id: 'ph120', code: 'PH-120', name: 'Applied Physics', part: null, section: 'Section A', teacher: 'Teacher B', students: 45, views: learn,
    outline: ['Motion and forces', 'Work and energy', 'Waves', 'Basic electricity'],
    notice: ['Calculators in class', 'Bring a simple calculator to every class.'] },
  { id: 'se130', code: 'SE-130', name: 'Software Engineering', part: null, section: 'Section A', teacher: 'Teacher C', students: 40, views: learn,
    outline: ['How software is planned', 'Requirements and design', 'Testing', 'Looking after finished software'],
    notice: ['Assignment 4 opens next week', 'It is about writing test cases. Read the week 14 slides first.'] },
  { id: 'mg105', code: 'MG-105', name: 'Principles of Management', part: null, section: 'Section A', teacher: 'Teacher D', students: 50, views: learn,
    outline: ['What managers do', 'Planning and organising', 'Leading people', 'Checking results'],
    notice: ['Class discussion', 'Think of one task you enjoyed and why. We will talk about it in class.'] },
  { id: 'it101', code: 'IT-101', name: 'Computing Essentials', part: null, section: 'Section A', teacher: 'Teacher B', students: 48, views: both,
    outline: ['Hardware and software', 'Documents and spreadsheets', 'Networks', 'Staying safe online'],
    notice: ['Project groups', 'Groups A, B and C are final. Talk to your group this week.'] },
];
const DECKS: [course: string, week: number, title: string][] = [
  ['cs110-t', 13, 'Functions'], ['cs110-t', 14, 'Arrays'], ['cs110-l', 13, 'Writing functions'], ['cs110-l', 14, 'Working with arrays'],
  ['ph120', 14, 'Work and energy'], ['se130', 14, 'Testing software'], ['mg105', 14, 'Motivation at work'],
  ['it101', 13, 'Computer networks'], ['it101', 14, 'Staying safe online'],
];

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
/** Whole Monday-based weeks from one instant to another, in a zone. */
export const weeksBetween = (from: number, to: number, zone: string): number =>
  daysBetween(monday(localParts(from, zone).date), monday(localParts(to, zone).date)) / 7;
const inTerm = (week: number) => Math.min(WEEKS, Math.max(1, week));
/** The current week: 14 in the week the demo started, then 15. */
export const currentWeek = (startedAt: number, now: number, zone: string): number =>
  inTerm(START_WEEK + weeksBetween(startedAt, now, zone));
/** Where a week number belongs after the start moved. The real dates stay the same; General (0) never moves. */
export const moveWeek = (week: number, from: number, to: number, zone: string): number =>
  week === 0 ? 0 : inTerm(week - weeksBetween(from, to, zone));

export function seed(startedAt: number, zone: string): Seed {
  const today = localParts(startedAt, zone).date, thisMonday = monday(today), nextMonday = addDays(thisMonday, 7);
  const at = (days: number, time: string) => instant(addDays(today, days), time, zone);
  // Work that is already open must have opened before the start, also when the demo starts early on a Monday.
  const early = instant(thisMonday, '08:00', zone);
  const opened = early <= startedAt ? early : instant(addDays(thisMonday, -3), '15:00', zone);

  const weekOf = (days: number) => START_WEEK + daysBetween(thisMonday, monday(addDays(today, days))) / 7;

  const item = (o: Pick<LmsItem, 'id' | 'courseId' | 'week' | 'type' | 'title'> & Partial<LmsItem>): LmsItem => ({
    note: '', opens: null, due: null, status: 'todo', published: 'live', file: null, attachment: null, marks: null, fileTypes: [],
    maxBytes: MAX_BYTES, allowLate: false, group: null, quiz: null, submission: null, ...o,
  });

  const general = COURSES.flatMap((c) => [
    item({ id: `${c.id}-outline`, courseId: c.id, week: 0, type: 'material', title: 'Course outline',
      file: { id: `${c.id}-outline-file`, name: `${c.code} outline.pdf`, downloaded: false, pages: [{ title: c.name, lines: c.outline }] } }),
    item({ id: `${c.id}-notice`, courseId: c.id, week: 0, type: 'notice', title: c.notice[0], note: c.notice[1] }),
  ]);
  const slides = DECKS.map(([courseId, week, title]) => {
    const id = `${courseId}-w${week}`;
    return item({ id: `${id}-slides`, courseId, week, type: 'material', title: `Week ${week} slides: ${title}`,
      file: { id: `${id}-file`, name: `Week ${week} ${title}.pdf`, downloaded: false, pages: SLIDES[id] } });
  });
  const work = [
    item({ id: 'cs110-t-a1', courseId: 'cs110-t', week: weekOf(-12), type: 'assignment', title: 'Assignment 2: Loops', marks: 10, fileTypes: ['pdf', 'docx'],
      note: 'Solve the three loop problems from class. Show your working.', opens: at(-12, '09:00'), due: at(-4, '23:59'),
      submission: { at: at(-5, '18:20'), files: [{ name: 'Loops.pdf', size: 184_320 }] } }),
    // Due at exactly 00:00: shown as 11:59 PM of the day before.
    item({ id: 'cs110-l-a1', courseId: 'cs110-l', week: 14, type: 'assignment', title: 'Lab task 10: Temperatures', marks: 10, fileTypes: ['cpp', 'zip', 'pdf'],
      note: 'Hand in the program from this week\'s lab. Use your own test values.', opens: opened, due: at(4, '00:00') }),
    item({ id: 'ph120-a1', courseId: 'ph120', week: weekOf(-14), type: 'assignment', title: 'Assignment 3: Forces', marks: 10, fileTypes: ['pdf'],
      note: 'Answer questions 1 to 5. Draw a diagram for each one.', opens: at(-14, '09:00'), due: at(-6, '17:00') }),
    item({ id: 'se130-a1', courseId: 'se130', week: 15, type: 'assignment', title: 'Assignment 4: Test cases', marks: 20, fileTypes: ['pdf', 'docx'],
      note: 'Write ten test cases for a sign-up form.', opens: instant(nextMonday, '09:00', zone), due: instant(addDays(nextMonday, 7), '23:59', zone) }),
    item({ id: 'it101-p1', courseId: 'it101', week: 14, type: 'project', title: 'Group project: Safety guide', marks: 30, fileTypes: ['pdf', 'docx', 'pptx'],
      note: 'Make a two-page safety guide for new students. One person hands it in for the group.', opens: opened, due: at(6, '23:59'), group: DEMO_GROUP }),
    item({ id: 'cs110-t-q1', courseId: 'cs110-t', week: 14, type: 'quiz', title: 'Short quiz: Arrays', marks: 5,
      note: 'Read the week 14 slides first.', opens: opened, due: at(5, '17:00'), quiz: { minutes: 10, questions: 5 } }),
    item({ id: 'ph120-q1', courseId: 'ph120', week: 15, type: 'quiz', title: 'Short quiz: Energy', marks: 3,
      opens: instant(nextMonday, '10:00', zone), due: instant(addDays(nextMonday, 4), '17:00', zone), quiz: { minutes: 10, questions: 3 } }),
  ];
  const q = (id: string, kind: Question['kind'], text: string, correct: string, options: string[] = []): Question =>
    ({ id, kind, text, options, correct, marks: 1, reviewed: true });
  return {
    courses: COURSES,
    weeks: Array.from({ length: WEEKS }, (_, i) => {
      const start = addDays(thisMonday, (i + 1 - START_WEEK) * 7);
      return { n: i + 1, start, end: addDays(start, 6) };
    }),
    items: [...general, ...slides, ...work],
    questions: {
      'cs110-t-q1': [
        q('cs110-t-q1-1', 'choice', 'What is the index of the first value in an array?', '0', ['0', '1', '-1', 'It depends on the size']),
        q('cs110-t-q1-2', 'truefalse', 'An array can hold values of different types.', 'False'),
        q('cs110-t-q1-3', 'choice', 'An array has 8 values. What is the last index?', '7', ['6', '7', '8', '9']),
        q('cs110-t-q1-4', 'truefalse', 'A function can change the values of an array passed to it.', 'True'),
        q('cs110-t-q1-5', 'short', 'Which kind of statement do you use to visit every value in an array?', 'loop'),
      ],
      'ph120-q1': [
        q('ph120-q1-1', 'choice', 'What is the unit of work?', 'Joule', ['Newton', 'Joule', 'Watt', 'Pascal']),
        q('ph120-q1-2', 'truefalse', 'Twice the speed gives twice the kinetic energy.', 'False'),
        q('ph120-q1-3', 'short', 'What do we call the energy of a moving object?', 'kinetic energy'),
      ],
    },
  };
}
