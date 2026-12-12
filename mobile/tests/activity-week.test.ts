import assert from 'node:assert/strict';
import test from 'node:test';
import { week, type Session } from '../src/features/activities/model.ts';

const on = (day: number, meters: number) => ({ start: +new Date(2026, 11, day, 9), meters }) as Session;
test('a week can start on Monday: Sunday belongs to the week that ends', () => {
  const saved = [on(6, 9000), on(7, 3200), on(13, 4000), on(14, 1000)], sunday = new Date(2026, 11, 13, 20);
  const monday = week(saved, sunday, 1);
  assert.deepEqual([monday.total, monday.count, monday.days[1], monday.days[0]], [7200, 2, 3200, 4000]);
  assert.equal(week(saved, new Date(2026, 11, 14, 8), 1).total, 1000);
  assert.equal(week(saved, sunday).total, 5000); // the old Sunday start, still used elsewhere
});
