import test from 'node:test';
import assert from 'node:assert/strict';
import {createPullGate} from '../src/lib/offline/pull-gate.ts';

function deferred(){let resolve!:()=>void,reject!:(e:Error)=>void;const promise=new Promise<void>((y,n)=>{resolve=y;reject=n;});return {promise,resolve,reject};}

test('simultaneous callers for one domain share a single pull',async()=>{
  const gate=createPullGate({freshFor:15000,now:()=>0});let pulls=0;const d=deferred();
  const a=gate.run('owner:planner',()=>{pulls++;return d.promise;});
  const b=gate.run('owner:planner',()=>{pulls++;return d.promise;});
  d.resolve();await Promise.all([a,b]);
  assert.equal(pulls,1);
});
test('a recent successful pull is reused, then pulls again once stale',async()=>{
  let clock=0;const gate=createPullGate({freshFor:15000,now:()=>clock});let pulls=0;const pull=async()=>{pulls++;};
  await gate.run('o:academics',pull);
  clock=14999;await gate.run('o:academics',pull);
  assert.equal(pulls,1);
  clock=30000;await gate.run('o:academics',pull);
  assert.equal(pulls,2);
});
test('owners and domains never share a pull',async()=>{
  const gate=createPullGate({freshFor:15000,now:()=>0});const seen:string[]=[];
  for(const key of ['a:planner','b:planner','a:grading'])await gate.run(key,async()=>{seen.push(key);});
  assert.deepEqual(seen,['a:planner','b:planner','a:grading']);
});
test('a failed pull rejects every waiting caller and is retried next time',async()=>{
  const gate=createPullGate({freshFor:15000,now:()=>0});let pulls=0;const d=deferred();
  const a=gate.run('o:study',()=>{pulls++;return d.promise;}),b=gate.run('o:study',()=>{pulls++;return d.promise;});
  d.reject(new Error('offline'));
  await assert.rejects(a,/offline/);await assert.rejects(b,/offline/);
  await gate.run('o:study',async()=>{pulls++;});
  assert.equal(pulls,2);
});
