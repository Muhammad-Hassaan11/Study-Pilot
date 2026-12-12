import assert from 'node:assert/strict';
import test from 'node:test';
import { nextClassLine, shortName, spanText, subjectIcon, weekTable } from '../src/features/planner/week-table.ts';
import type { Occurrence } from '../src/features/planner/model.ts';

const dates = [7, 8, 9, 10, 11, 12, 13].map(d => `2026-12-${String(d).padStart(2, '0')}`);
const at = (date: string, time: string) => Date.parse(`${date}T${time}:00Z`);
const cls = (date: string, start: string, end: string, extra: Partial<Occurrence> = {}) => ({ id: `${date}${start}`, date, startAt: at(date, start), endAt: at(date, end), cancelled: false, issue: '', ...extra }) as Occurrence;
const table = (list: Occurrence[], zone = 'UTC') => weekTable(dates, d => list.filter(o => o.date === d), zone);

test('the table shows Monday to Friday, and a weekend day only when it has a class', () => {
  assert.equal(table([]).days.length, 5);
  assert.deepEqual(table([cls(dates[5], '09:00', '10:00')]).days, dates.slice(0, 6));
  assert.equal(table([cls(dates[6], '09:00', '10:00')]).days.at(-1), dates[6]);
  assert.equal(table([cls(dates[5], '09:00', '10:00', { cancelled: true })]).days.length, 5);
});
test('whole hours around the first and last class; places follow the real start and end', () => {
  const t = table([cls(dates[0], '08:30', '09:30'), cls(dates[3], '14:00', '15:30')]);
  assert.deepEqual([t.from, t.to], [480, 960]);
  assert.deepEqual(t.blocks.map(b => [b.day, b.start, b.end, b.lanes]), [[0, 510, 570, 1], [3, 840, 930, 1]]);
});
test('overlapping classes share the width, and a later class gets all of it again', () => {
  const t = table([cls(dates[1], '09:00', '11:00'), cls(dates[1], '09:30', '10:00'), cls(dates[1], '10:00', '11:00', { id: 'c' }), cls(dates[1], '11:00', '12:00')]);
  assert.deepEqual(t.blocks.map(b => [b.lane, b.lanes]), [[0, 2], [1, 2], [1, 2], [0, 1]]);
});
test('cancelled and broken classes stay out; a class past midnight ends at the end of the day', () => {
  assert.equal(table([cls(dates[0], '09:00', '10:00', { issue: 'x' }), cls(dates[0], '11:00', '12:00', { cancelled: true })]).blocks.length, 0);
  const late = { ...cls(dates[0], '23:00', '23:30'), endAt: at(dates[1], '00:30') };
  assert.deepEqual(table([late]).blocks.map(b => [b.start, b.end]), [[1380, 1440]]);
});
test('short names, subject icons and lengths', () => {
  assert.deepEqual(['English', 'Programming', 'Programming Fundamentals', 'Calculus II', 'Introduction to Management', 'Object-Oriented Programming', ' '].map(shortName), ['English', 'Prog', 'PF', 'Calc II', 'IM', 'OOP', 'Class']);
  assert.deepEqual(['Applied Physics', 'Computer Science', 'Calculus II', 'Technical Writing', 'Islamiat'].map(subjectIcon), ['flask', 'code', 'sigma', 'chat', 'book']);
  assert.deepEqual([25 * 60000, 60 * 60000, 135 * 60000, 1].map(spanText), ['25 min', '1 h', '2 h 15 min', '1 min']);
});
test('the line on a course tile', () => {
  const now = at(dates[3], '10:35'), line = (o?: Occurrence, has = true) => nextClassLine(o, has, now, 'UTC');
  assert.equal(line(cls(dates[3], '10:00', '11:00', { room: 'Lab 2' })), 'Now · Lab 2');
  assert.equal(line(cls(dates[3], '12:00', '13:00', { room: '110' })), 'Today 12:00 · 110');
  assert.equal(line(cls(dates[4], '08:30', '09:30', { room: '' })), 'Fri 08:30 · Room not added');
  assert.deepEqual([line(), line(undefined, false)], ['No class this week', 'Schedule not added']);
});
