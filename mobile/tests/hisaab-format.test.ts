import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, addMonths, clockLabel, reminderText, dueChip, formatRs, localDate, longDate, weekStart } from '../src/features/hisaab/format.ts';

test('rupees use comma thousands and no decimals', () => {
  assert.equal(formatRs(6840), 'Rs 6,840');
  assert.equal(formatRs(100000), 'Rs 100,000');
  assert.equal(formatRs(-250), 'Rs 250');
});

test('local dates follow the profile timezone at midnight', () => {
  // 18:59 UTC = 23:59 in Karachi; 19:00 UTC = 00:00 the next day.
  assert.equal(localDate('Asia/Karachi', Date.UTC(2026, 10, 18, 18, 59)), '2026-11-18');
  assert.equal(localDate('Asia/Karachi', Date.UTC(2026, 10, 18, 19, 0)), '2026-11-19');
  assert.equal(localDate('Not/AZone', Date.UTC(2026, 10, 18, 12)), '2026-11-18');
});

test('date maths', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2026-11-15', 2, 1), '2027-01-01');
  assert.equal(weekStart('2026-11-18'), '2026-11-16');
  assert.equal(weekStart('2026-11-22'), '2026-11-16');
  assert.equal(longDate('2026-11-18'), 'Wednesday, 18 November');
});

test('due chips', () => {
  const today = '2026-11-18';
  assert.deepEqual(dueChip('2026-11-18', today), { text: 'Due today', overdue: false });
  assert.deepEqual(dueChip('2026-11-19', today), { text: 'Due tomorrow', overdue: false });
  assert.deepEqual(dueChip('2026-11-20', today), { text: 'Due Fri', overdue: false });
  assert.deepEqual(dueChip('2026-11-28', today), { text: 'Due 28 Nov', overdue: false });
  assert.deepEqual(dueChip('2026-11-16', today), { text: 'Overdue 2 days', overdue: true });
  assert.deepEqual(dueChip('2026-11-17', today), { text: 'Overdue 1 day', overdue: true });
});

test('clock labels', () => {
  assert.equal(clockLabel('21:00'), '9:00 pm');
  assert.equal(clockLabel('00:30'), '12:30 am');
});

test('WhatsApp reminder text', () => {
  assert.equal(reminderText('Ali', 1000, 'canteen', '2026-11-12'), 'Hi Ali! Just a reminder about the Rs 1,000 for canteen from 12 Nov. Thanks!');
  assert.equal(reminderText('Sara', 50, '', '2026-11-12'), 'Hi Sara! Just a reminder about the Rs 50 from 12 Nov. Thanks!');
});
