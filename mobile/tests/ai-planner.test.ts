import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { compile,parsePlan,type Plan } from '../../backend/supabase/functions/_shared/ai-engine.ts';
import { emptyAcademics } from '../src/features/courses/model.ts';
import { applyPlannerChange,emptyPlanner,occurrences,parsePlanner,summary } from '../src/features/planner/model.ts';
import { plannerReminders } from '../src/features/planner/reminder-schedule.ts';
const owner=randomUUID(),now=Date.parse('2026-10-11T12:00:00Z');
const context=()=>({academics:emptyAcademics(owner),planner:emptyPlanner(owner),now,timezone:'UTC'});
const action=(kind:string,ref:string,fields:unknown,target='',from='2026-10-12')=>({kind,ref,target,from,fields:JSON.stringify(fields),basis:'Explicit instruction'});
const plan=(actions:Plan['actions']):Plan=>({kind:'plan',text:'',actions});
const setup=[action('create_period','term',{name:'Fall',start:'',end:''}),action('create_course','physics',{name:'Physics',periodId:'term'})];
const classDraft={courseId:'physics',periodId:'term',days:[1],start:'10:00',end:'11:00',timezone:'UTC',room:'204',recurrence:'once'};
test('one instruction compiles dependent period/course/one-off class atomically without changing inputs',()=>{
 const c=context(),out=compile(plan([...setup,action('create_class','class',classDraft)]),c,randomUUID);
 assert.equal(out.changes.length,3);assert.equal(c.academics.courses.length,0);assert.equal(c.planner.series.length,0);assert.equal(out.items[2].detail.includes('Once'),true);
});
test('read-only and clarification responses cannot smuggle actions; unknown patch fields rejected',()=>{
 assert.throws(()=>parsePlan({kind:'question',text:'When?',actions:[setup[0]]}));
 assert.throws(()=>compile(plan([action('create_item','task',{title:'Task',type:'Task',owner:'another-user'})]),context(),randomUUID),/unsupported fields/);
});
test('invalid last action rejects whole plan; no supporting records leak',()=>{
 const c=context();assert.throws(()=>compile(plan([...setup,action('create_class','class',{...classDraft,end:'09:00'})]),c,randomUUID));assert.equal(c.academics.periods.length,0);
});
test('course-free undated task and date-only exam stay canonical and never display epoch overdue',()=>{
 const c=context(),out=compile(plan([action('create_item','task',{title:'Buy notebooks',type:'Task'}),action('create_item','exam',{title:'Driving test',type:'Exam',dueKind:'date',date:'2026-10-13'})]),c,randomUUID);
 let data=c.planner;for(const item of out.changes)if(item.domain==='planner')data=applyPlannerChange(data,item.change,c.academics,now);
 const restored=parsePlanner(JSON.stringify(data),owner),info=summary(restored,now,'UTC');assert.equal(info.overdue.length,0);assert.equal(info.upcoming.length,1);assert.equal(info.weekDeadlines.length,0);
});
test('one-off occurrences and arbitrary reminder offsets preserve exact times',()=>{
 const c=context();c.academics.periods=[{id:'p',name:'Fall',start:'',end:''}];c.academics.courses=[{id:'c',periodId:'p',name:'Physics',code:'',credits:'',color:'',archived:false}];
 const d=applyPlannerChange(c.planner,{id:'s',operation:'o',revision:0,kind:'class',from:'2026-10-12',draft:{...classDraft,courseId:'c',periodId:'p',recurrence:'once',fold:'',cancelled:false,reminderRules:[{id:'r',kind:'relative',minutes:30,date:'',time:'',timezone:'',fold:''}]}},c.academics,now);
 assert.equal(occurrences(d,'2026-10-12','2026-11-01','UTC').length,1);const reminders=plannerReminders(d,now,'UTC');assert.equal(reminders.length,1);assert.equal(reminders[0].at,Date.parse('2026-10-12T09:30Z'));
});
test('past reminders, unresolved IDs and missing class duration fail before execution',()=>{
 assert.throws(()=>compile(plan([action('create_item','t',{title:'Reminder',type:'Reminder',dueKind:'datetime',date:'2026-10-11',time:'12:01',reminderRules:[{id:'r',kind:'relative',minutes:30}]})]),context(),randomUUID),/past/);
 assert.throws(()=>compile(plan([action('update_item','',{title:'Changed'},'foreign')]),context(),randomUUID),/no longer available/);
 assert.throws(()=>compile(plan([...setup,action('create_class','class',{...classDraft,end:''})]),context(),randomUUID));
});
test('overlapping actions return conflict set without persisting either',()=>{const c=context();const out=compile(plan([...setup,action('create_class','first',classDraft),action('create_class','second',{...classDraft,start:'10:30',end:'11:30'})]),c,randomUUID);assert.equal(out.conflicts.length,1);assert.equal(c.planner.series.length,0);});
