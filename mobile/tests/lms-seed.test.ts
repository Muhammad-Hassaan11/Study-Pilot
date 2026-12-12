import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentWeek, GROUPS, moveWeek, seed, START_WEEK, WEEKS } from '../src/features/lms/demo/seed.ts';
import { emptyDemo, resolveItem } from '../src/features/lms/demo/model.ts';
import { validateQuestion } from '../src/features/lms/validate.ts';
import { addDays, localParts, weekday } from '../src/features/planner/time.ts';

const DAY = 86_400_000;
// Every weekday, early and late, plus days next to clock changes and a year end.
const STARTS = [
  ...Array.from({ length: 7 }, (_, i) => Date.parse('2026-12-07T01:30:00Z') + i * DAY),
  Date.parse('2026-12-13T23:45:00Z'), Date.parse('2026-03-29T00:30:00Z'), Date.parse('2026-10-25T12:00:00Z'),
  Date.parse('2026-09-02T12:00:00Z'), Date.parse('2026-12-31T20:00:00Z'), Date.parse('2026-04-20T12:00:00Z'),
];
const ZONES = ['Asia/Karachi', 'UTC', 'Europe/London', 'America/Santiago', 'Africa/Cairo', 'Pacific/Kiritimati', 'Asia/Kathmandu'];
const each = (run: (s: ReturnType<typeof seed>, start: number, zone: string) => void) => {
  for (const zone of ZONES) for (const start of STARTS) run(seed(start, zone), start, zone);
};

test('ids are unique and every item belongs to a course and a week', () => {
  const s = seed(STARTS[0], 'Asia/Karachi');
  for (const ids of [s.items.map((i) => i.id), s.courses.map((c) => c.id), Object.values(s.questions).flat().map((q) => q.id)]) {
    assert.equal(new Set(ids).size, ids.length);
  }
  for (const i of s.items) {
    assert.ok(s.courses.some((c) => c.id === i.courseId), i.id);
    assert.ok(i.week >= 0 && i.week <= WEEKS, i.id);
  }
});

test('courses: 6 for students, 3 of them for teachers, with plain teacher labels', () => {
  const { courses } = seed(STARTS[0], 'UTC');
  assert.equal(courses.length, 6);
  assert.ok(courses.every((c) => c.views.includes('learn') && /^Teacher [A-D]$/.test(c.teacher)));
  assert.deepEqual(courses.filter((c) => c.views.includes('teach')).map((c) => c.id), ['cs110-t', 'cs110-l', 'it101']);
  assert.deepEqual(GROUPS, ['Group A', 'Group B', 'Group C']);
});

test('week 14 contains the start in every zone, and weeks run Monday to Sunday without gaps', () => {
  each((s, start, zone) => {
    assert.equal(s.weeks.length, 15);
    const today = localParts(start, zone).date, w = s.weeks[START_WEEK - 1];
    assert.equal(w.n, 14);
    assert.ok(w.start <= today && today <= w.end, `${zone} ${today}`);
    s.weeks.forEach((x, i) => {
      assert.equal(weekday(x.start), 1);
      assert.equal(x.end, addDays(x.start, 6));
      if (i) assert.equal(x.start, addDays(s.weeks[i - 1].end, 1));
    });
    assert.equal(currentWeek(start, start, zone), 14);
  });
});

test('every status is the planned one for every start day and zone', () => {
  each((s, start, zone) => {
    const status = (id: string) => resolveItem(emptyDemo('u', start), s.items.find((i) => i.id === id)!, start).status;
    const got = ['cs110-t-a1', 'cs110-l-a1', 'ph120-a1', 'se130-a1', 'it101-p1', 'cs110-t-q1', 'ph120-q1'].map(status);
    assert.deepEqual(got, ['submitted', 'todo', 'closed', 'not-open', 'todo', 'todo', 'not-open'], `${zone} ${new Date(start).toISOString()}`);
    for (const i of s.items) if (i.due !== null) assert.ok(i.opens !== null && i.opens < i.due, i.id);
  });
});

test('the 00:00 item is at midnight, and earlier work is filed under the week it opened, in every zone', () => {
  each((s, start, zone) => {
    const lab = s.items.find((i) => i.id === 'cs110-l-a1')!, time = localParts(lab.due!, zone).time;
    assert.ok(time === '00:00' || (time === '01:00' && localParts(lab.due! - 1, zone).time === '23:59'), `${zone} ${time}`); // 01:00 where a clock change skips midnight
    for (const id of ['cs110-t-a1', 'ph120-a1']) {
      const i = s.items.find((x) => x.id === id)!, opened = localParts(i.opens!, zone).date, w = s.weeks[i.week - 1];
      assert.ok(w.start <= opened && opened <= w.end, `${id} ${zone} ${new Date(start).toISOString()}`);
    }
  });
  // Santiago skips midnight on 2026-09-06, four days after this start.
  const due = seed(Date.parse('2026-09-02T12:00:00Z'), 'America/Santiago').items.find((i) => i.id === 'cs110-l-a1')!.due!;
  assert.equal(localParts(due, 'America/Santiago').time, '01:00');
});

test('content: 4 assignments, 1 project, 2 quizzes, a 00:00 due time and week 14 items in every course', () => {
  const zone = 'Asia/Karachi', s = seed(STARTS[0], zone), count = (t: string) => s.items.filter((i) => i.type === t).length;
  assert.deepEqual([count('assignment'), count('project'), count('quiz')], [4, 1, 2]);
  assert.ok(s.items.some((i) => i.due !== null && localParts(i.due, zone).time === '00:00'));
  for (const c of s.courses) {
    assert.ok(s.items.some((i) => i.courseId === c.id && i.week === 14), c.id);
    for (const type of ['material', 'notice']) assert.ok(s.items.some((i) => i.courseId === c.id && i.week === 0 && i.type === type), c.id);
  }
  const decks = s.items.filter((i) => i.file && i.week > 0);
  assert.ok(decks.length >= 6);
  for (const d of decks) {
    const { pages } = d.file!, has = (word: string) => pages.some((p) => p.title.toLowerCase().includes(word));
    assert.ok(pages.length >= 7 && pages.length <= 8 && pages.every((p) => p.title && p.lines.length), d.id);
    assert.equal(pages[0].title, d.title.split(': ')[1], 'the first page names the topic');
    for (const word of ['mistake', 'question', 'summary']) assert.ok(has(word), `${d.id} ${word}`);
    for (const line of pages.flatMap((p) => p.code ?? [])) assert.ok(line.length <= 30, `${d.id} too wide for a phone: ${line}`);
  }
});

test('quiz banks match their items and are valid; one quiz has all three types', () => {
  const s = seed(STARTS[0], 'UTC');
  for (const i of s.items.filter((x) => x.type === 'quiz')) {
    assert.equal(s.questions[i.id].length, i.quiz!.questions);
    for (const q of s.questions[i.id]) assert.equal(validateQuestion(q), null, q.id);
  }
  assert.ok(Object.values(s.questions).some((b) => new Set(b.map((q) => q.kind)).size === 3));
});

test('week numbers follow a moved start and stay inside the term', () => {
  const start = Date.parse('2026-12-09T09:00:00Z');
  assert.equal(currentWeek(start, start + 7 * DAY, 'UTC'), 15);
  assert.equal(currentWeek(start, start + 70 * DAY, 'UTC'), 15);
  assert.equal(moveWeek(14, start, start + 7 * DAY, 'UTC'), 13);
  assert.equal(moveWeek(0, start, start + 7 * DAY, 'UTC'), 0);
  assert.equal(moveWeek(2, start, start + 70 * DAY, 'UTC'), 1);
});
