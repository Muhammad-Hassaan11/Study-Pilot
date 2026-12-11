import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultPreferences, parsePreferences } from '../src/features/rooms/notification-model.ts';

test('notification channels retain independent activation times and migrate old preferences', () => {
  const defaults = defaultPreferences(123);
  assert.deepEqual(parsePreferences(null,123), defaults);
  const {deviceEnabledAt: _, ...legacy} = defaults;
  assert.equal(parsePreferences(JSON.stringify(legacy), 999).deviceEnabledAt, 123);
  const deviceOnly = {...defaults,device:true,deviceEnabledAt:456};
  // Saved before anyone chose: both stay on.
  assert.deepEqual(parsePreferences(JSON.stringify(deviceOnly),999), {...deviceOnly,inApp:true,chosen:false});
});
test('damaged notification settings reject without silently replacing user preferences', () => {
  const valid = defaultPreferences(123);
  for (const patch of [{offsets:[15,15]}, {offsets:[-1]}, {offsets:['15']}, {read:[{}]}, {presented:[42]}, {deviceEnabledAt:-1}, {enabledAt:null}]) {
    assert.throws(() => parsePreferences(JSON.stringify({...valid,...patch}),999), /not been replaced/);
  }
  assert.throws(() => parsePreferences('{',999), /not been replaced/);
});

test('notifications are on by default and stay off only when the student turned them off', () => {
  const d = defaultPreferences(1);
  assert.equal(d.inApp, true); assert.equal(d.device, true);
  const oldDefault = { ...d, inApp: false, device: false };
  assert.equal(parsePreferences(JSON.stringify(oldDefault), 2).device, true);
  const turnedOff = { ...d, device: false, chosen: true };
  assert.equal(parsePreferences(JSON.stringify(turnedOff), 2).device, false);
});
