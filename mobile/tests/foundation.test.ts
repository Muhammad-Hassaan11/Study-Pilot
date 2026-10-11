import test from 'node:test';
import assert from 'node:assert/strict';
import { IdentityEpoch, initials, newProfile, parseDeviceProfile, validateProfile, validTimezone } from '../src/features/foundation/model.ts';

test('an empty device workspace has no invented student values', () => {
  const profile=newProfile('device-test','Asia/Karachi');
  assert.equal(profile.name,'');assert.equal(profile.university,'');assert.equal(profile.appearance,'system');
  assert.equal(profile.revision,0);assert.equal(profile.timezone,'Asia/Karachi');
});
test('profile persistence preserves identity and preferences and rejects corrupt data', () => {
  const profile={...newProfile('device-one','Asia/Karachi'),name:'Sara Ahmed',university:'Example',appearance:'dark' as const,revision:3};
  assert.deepEqual(parseDeviceProfile(JSON.stringify(profile)),profile);
  assert.equal(parseDeviceProfile(null),null);
  assert.throws(()=>parseDeviceProfile(JSON.stringify({...profile,timezone:'Invented/Zone'})));
  assert.throws(()=>parseDeviceProfile(JSON.stringify({...profile,revision:-1})));
  assert.throws(()=>parseDeviceProfile('broken JSON'));
});
test('signed-out marker does not get carried into an explicitly resumed profile',()=>{
  const profile=newProfile('device-one','UTC');
  assert.deepEqual(parseDeviceProfile(JSON.stringify({...profile,active:false})),profile);
});
test('invalid profile cannot save, optional university may remain empty', () => {
  assert.deepEqual(validateProfile({name:'Sara',university:'',timezone:'Asia/Karachi'}),{});
  assert.match(validateProfile({name:'  ',university:'',timezone:'invalid'}).name! ,/name/);
  assert.match(validateProfile({name:'A'.repeat(81),university:'B'.repeat(161),timezone:'UTC'}).university!,/160/);
  assert.equal(validTimezone(''),false);
});
test('initials support single names, extra whitespace, and non-Latin text',()=>{
  assert.equal(initials('  Sara   Ahmed '),'SA');
  assert.equal(initials('Sara'),'S');assert.equal(initials(''), '');
  assert.equal(initials('李 明'),'李明');
});
test('late account responses are invalid after switch/signout/delete',()=>{
  const epoch=new IdentityEpoch();const accountA=epoch.capture();
  epoch.advance();const accountB=epoch.capture();
  assert.equal(epoch.isCurrent(accountA),false);
  assert.equal(epoch.isCurrent(accountB),true);
  epoch.advance();assert.equal(epoch.isCurrent(accountB),false);
});
