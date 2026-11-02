import test from 'node:test';
import assert from 'node:assert/strict';
import { CLUB_CATEGORIES, categoryOf, clubCategories, mergeById, pollOptions, untilText, validateClub, validateEvent, validatePost } from '../src/features/clubs/model.ts';
import { classClashes, clashLabel, clock12 } from '../src/features/planner/clash.ts';
import { emptyAcademics } from '../src/features/courses/model.ts';
import { applyPlannerChange, emptyPlanner } from '../src/features/planner/model.ts';

test('every club category has a label, an event word and an icon', () => {
  assert.equal(clubCategories.length, 7);
  assert.equal(CLUB_CATEGORIES.coding.word, 'Hackathon');
  assert.equal(CLUB_CATEGORIES.music.word, 'Jam');
  assert.equal(categoryOf('cooking'), 'other');
  for (const c of clubCategories) assert.ok(CLUB_CATEGORIES[c].label && CLUB_CATEGORIES[c].icon);
});

test('club, event and post drafts are validated before saving', () => {
  assert.deepEqual(validateClub({ name: 'Code Crew', category: 'coding', description: '', rules: '' }), {});
  assert.ok(validateClub({ name: ' ', category: 'cooking', description: 'x'.repeat(161), rules: '' }).name);
  const now = Date.parse('2026-11-02T10:00:00Z');
  assert.deepEqual(validateEvent({ title: 'Jam', startsAt: now + 3600000, endsAt: now + 7200000, place: '', notes: '' }, now), {});
  assert.ok(validateEvent({ title: 'Jam', startsAt: now + 3600000, endsAt: now + 3600000, place: '', notes: '' }, now).endsAt);
  assert.ok(validateEvent({ title: 'Jam', startsAt: now, endsAt: now + 90000000, place: '', notes: '' }, now).endsAt);
  assert.ok(validateEvent({ title: 'Old', startsAt: now - 7200000, endsAt: now, place: '', notes: '' }, now).startsAt);
  assert.ok(validatePost({ title: 'Clip', caption: '', mediaKind: 'video', size: 1000, durationS: 75 }).media);
  assert.ok(validatePost({ title: 'Photo', caption: '', mediaKind: 'photo', size: 9000000 }).media);
  assert.deepEqual(validatePost({ title: 'Tip', caption: 'Golden hour', mediaKind: 'text' }), {});
  assert.deepEqual(pollOptions([' Sat ', 'Sun', '']), ['Sat', 'Sun']);
  assert.equal(pollOptions(['Only one']), null);
});

test('countdowns and merging keep the newest items first', () => {
  const now = 0;
  assert.equal(untilText(30 * 60000, now), 'in 30 min');
  assert.equal(untilText(3 * 3600000, now), 'in 3 hr');
  assert.equal(untilText(26 * 3600000, now), 'tomorrow');
  assert.equal(untilText(2 * 86400000, now), 'in 2 days');
  assert.equal(untilText(-1, now), 'now');
  const merged = mergeById([{ id: 'a', at: 1, v: 1 }, { id: 'b', at: 2, v: 1 }], [{ id: 'a', at: 1, v: 2 }, { id: 'c', at: 3, v: 1 }]);
  assert.deepEqual(merged.map(m => m.id), ['c', 'b', 'a']);
  assert.equal(merged.find(m => m.id === 'a')?.v, 2);
});

test('club events that overlap a class name the course and its start time', () => {
  const academics = { ...emptyAcademics('student'), periods: [{ id: 'fall', name: 'Fall 2026', start: '2026-09-01', end: '2026-12-31' }],
    courses: [{ id: 'ds', periodId: 'fall', name: 'Data Structures', code: 'CS201', credits: '3', color: '', archived: false }] };
  const zone = 'Asia/Karachi';
  // Data Structures, Mondays 17:00–18:30.
  const data = applyPlannerChange(emptyPlanner('student'), { kind: 'class', id: 's1', operation: 'o1', revision: 0, from: '2026-11-02',
    draft: { courseId: 'ds', periodId: 'fall', days: [1], start: '17:00', end: '18:30', timezone: zone, room: '', fold: '', cancelled: false, recurrence: 'weekly', until: '2026-12-31' } },
    academics, Date.parse('2026-11-01T00:00:00Z'));
  const at = (local: string) => Date.parse(local + '+05:00');
  const clash = classClashes(data, academics.courses, at('2026-11-09T18:00:00'), at('2026-11-09T19:30:00'), zone);
  assert.equal(clash.length, 1);
  assert.equal(clashLabel(clash, academics.courses, zone), 'Clashes with Data Structures (5:00 PM)');
  assert.equal(classClashes(data, academics.courses, at('2026-11-09T18:30:00'), at('2026-11-09T20:00:00'), zone).length, 0, 'touching the end is not a clash');
  assert.equal(classClashes(data, academics.courses, at('2026-11-10T17:00:00'), at('2026-11-10T18:00:00'), zone).length, 0, 'no class on Tuesday');
  const archived = academics.courses.map(c => ({ ...c, archived: true }));
  assert.equal(classClashes(data, archived, at('2026-11-09T18:00:00'), at('2026-11-09T19:00:00'), zone).length, 0, 'archived courses never clash');
  assert.equal(clock12('00:05'), '12:05 AM');
  assert.equal(clock12('13:30'), '1:30 PM');
});
