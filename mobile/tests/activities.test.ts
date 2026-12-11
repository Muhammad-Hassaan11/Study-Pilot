import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  append,
  average,
  session,
  splits,
  week,
  records,
} from '../src/features/activities/model.ts';

test('GPS distance follows valid segments and excludes pauses, gaps and jumps', () => {
  let s = session('a', 'Run', 0);
  const point = (meters: number, time: number) => ({
    time,
    lat: 0,
    lon: meters / 111194.9266,
    accuracy: 3,
  });
  s = append(s, point(0, 0));
  s = append(s, point(20, 5000));
  assert.ok(Math.abs(s.meters - 20) < 0.001);
  assert.equal(s.seconds, 5);
  const paused = append({ ...s, state: 'paused' }, point(500, 90000));
  assert.equal(paused.meters, s.meters);
  s = append({ ...paused, state: 'recording', segment: 1 }, point(800, 100000));
  s = append(s, point(830, 105000));
  s = append(s, point(10000, 106000));
  s = append(s, point(835, 110000));
  assert.ok(Math.abs(s.meters - 50) < 0.001);
  assert.equal(s.seconds, 10);
  assert.deepEqual(
    s.points.map((p) => p.segment),
    [0, 0, 1, 1, 2],
  );
});
test('2.4 km fixture conserves split time and keeps manual entries out of pace records', () => {
  const start = +new Date(2026, 10, 22, 9);
  const s = session('a', 'Run', start);
  for (const [meters, seconds] of [
    [0, 0],
    [1000, 370],
    [2000, 750],
    [2400, 900],
  ]) {
    s.points.push({
      lat: 0,
      lon: 0,
      time: start + seconds * 1000,
      accuracy: 1,
      segment: 0,
      meters,
      seconds,
    });
  }
  s.seconds = 900;
  s.meters = 2400;
  s.state = 'saved';
  assert.equal(average(s), '6:15/km');
  assert.deepEqual(
    splits(s).map((p) => p.seconds),
    [370, 380, 150],
  );
  assert.equal(records([s])[0][1], '6:10/km');
  const manual = { ...s, source: 'manual' as const, points: [] };
  assert.equal(records([manual])[0][1], 'No full kilometre yet');
  const w = week([manual, { ...s, start: start - 86400000 }], new Date(start));
  assert.deepEqual(w.days, [2400, 0, 0, 0, 0, 0, 0]);
});
test('stationary fixes and a long signal gap add no moving time', () => {
  const stationary = {lat: 31.5, lon: 74.3, accuracy: 3};
  const initial = append(session('still', 'Walk', 0), {...stationary, time: 0});
  const resting = append(initial, {...stationary, time: 30000});
  const reacquired = append(resting, {...stationary, lat: 31.51, time: 90000});
  assert.equal(reacquired.meters, 0);
  assert.equal(reacquired.seconds, 0);
  assert.notEqual(reacquired.points[0].segment, reacquired.points.at(-1)?.segment);
});
