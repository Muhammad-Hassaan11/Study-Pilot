import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampDay, dateSentence, dateTimeSentence, daysInMonth, lastDay, lastMonth, limitDate, formatDate, formatTime, minuteOptions, parseDate, parseTime, timeSentence, yearOptions } from '../src/components/date-time.ts';

test('days in a month follow leap years', () => {
  assert.deepEqual([1, 2, 4, 6, 9, 11, 12].map(m => daysInMonth(2026, m)), [31, 28, 30, 30, 30, 30, 31]);
  assert.deepEqual([2024, 2000, 1900, 2100].map(y => daysInMonth(y, 2)), [29, 29, 28, 28]);
});
test('a day that no longer exists moves to the last day of the month', () => {
  const change = (value: string, part: object) => formatDate(clampDay({ ...parseDate(value)!, ...part }));
  assert.equal(change('2026-01-31', { month: 2 }), '2026-02-28');
  assert.equal(change('2028-01-31', { month: 2 }), '2028-02-29');
  assert.equal(change('2028-02-29', { year: 2027 }), '2027-02-28');
  assert.equal(change('2026-03-31', { month: 4 }), '2026-04-30');
  assert.equal(change('2026-03-15', { month: 2 }), '2026-02-15');
});
test('dates keep the YYYY-MM-DD format and impossible dates are refused', () => {
  for (const d of ['2026-12-20', '2028-02-29', '0999-01-05']) assert.equal(formatDate(parseDate(d)!), d);
  for (const d of ['', '2026-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '2026-1-1', 'soon']) assert.equal(parseDate(d), null);
});
test('years run from last year to five ahead, can be widened, and keep a stored year', () => {
  assert.deepEqual(yearOptions(2026, 2026), [2025, 2026, 2027, 2028, 2029, 2030, 2031]);
  assert.deepEqual(yearOptions(2026, 2026, { back: 2, ahead: 0 }), [2024, 2025, 2026]);
  assert.deepEqual(yearOptions(2026, 2019, { ahead: 1 }), [2019, 2025, 2026, 2027]);
});
test('every minute of the day survives the 12-hour dropdowns', () => {
  for (let m = 0; m < 1440; m++) {
    const value = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    assert.equal(formatTime(parseTime(value)!), value);
  }
  assert.deepEqual(parseTime('00:00'), { hour: 12, minute: 0, period: 'AM' });
  assert.deepEqual(parseTime('12:00'), { hour: 12, minute: 0, period: 'PM' });
  assert.deepEqual(parseTime('23:59'), { hour: 11, minute: 59, period: 'PM' });
  for (const t of ['', '24:00', '9:00', '12:60', '10:00:00']) assert.equal(parseTime(t), null);
});
test('minutes are every five plus 59, and another stored minute is kept', () => {
  assert.deepEqual(minuteOptions(0), [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 59]);
  assert.equal(minuteOptions(59).length, 13);
  assert.deepEqual(minuteOptions(17).slice(3, 6), [15, 17, 20]);
});
test('a plain sentence confirms the choice', () => {
  const today = parseDate('2026-12-12')!, say = (d: string) => dateSentence(parseDate(d)!, today);
  assert.equal(say('2026-12-20'), 'Sunday, 8 days from now');
  assert.equal(say('2026-12-12'), 'Saturday, today');
  assert.equal(say('2026-12-13'), 'Sunday, tomorrow');
  assert.equal(say('2026-12-11'), 'Friday, yesterday');
  assert.equal(say('2025-12-12'), 'Friday, 365 days ago');
  const at = (t: string) => timeSentence(parseTime(t)!);
  assert.equal(at('00:00'), 'Midnight, the start of the day');
  assert.equal(at('12:00'), 'Noon, the middle of the day');
  assert.equal(at('23:59'), '11:59 at night');
  assert.equal(at('00:30'), '12:30 just after midnight');
  assert.equal(at('09:05'), '9:05 in the morning');
  assert.equal(at('17:00'), '5:00 in the evening');
});
test('a latest day limits the months, the days and the result', () => {
  const max = parseDate('2026-12-12')!, limit = (d: string, part: object = {}) => formatDate(limitDate({ ...parseDate(d)!, ...part }, max));
  assert.deepEqual([lastMonth(2026, max), lastMonth(2025, max), lastMonth(2026)], [12, 12, 12]);
  assert.equal(lastMonth(2026, parseDate('2026-03-05')), 3);
  assert.deepEqual([lastDay(2026, 12, max), lastDay(2026, 11, max), lastDay(2025, 12, max), lastDay(2026, 12)], [12, 30, 31, 31]);
  assert.equal(limit('2025-12-25', { year: 2026 }), '2026-12-12');
  assert.equal(limit('2026-10-31', { month: 11 }), '2026-11-30');
  assert.equal(limit('2026-12-12'), '2026-12-12');
});
test('one sentence confirms a date and time, and midnight belongs to the night before', () => {
  const today = parseDate('2026-12-12')!, say = (d: string, t: string) => dateTimeSentence(parseDate(d)!, parseTime(t)!, today);
  assert.equal(say('2026-12-20', '23:59'), 'Sunday night, 8 days from now');
  assert.equal(say('2026-12-21', '00:00'), 'Sunday night, 8 days from now');
  assert.equal(say('2026-12-21', '00:01'), 'Monday early morning, 9 days from now');
  assert.equal(say('2026-12-12', '23:59'), 'Saturday night, today');
  assert.equal(say('2026-12-13', '00:00'), 'Saturday night, today');
  assert.equal(say('2027-01-01', '00:00'), 'Thursday night, 19 days from now');
  assert.equal(say('2026-12-13', '09:00'), 'Sunday morning, tomorrow');
  assert.equal(say('2026-12-13', '12:00'), 'Sunday afternoon, tomorrow');
  assert.equal(say('2026-12-11', '17:00'), 'Friday evening, yesterday');
});
