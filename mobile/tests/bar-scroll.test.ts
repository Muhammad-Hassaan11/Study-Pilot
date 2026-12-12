import assert from 'node:assert/strict';
import test from 'node:test';
import { barNext, barStart } from '../src/lib/bar-scroll.ts';

const run = (ys: number[], max = 1000) => ys.reduce((s, y) => barNext(s, y, max), barStart);

test('the bar leaves on the way down and returns on the way up', () => {
  assert.equal(run([0, 10, 60, 200]).hidden, true);
  assert.equal(run([0, 60, 200, 190]).hidden, true);
  assert.equal(run([0, 60, 200, 180]).hidden, false);
});
test('small slow steps count together', () => {
  assert.equal(run([0, 30, 36, 42, 48, 60]).hidden, true);
  assert.equal(run([0, 300, 295, 290, 285, 280]).hidden, false);
});
test('the top of the page and a page that hardly scrolls always show it', () => {
  assert.equal(run([0, 300, 5]).hidden, false);
  assert.equal(run([0, 50, 90], 90).hidden, false);
});
test('the bounce at the end does not bring it back', () => {
  assert.equal(run([0, 500, 1000, 1060, 1000]).hidden, true);
});
