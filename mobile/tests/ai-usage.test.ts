import test from 'node:test';
import assert from 'node:assert/strict';
import { aiUsageKey, defaultAiUsage, parseAiUsage } from '../src/features/ai/usage-preferences.ts';

test('defaults: journal off, everything else on', () => {
  assert.deepEqual(defaultAiUsage(), { classes: true, hisaab: true, wellness: true, career: true, journal: false });
  assert.deepEqual(parseAiUsage(null), defaultAiUsage());
});
test('stored values override defaults, missing keys and unknown keys handled', () => {
  const v = parseAiUsage(JSON.stringify({ classes: false, journal: true, extra: true }));
  assert.deepEqual(v, { classes: false, hisaab: true, wellness: true, career: true, journal: true });
  assert.equal('extra' in v, false);
});
test('corrupt or wrong-shaped storage falls back to defaults', () => {
  for (const raw of ['{bad', '[]', '7', 'null', '"x"', '']) assert.deepEqual(parseAiUsage(raw), defaultAiUsage());
  assert.deepEqual(parseAiUsage(JSON.stringify({ classes: 'no', journal: 1 })), defaultAiUsage());
});
test('storage key is per owner', () => {
  assert.equal(aiUsageKey('u1'), 'kaivo.ai-usage.v1.u1');
  assert.notEqual(aiUsageKey('a'), aiUsageKey('b'));
});
test('nextAiUsage never produces a value before load', async () => {
  const { nextAiUsage } = await import('../src/features/ai/usage-preferences.ts');
  assert.equal(nextAiUsage(null, 'journal', true), null);
  const base = defaultAiUsage();
  assert.deepEqual(nextAiUsage(base, 'journal', true), { ...base, journal: true });
  assert.equal(base.journal, false);
});
