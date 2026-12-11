import test from 'node:test';
import assert from 'node:assert/strict';
import { moodKey, parseMood, scoreText, weeklyMood } from '../src/features/insights/mood.ts';
import { defaultSmart, nextSmart, parseSmart, smartKey } from '../src/features/smart/preferences.ts';

test('scores English and Roman Urdu words in [-1, 1]', () => {
  assert.equal(scoreText('I felt happy and calm'), 1);
  assert.equal(scoreText('Aaj bohat udaas aur thaka hua'), -1);
  assert.equal(scoreText('maza aaya but thoda tension tha'), 0);
  assert.equal(scoreText('Went to class, studied physics'), 0);
  assert.equal(scoreText(''), 0);
});
test('negation within 2 tokens flips, further away does not', () => {
  assert.equal(scoreText('not good'), -1);
  assert.equal(scoreText('not bad'), 1);
  assert.equal(scoreText('acha nahi laga'), -1);
  assert.equal(scoreText('nahi bura'), 1);
  assert.equal(scoreText('not really very good'), 1);
  assert.equal(scoreText("it wasn't a good day"), -1);
});
test('weekly aggregation: mean and count per Monday week, last 6 only', () => {
  const today = '2026-12-11'; // Friday; week starts 2026-12-07
  const w = weeklyMood([
    { date: '2026-12-08', text: 'happy' }, { date: '2026-12-09', text: 'sad' }, { date: '2026-12-10', text: 'good' },
    { date: '2026-11-30', text: 'bad' }, { date: '2026-12-02', text: 'terrible' },
    { date: '2026-11-03', text: 'happy' }, // week 2026-11-02 is 6 weeks back: kept
    { date: '2026-11-01', text: 'happy' }, { date: '2026-10-28', text: 'happy' }, // week 2026-10-26: outside the window
    { date: '2026-10-01', text: 'happy' }, // older than 6 weeks
    { date: '2026-12-20', text: 'happy' }, // future
  ], today);
  assert.deepEqual(w, [{ weekStart: '2026-11-30', mean: -1, count: 2 }, { weekStart: '2026-12-07', mean: 0.333, count: 3 }]);
  assert.deepEqual(weeklyMood([], today), []);
});
test('aggregates hold no text and parse defensively', () => {
  const w = weeklyMood([{ date: '2026-12-08', text: 'secret happy' }], '2026-12-11');
  assert.equal(JSON.stringify(w).includes('secret'), false);
  assert.deepEqual(parseMood('{bad'), []);
  assert.deepEqual(parseMood(JSON.stringify([{ weekStart: 'x', mean: 5, count: 2 }, { nope: 1 }])), [{ weekStart: 'x', mean: 1, count: 2 }]);
  assert.equal(moodKey('u1'), 'kaivo.mood.v1.u1');
});
test('smart settings defaults, parse and guard', () => {
  assert.deepEqual(defaultSmart(), { hisaab: true, effort: true, reminderTime: true, mood: false, photoScan: true, activity: false });
  assert.deepEqual(parseSmart(null), defaultSmart());
  for (const raw of ['{bad', '[]', '7', 'null', '']) assert.deepEqual(parseSmart(raw), defaultSmart());
  assert.deepEqual(parseSmart(JSON.stringify({ mood: true, hisaab: false, extra: 1, effort: 'no' })), { ...defaultSmart(), mood: true, hisaab: false });
  assert.equal(smartKey('u1'), 'kaivo.smart.v1.u1');
  assert.equal(nextSmart(null, 'mood', true), null);
  assert.equal(nextSmart(defaultSmart(), 'mood', true)?.mood, true);
});
test('a week with a single entry is never shown or stored', () => {
  assert.deepEqual(weeklyMood([{ date: '2026-12-08', text: 'happy' }], '2026-12-11'), []);
  assert.equal(weeklyMood([{ date: '2026-12-08', text: 'happy' }, { date: '2026-12-09', text: 'happy' }], '2026-12-11').length, 1);
});
test('window edge: week 6 back is the oldest slot', () => {
  const w = weeklyMood([{ date: '2026-11-02', text: 'happy' }, { date: '2026-11-08', text: 'happy' }, { date: '2026-10-26', text: 'happy' }, { date: '2026-10-27', text: 'happy' }], '2026-12-11');
  assert.deepEqual(w.map((x) => x.weekStart), ['2026-11-02']);
});
test('study timezone: today decides the current week', () => {
  const e = [{ date: '2026-12-07', text: 'happy' }, { date: '2026-12-06', text: 'sad' }, { date: '2026-12-05', text: 'sad' }];
  // Sunday 6th is still the previous week; Monday 7th starts a new one that has a single entry.
  assert.deepEqual(weeklyMood(e, '2026-12-06'), [{ weekStart: '2026-11-30', mean: -1, count: 2 }]);
  assert.deepEqual(weeklyMood(e, '2026-12-07'), [{ weekStart: '2026-11-30', mean: -1, count: 2 }]);
});
test('negation stops at sentence ends and handles contractions', () => {
  assert.equal(scoreText('I did not. Good'), 1);
  assert.equal(scoreText("it isn't good"), -1);
  assert.equal(scoreText('never happy'), -1);
  assert.equal(scoreText("it wasn't bad"), 1);
  assert.equal(scoreText("'good'"), 1);
  assert.equal(scoreText('acha nahi bura'), -1);
  assert.equal(scoreText('bohat dukh aur khushi'), 0);
});
