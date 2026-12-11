import test from 'node:test';
import assert from 'node:assert/strict';
import { checkProfile, dailyTarget, estimateMeal } from '../src/features/wellness/calories.ts';
import { parseWorkoutReminder, workoutReminders } from '../src/features/wellness/reminders.ts';
import { localParts } from '../src/features/planner/time.ts';

test('calorie target follows Mifflin–St Jeor and its limits', () => {
  // 22 / male / 175 / 70: BMR = 700 + 1093.75 - 110 + 5 = 1688.75; × 1.55 = 2617.6; lose → 2117.6 → 2120.
  assert.deepEqual(dailyTarget({ age: 22, sex: 'male', heightCm: 175, weightKg: 70, activity: 'moderate', goal: 'lose' }), { bmr: 1689, maintain: 2620, target: 2120 });
  assert.equal(dailyTarget({ age: 15, sex: 'female', heightCm: 160, weightKg: 50, activity: 'low', goal: 'keep' }), null, 'no target under 16');
  assert.equal(dailyTarget({ age: 60, sex: 'female', heightCm: 150, weightKg: 45, activity: 'low', goal: 'lose' })?.target, 1200, 'floor');
  assert.match(checkProfile({ age: 22, sex: 'male', heightCm: 20, weightKg: 70, activity: 'low', goal: 'keep' }) ?? '', /height/);
});

test('offline meal estimate', () => {
  const m = estimateMeal('2 roti, daal aur 1 chai');
  assert.deepEqual(m.items.map(i => [i.name, i.kcal]), [['Roti', 240], ['Daal', 180], ['Chai', 90]]);
  assert.equal(m.total, 510);
  assert.equal(estimateMeal('daal chawal').items[0].kcal, 400, 'longest match wins');
  assert.deepEqual(estimateMeal('2 roti, unicorn steak').unknown, ['unicorn steak']);
});

test('workout reminders: Mon/Wed/Fri 06:00 over 14 days in Asia/Karachi', () => {
  const zone = 'Asia/Karachi';
  const now = Date.parse('2026-11-17T00:00:00Z'); // Tue 05:00 local
  const list = workoutReminders('u', { on: true, time: '06:00', days: [1, 3, 5] }, now, zone);
  assert.deepEqual(list.map(x => x.id.slice(10)), ['2026-11-18', '2026-11-20', '2026-11-23', '2026-11-25', '2026-11-27', '2026-11-30']);
  assert.ok(list.every(x => localParts(x.at, zone).time === '06:00' && x.title === 'Workout time'));
  assert.deepEqual(workoutReminders('u', { on: false, time: '06:00', days: [1] }, now, zone), []);
  assert.deepEqual(parseWorkoutReminder({ on: true, time: '99:00', days: [9] }), { on: true, time: '18:00', days: [1, 3, 5], title: undefined });
});
