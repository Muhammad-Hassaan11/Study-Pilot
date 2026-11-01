import test from 'node:test';
import assert from 'node:assert/strict';
import { entryKind, entryText, monthGrid, promptFor, readMinutes, shiftMonth } from '../src/features/journal/view.ts';

test('entries are study when linked to a course, wellness by tag, otherwise personal', () => {
  assert.equal(entryKind({ courseId: 'ds', tags: ['gym'] }), 'study');
  assert.equal(entryKind({ courseId: '', tags: ['friends', ' #Gym'] }), 'wellness');
  assert.equal(entryKind({ courseId: '', tags: [] }), 'personal');
});

test('reading time, daily prompt and month grid', () => {
  assert.equal(readMinutes(''), 1);
  assert.equal(readMinutes(Array(401).fill('word').join(' ')), 3);
  assert.equal(promptFor('2026-11-01'), promptFor('2026-11-01'));
  assert.notEqual(promptFor('2026-11-01'), promptFor('2026-11-02'));
  const grid = monthGrid('2026-11');
  assert.deepEqual(grid[0], ['', '', '', '', '', '', '2026-11-01']);
  assert.equal(grid.flat().filter(Boolean).length, 30);
  assert.ok(grid.every((week) => week.length === 7));
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
});

test('an entry exports as readable text with lists and checkboxes', () => {
  const body = '<!--studypilot-rich-v1--><h2>Plan</h2><ul><li>Gym &amp; run</li></ul><ol class="x-todo"><li><span class="x-todo-box" contenteditable="false"><input type="checkbox" checked=""></span>Read</li></ol>';
  const text = entryText({ title: 'Sunday', date: '2026-11-01', mood: 'good', body, tags: ['gym'] });
  assert.equal(text, 'Sunday\nSunday, 1 November 2026\nMood: Good\nTags: gym\n\nPlan\n• Gym & run\n[x] Read\n');
  assert.ok(entryText({ title: '', date: '2026-11-01', mood: '', body: 'plain words', tags: [] }).endsWith('\n\nplain words\n'));
});
