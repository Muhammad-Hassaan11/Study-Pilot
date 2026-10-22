import assert from 'node:assert/strict';
import test from 'node:test';
import {legacyPrivateText} from '../src/features/writing/private-format.ts';

test('legacy private JSON remains readable for in-place encryption migration',()=>{
  const journal=' {"owner":"student","entries":[],"pending":[],"conflicts":[]} ';
  assert.equal(legacyPrivateText(journal),journal);
  assert.equal(legacyPrivateText('[{"title":"note"}]'),'[{"title":"note"}]');
});

test('ciphertext and malformed JSON are never treated as legacy writing',()=>{
  assert.equal(legacyPrivateText('YWVzLWdjbS1jaXBoZXJ0ZXh0'),null);
  assert.equal(legacyPrivateText('{broken'),null);
  assert.equal(legacyPrivateText(''),null);
});
