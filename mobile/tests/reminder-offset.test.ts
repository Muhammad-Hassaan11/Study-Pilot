import test from 'node:test';
import assert from 'node:assert/strict';
import { offsetLabel } from '../src/features/rooms/reminder-offset.ts';
test('offsetLabel shows the smallest offset in natural units', () => {
  assert.equal(offsetLabel([]), 'Off');
  assert.equal(offsetLabel([1440, 180]), '3 hours before');
  assert.equal(offsetLabel([30, 1440]), '30 min before');
  assert.equal(offsetLabel([60]), '1 hour before');
  assert.equal(offsetLabel([1440]), '1 day before');
  assert.equal(offsetLabel([2880]), '2 days before');
  assert.equal(offsetLabel([90]), '90 min before');
});
