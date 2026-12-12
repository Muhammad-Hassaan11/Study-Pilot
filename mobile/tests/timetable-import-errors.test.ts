import test from 'node:test';
import assert from 'node:assert/strict';
import {scanErrorMessage} from '../src/features/timetable-import/errors.ts';

test('missing deployed function is not described as a connection failure',async()=>{
  const message=await scanErrorMessage({context:Response.json({code:'NOT_FOUND',message:'Requested function was not found'},{status:404})});
  assert.match(message,/not been deployed/);
  assert.doesNotMatch(message,/connection/);
});
test('gateway auth, quota and service outages get distinct messages without raw details',async()=>{
  for (const [status,pattern] of [[401,/Sign in again/],[429,/too many requests/],[503,/unavailable/],[504,/took too long/]] as const){
    const message=await scanErrorMessage({context:new Response('secret internal exception',{status})});
    assert.match(message,pattern);assert.doesNotMatch(message,/secret/);
  }
});
test('application quota errors preserve the reset time and offline failures remain actionable',async()=>{
  const message=await scanErrorMessage({context:Response.json({error:{code:'DAILY_LIMIT_REACHED',resets_at:'2026-10-23T00:00:00Z'}},{status:429})});
  assert.match(message,/three timetable scans/);assert.match(message,/Available again/);
  assert.match(await scanErrorMessage({context:new TypeError('fetch failed')}),/^Couldn't reach the server\./);
});
