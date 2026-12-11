import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestCategory, parseCorrections, recordCorrection, serialiseCorrections, emptyCorrections, normaliseToken, type HistoryEntry } from '../src/features/hisaab/suggest.ts';
import { KEYWORDS, SUGGEST_EXTRA } from '../src/features/hisaab/keywords.ts';

const kw = Object.fromEntries(Object.keys(KEYWORDS).map(id => [id, [...KEYWORDS[id], ...(SUGGEST_EXTRA[id] ?? [])]]));
const cat = (t: string, a: number | null = null, h: HistoryEntry[] = [], c?: ReturnType<typeof emptyCorrections>) => suggestCategory(t, a, h, kw, c)?.category ?? null;

test('English and Roman Urdu keywords', () => {
  assert.equal(cat('Biryani'), 'canteen');
  assert.equal(cat('chai'), 'canteen');
  assert.equal(cat('chae with friends'), 'canteen');
  assert.equal(cat('khaana'), 'canteen');
  assert.equal(cat('khana'), 'canteen');
  assert.equal(cat('Rickshaw!'), 'transport');
  assert.equal(cat('careem to uni'), 'transport');
  assert.equal(cat('petrol'), 'transport');
  assert.equal(cat('photocopy notes'), 'books');
  assert.equal(cat('jazz package'), 'load');
  assert.equal(cat('semester fee'), 'fees');
});

test('Roman Urdu spelling variants meet at one token', () => {
  assert.equal(normaliseToken('chae'), normaliseToken('chai'));
  assert.equal(normaliseToken('chay'), normaliseToken('chai'));
  assert.equal(normaliseToken('khaana'), normaliseToken('khana'));
});

test('unknown or empty titles give nothing', () => {
  assert.equal(cat('zxqv'), null);
  assert.equal(cat('   '), null);
  assert.equal(cat('60'), null);
});

test('a history match beats a keyword match', () => {
  const history: HistoryEntry[] = [{ label: 'Chai', amount: 60, category: 'outings' }, { label: 'chai', amount: 50, category: 'outings' }];
  assert.equal(cat('chai', 60, history), 'outings');
  assert.equal(cat('chai', 60, []), 'canteen');
});

test('amount closeness weights history', () => {
  const history: HistoryEntry[] = [{ label: 'Grocery', amount: 100, category: 'canteen' }, { label: 'Grocery', amount: 5000, category: 'other' }, { label: 'Grocery', amount: 4800, category: 'other' }, { label: 'Grocery', amount: 5200, category: 'other' }];
  assert.equal(cat('grocery', 5000, history), 'other');
  assert.equal(cat('grocery', 5000, history.slice(0, 2)), null);
  assert.equal(cat('grocery', 90, history.slice(0, 1)), 'canteen');
});

test('confidence below 0.6 returns null', () => {
  const history: HistoryEntry[] = [{ label: 'Gift', amount: 300, category: 'outings' }, { label: 'Gift', amount: 300, category: 'other' }];
  assert.equal(suggestCategory('gift', 300, history, {}), null);
  // a lone weak partial overlap is not enough
  assert.equal(suggestCategory('lab trip notes extra stuff', 10, [{ label: 'stuff things more words', amount: 10, category: 'other' }], {}), null);
});

test('corrections improve the next match and weaken older choices', () => {
  let c = emptyCorrections('u1');
  assert.equal(cat('zorbo', null, [], c), null);
  c = recordCorrection(c, 'zorbo', 'outings');
  assert.equal(cat('zorbo', null, [], c), 'outings');
  c = recordCorrection(recordCorrection(c, 'zorbo', 'books'), 'zorbo', 'books');
  assert.equal(cat('zorbo', null, [], c), 'books');
});

