import test from 'node:test';
import assert from 'node:assert/strict';
import { IdentityEpoch, initials, newProfile, normalizeProfileDetails, mergeProfileDetails, parseDeviceProfile, readProfileDetails, validateProfile, validTimezone } from '../src/features/foundation/model.ts';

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

test('profile details validate: trim, 80-char limit, semester 1-12',()=>{
  const base={name:'Sara',university:'',timezone:'UTC'};
  assert.deepEqual(validateProfile({...base,degree:'BS CS',semester:6,bio:'Hi'}),{});
  assert.deepEqual(validateProfile({...base,degree:'  ',semester:null,bio:''}),{});
  assert.deepEqual(validateProfile({...base,degree:'x'.repeat(80),bio:'  '+'y'.repeat(80)+'  '}),{});
  assert.equal(validateProfile({...base,degree:'x'.repeat(81)}).degree,'Keep it under 80 characters.');
  assert.equal(validateProfile({...base,bio:'y'.repeat(81)}).bio,'Keep it under 80 characters.');
  for(const semester of [0,13,-1,2.5,Number.NaN])assert.equal(validateProfile({...base,semester}).semester,'Semester must be 1–12.');
  for(const semester of [1,12])assert.equal(validateProfile({...base,semester}).semester,undefined);
});
test('profile detail normalisation trims and nulls empty values',()=>{
  assert.deepEqual(normalizeProfileDetails({degree:'  BSc  ',semester:3,bio:'  hello '}),{degree:'BSc',semester:3,bio:'hello'});
  assert.deepEqual(normalizeProfileDetails({degree:'   ',bio:''}),{degree:null,semester:null,bio:null});
  assert.deepEqual(normalizeProfileDetails({}),{degree:null,semester:null,bio:null});
});
test('stored profile details are read defensively and default to null',()=>{
  assert.deepEqual(readProfileDetails({}),{degree:null,semester:null,bio:null});
  assert.deepEqual(readProfileDetails({degree:'BSc',semester:4,bio:'x'}),{degree:'BSc',semester:4,bio:'x'});
  assert.deepEqual(readProfileDetails({degree:5,semester:13,bio:''}),{degree:null,semester:null,bio:null});
  const legacy=newProfile('device-old','UTC');
  const {degree,semester,bio,...old}=legacy;void degree;void semester;void bio;
  assert.deepEqual(parseDeviceProfile(JSON.stringify(old)),legacy);
});
test('mergeProfileDetails: undefined keeps, null or empty clears',()=>{
  const cur={degree:'BSc',semester:3,bio:'hi'};
  assert.deepEqual(mergeProfileDetails(cur,{degree:undefined,semester:undefined,bio:undefined}),cur);
  assert.deepEqual(mergeProfileDetails(cur,{}),cur);
  assert.deepEqual(mergeProfileDetails(cur,{degree:null,semester:null,bio:''}),{degree:null,semester:null,bio:null});
  assert.deepEqual(mergeProfileDetails(cur,{degree:' MSc ',semester:5}),{degree:'MSc',semester:5,bio:'hi'});
});
