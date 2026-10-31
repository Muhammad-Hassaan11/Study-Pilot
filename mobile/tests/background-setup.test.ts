import test from 'node:test';
import assert from 'node:assert/strict';
import { backgroundSetup } from '../src/features/rooms/background-setup.ts';

test('phones that block closed apps get their own launch settings', () => {
  for (const brand of ['TECNO', 'Infinix', 'itel']) assert.match(backgroundSetup(brand).steps[0], /Secondary launch/);
  assert.match(backgroundSetup('Redmi').steps[0], /Autostart/);
  assert.match(backgroundSetup('samsung').steps[0], /Unrestricted/);
  assert.equal(backgroundSetup(undefined).maker, 'this phone');
  assert.equal(backgroundSetup('Google').steps.length, 1);
});
