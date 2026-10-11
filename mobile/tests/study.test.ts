import test from 'node:test';
import assert from 'node:assert/strict';
import { activeSession, applyOperation, DURATION, elapsed, emptyStudy, nextOrdinal, studySummary, validGoal, type Operation, type Session, type Study } from '../src/features/study/model.ts';
let sequence=0;
const start=(data:Study,at:number,zone='UTC')=>{const next=nextOrdinal(data),id=String(++sequence);const session:Session={id,owner:data.owner,courseId:null,courseName:'General study',setId:next.setId||id,ordinal:next.ordinal,duration:DURATION,status:'running',active:0,resumed:at,expiry:at+1500000,finished:null,timezone:zone,revision:0,created:at,updated:at};return applyOperation(data,{id,owner:data.owner,sessionId:id,revision:0,kind:'start',at,session});};
const transition=(data:Study,kind:Operation['kind'],at:number)=>{const s=activeSession(data)!;return applyOperation(data,{id:String(++sequence),owner:data.owner,sessionId:s.id,revision:s.revision,kind,at});};
test('R2 timer uses elapsed timestamps; pause and relaunch preserve 18:42, early end earns nothing',()=>{
  let data=start(emptyStudy('a'),0);assert.equal(elapsed(activeSession(data)!,378000),378);
  data=transition(data,'pause',378000);data=JSON.parse(JSON.stringify(data));assert.equal(DURATION-elapsed(activeSession(data)!,438000),1122);
  data=transition(data,'resume',438000);assert.equal(DURATION-elapsed(activeSession(data)!,558000),1002);
  data=transition(data,'end',558000);assert.equal(data.credits.length,0);assert.equal(nextOrdinal(data).ordinal,1);
});
test('completion is terminal, captured at expiry, credit appears once and sets advance only on completion',()=>{
  let data=emptyStudy('a');for(let i=0;i<4;i++){data=start(data,i*1600000);const s=activeSession(data)!;assert.equal(s.ordinal,i+1);data=transition(data,'complete',i*1600000+1550000);assert.equal(data.credits.at(-1)!.at,i*1600000+1500000);assert.throws(()=>applyOperation(data,{id:'retry',owner:'a',sessionId:s.id,revision:s.revision,kind:'complete',at:i*1600000+1560000}));}
  assert.equal(data.credits.length,4);assert.equal(nextOrdinal(data).ordinal,1);assert.equal(studySummary(data,6400000,'UTC').seconds,6000);
});
test('single active session, invalid transitions, owner isolation, revision and clock recovery',()=>{
  const data=start(emptyStudy('a'),100000);assert.throws(()=>start(data,200000));assert.throws(()=>transition(data,'resume',200000));assert.throws(()=>transition(data,'complete',200000));assert.throws(()=>transition(data,'pause',0),/Clock/);
  const s=activeSession(data)!;assert.throws(()=>applyOperation(data,{id:'x',owner:'b',sessionId:s.id,revision:0,kind:'end',at:200000}),/account/);
  assert.throws(()=>applyOperation(data,{id:'x',owner:'a',sessionId:s.id,revision:8,kind:'end',at:200000}),/changed/);assert.equal(transition(data,'end',0).credits.length,0);
});
test('zero, first day, seven days, incomplete today, missed yesterday and immutable timezone history',()=>{
  const now=Date.parse('2026-10-06T09:35:00Z');let data=emptyStudy('a');assert.equal(studySummary(data,now,'UTC').streak,0);
  for(let day=0;day<7;day++){const at=now-(6-day)*86400000-1500000;data=start(data,at);data=transition(data,'complete',at+1500000);assert.equal(studySummary(data,at+1500000,'UTC').streak,day+1);}
  assert.equal(studySummary(data,now,'UTC').days.filter(d=>d.qualified).length,7);
  assert.equal(studySummary(data,now+86400000,'UTC').streak,7);assert.equal(studySummary(data,now+2*86400000,'UTC').streak,0);
  const historic=data.credits.map(c=>c.date);studySummary(data,now,'Pacific/Honolulu');assert.deepEqual(data.credits.map(c=>c.date),historic);
});
test('midnight and DST completion credit the calculated expiry in the captured zone',()=>{
  for(const [instant,zone,date] of [['2026-10-06T23:50:00Z','UTC','2026-10-07'],['2026-11-01T05:50:00Z','America/New_York','2026-11-01']]){const at=Date.parse(instant);let data=start(emptyStudy('a'),at,zone);data=transition(data,'complete',at+7200000);assert.equal(data.credits[0].date,date);assert.equal(data.credits[0].at,at+1500000);}
});
test('goals validate range and step; above-goal totals remain real',()=>{for(const goal of [0,24,26,481,100.5,NaN])assert.equal(validGoal(goal),false);for(const goal of [25,100,480])assert.equal(validGoal(goal),true);let data=start(emptyStudy('a'),0);data=transition(data,'complete',1500000);data=applyOperation(data,{id:'p',owner:'a',sessionId:'preferences',revision:0,kind:'preferences',at:1500000,goal:25,reminder:false});data=start(data,1600000);data=transition(data,'complete',3100000);assert.equal(studySummary(data,3100000,'UTC').seconds/60,50);assert.equal(data.goal,25);});
