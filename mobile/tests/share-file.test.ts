import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeShareName, staleShared, SHARED_MAX_AGE_MS, sharedAt } from '../src/lib/share-file.ts';

const now = 1_000_000_000;
test('files older than ten minutes are stale, newer ones stay', () => {
  const entries = [{ name: 'old', modified: now - SHARED_MAX_AGE_MS - 1 }, { name: 'edge', modified: now - SHARED_MAX_AGE_MS }, { name: 'new', modified: now - 1000 }];
  assert.deepEqual(staleShared(entries, now), ['old']);
});
test('a file of unknown age is stale', () => {
  assert.deepEqual(staleShared([{ name: 'a' }, { name: 'b', modified: null }, { name: 'c', modified: NaN }], now), ['a', 'b', 'c']);
});
test('clearing everything selects every file, even a fresh one', () => {
  assert.deepEqual(staleShared([{ name: 'a', modified: now }, { name: 'b', modified: now - 1 }], now, true), ['a', 'b']);
  assert.deepEqual(staleShared([], now, true), []);
});
test('the age limit is sixty minutes', () => {
  assert.equal(SHARED_MAX_AGE_MS, 3_600_000);
  assert.deepEqual(staleShared([{ name: 'a', modified: now - 59 * 60_000 }, { name: 'b', modified: now - 61 * 60_000 }], now), ['b']);
});
test('names are made safe and keep their normal form', () => {
  assert.equal(safeShareName('My CV: 2026.pdf'), 'My CV  2026.pdf');
  for (const bad of ['', '   ', '.', '..', '...', '/', '\\:*']) assert.equal(safeShareName(bad), 'shared-file');
  assert.equal(safeShareName('../x.pdf'), '.. x.pdf');
});

test('a share folder carries its own time, so a fresh share is never pruned', () => {
  const now = 1_800_000_000_000;
  assert.equal(sharedAt(`${now}-ab12cd34`), now);
  assert.equal(sharedAt('cv.pdf'), undefined);
  const entries = [`${now - 60_000}-new`, `${now - SHARED_MAX_AGE_MS - 1}-old`, 'stray.pdf'].map(name => ({ name, modified: sharedAt(name) }));
  assert.deepEqual(staleShared(entries, now), [entries[1].name, 'stray.pdf']);
});
