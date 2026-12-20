import test from 'node:test';
import assert from 'node:assert/strict';
import { alarmView, deadlineAlarms, leaveTarget, MAX_ALARMS, ringableDeadlines, slideStops } from '../src/features/planner/alarms.ts';
import type { Deadline } from '../src/features/planner/model.ts';

const now=Date.parse('2026-10-13T10:00:00Z');
const deadline=(id:string,due:number,extra:Partial<Deadline>={}):Deadline=>({id,due,done:false,revision:0,reminderRevision:0,dueKind:'datetime',
 title:`Task ${id}`,courseId:'',type:'Task',subtype:'',date:'2026-10-14',time:'12:00',timezone:'UTC',fold:'' as Deadline['fold'],notes:'',reminders:[],...extra});

test('pending timed deadlines ring at their due time, soonest first',()=>{
 const list=[deadline('b',now+7200_000),deadline('a',now+3600_000)];
 assert.deepEqual(deadlineAlarms(list,now,'UTC',true),[{id:'a',at:now+3600_000,title:'Task a'},{id:'b',at:now+7200_000,title:'Task b'}]);
});
test('done, past, date-only and undated deadlines do not ring',()=>{
 const list=[deadline('done',now+60_000,{done:true}),deadline('past',now-60_000),deadline('date',now+60_000,{dueKind:'date'}),deadline('none',0,{dueKind:'none'}),deadline('ok',now+60_000)];
 assert.deepEqual(deadlineAlarms(list,now,'UTC',true).map(a=>a.id),['ok']);
});
test('older deadlines without dueKind are treated as timed',()=>{
 assert.equal(deadlineAlarms([deadline('old',now+60_000,{dueKind:undefined})],now,'UTC',true).length,1);
});
test('switch off schedules nothing',()=>{
 assert.deepEqual(deadlineAlarms([deadline('a',now+60_000)],now,'UTC',false),[]);
});
test('at most the next 30 are scheduled; later ones follow as earlier ones pass',()=>{
 const list=Array.from({length:40},(_,i)=>deadline(`d${String(i).padStart(2,'0')}`,now+(i+1)*60_000));
 const first=deadlineAlarms(list,now,'UTC',true);
 assert.equal(first.length,MAX_ALARMS);assert.equal(first.at(-1)?.id,'d29');
 const later=deadlineAlarms(list,now+10*60_000,'UTC',true);
 assert.equal(later[0].id,'d10');assert.equal(later.at(-1)?.id,'d39');
});
test('a changed time moves the alarm; a blank title still reads',()=>{
 const [a]=deadlineAlarms([deadline('a',now+120_000,{title:'  '})],now,'UTC',true);
 assert.deepEqual(a,{id:'a',at:now+120_000,title:'Deadline'});
});

test('only pending deadlines may keep ringing; done, deleted or switch off silences them',()=>{
 const list=[deadline('a',now-60_000),deadline('b',now-60_000,{done:true})];
 assert.deepEqual(ringableDeadlines(list,true),['a']);
 assert.deepEqual(ringableDeadlines(list,false),[]);
 assert.deepEqual(ringableDeadlines([],true),[]);
});
test('alarm screen shows the deadline like a caller',()=>{
 const v=alarmView(deadline('a',now-1000,{courseId:'c'}),'Old title','Applied Physics',now);
 assert.deepEqual(v,{title:'Task a',detail:'Applied Physics · Due now',late:true,missing:false});
 assert.equal(alarmView(deadline('p',now-1000),null,undefined,now).detail,'Personal · Due now');
 assert.equal(alarmView(deadline('f',now+60_000),null,undefined,now).late,false);
});
test('a gone or done deadline falls back to the stored title, then "Deadline"',()=>{
 assert.deepEqual(alarmView(undefined,'Lab report',undefined,now),{title:'Lab report',detail:'Due now',late:true,missing:true});
 assert.equal(alarmView(deadline('d',now,{done:true}),null,undefined,now).title,'Deadline');
 assert.equal(alarmView(undefined,'  ',undefined,now).title,'Deadline');
});
test('slide stops only at the end; early release springs back',()=>{
 assert.equal(slideStops(300,300),true);
 assert.equal(slideStops(280,300),true);
 assert.equal(slideStops(200,300),false);
 assert.equal(slideStops(-50,300),false);
 assert.equal(slideStops(100,0),false);
});
test('leaving goes back, or to the overview when nothing is behind',()=>{
 assert.equal(leaveTarget(true),'back');assert.equal(leaveTarget(false),'/overview');
});