test('corrections parser: round trip, wrong owner, corrupt, bad values', () => {
  const c = recordCorrection(emptyCorrections('u1'), 'sharbat stall', 'canteen');
  assert.deepEqual(parseCorrections(serialiseCorrections(c), 'u1'), c);
  assert.deepEqual(parseCorrections(serialiseCorrections(c), 'u2'), emptyCorrections('u2'));
  assert.deepEqual(parseCorrections('{not json', 'u1'), emptyCorrections('u1'));
  assert.deepEqual(parseCorrections(null, 'u1'), emptyCorrections('u1'));
  assert.deepEqual(parseCorrections('[]', 'u1'), emptyCorrections('u1'));
  assert.deepEqual(parseCorrections(JSON.stringify({ version: 2, owner: 'u1', tokens: {} }), 'u1'), emptyCorrections('u1'));
  const dirty = parseCorrections(JSON.stringify({ version: 1, owner: 'u1', tokens: { a: { x: 3, y: -1, z: 'q' }, b: 5, c: [] } }), 'u1');
  assert.deepEqual(dirty.tokens, { a: { x: 3 } });
});

test('corrections store stays bounded', () => {
  let c = emptyCorrections('u1');
  for (let i = 0; i < 400; i++) c = recordCorrection(c, `word${i}x`, 'other');
  assert.ok(Object.keys(c.tokens).length <= 300);
});

test('1000 history entries suggest in under 50 ms', () => {
  const ids = ['canteen', 'transport', 'books', 'load', 'outings', 'fees', 'other'];
  const history: HistoryEntry[] = Array.from({ length: 1000 }, (_, i) => ({ label: `item${i % 37} thing${i % 11} chai`, amount: 10 + (i % 500), category: ids[i % 7] }));
  cat('chai paratha', 80, history); // warm up
  const start = performance.now();
  for (let i = 0; i < 5; i++) cat('item5 thing3 chai', 120, history);
  const each = (performance.now() - start) / 5;
  assert.ok(each < 50, `took ${each}ms`);
});

import { createCorrectionStore } from '../src/features/hisaab/suggest-queue.ts';
import { suggestKey } from '../src/features/hisaab/suggest.ts';

const memoryIo = (data: Record<string, string> = {}, delay = false) => ({
  data,
  read: async (_o: string, k: string) => { if (delay) await new Promise(r => setTimeout(r, 5)); return data[k] ?? null; },
  write: async (_o: string, k: string, v: string) => { if (delay) await new Promise(r => setTimeout(r, 1)); data[k] = v; },
});

test('queued writes never lose a quick second tap', async () => {
  const io = memoryIo({}, true), store = createCorrectionStore(io);
  await Promise.all([store.save('u1', 'chai', 'canteen'), store.save('u1', 'chai', 'canteen'), store.save('u1', 'bus', 'transport')]);
  const c = await store.load('u1');
  assert.equal(c.tokens.chai.canteen, 2);
  assert.equal(c.tokens.bus.transport, 1);
});

test('stores are per owner and a foreign or unreadable value is ignored then overwritten', async () => {
  const io = memoryIo({ [suggestKey('u1')]: '{"version":1,"owner":"u2","tokens":{"x":{"a":3}}}', [suggestKey('u2')]: 'plain not json' });
  const store = createCorrectionStore(io);
  assert.deepEqual((await store.load('u1')).tokens, {});
  assert.deepEqual((await store.load('u2')).tokens, {});
  await store.save('u2', 'chai', 'canteen');
  assert.equal((await store.load('u2')).tokens.chai.canteen, 1);
  assert.equal(await store.save('', 'chai', 'canteen'), null);
});

test('storage failures give an empty store and a null save', async () => {
  const store = createCorrectionStore({ read: async () => { throw new Error('decrypt'); }, write: async () => { throw new Error('disk'); } });
  assert.deepEqual((await store.load('u1')).tokens, {});
  assert.equal(await store.save('u1', 'chai', 'canteen'), null);
});

test('short ambiguous words no longer match', () => {
  assert.equal(cat('cardio class'), null);
  assert.equal(cat('hostel'), null);
});
