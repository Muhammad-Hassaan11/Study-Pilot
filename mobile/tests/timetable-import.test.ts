import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseExtraction } from '../src/features/timetable-import/schema.ts';
import { conflicts, draftFor, linkCourses, newCourses, proposalErrors, saveImport, withNewCourses, type Proposal } from '../src/features/timetable-import/model.ts';
import { emptyAcademics } from '../src/features/courses/model.ts';
import { applyPlannerChange, emptyPlanner, type PlannerChange } from '../src/features/planner/model.ts';

const academics = {...emptyAcademics('student'), periods:[{id:'fall',name:'Fall',start:'2026-10-01',end:'2026-12-31'}],courses:[
  {id:'math',periodId:'fall',name:'Calculus II',code:'M201',credits:'3',color:'',archived:false},
  {id:'physics',periodId:'fall',name:'Physics',code:'P101',credits:'3',color:'',archived:false},
]};
const row:Proposal={id:'new',course:'Calculus II',courseId:'math',day:'monday',start:'10:00',end:'11:00',room:null,needs_review:false,review_reason:null,reviewed:false,skipped:false};
const {id,courseId,reviewed,skipped,...extracted}=row;
const from='2026-10-01',until='2026-12-31',zone='Asia/Karachi';
const existing=()=>applyPlannerChange(emptyPlanner('student'),{kind:'class',id:'old',operation:'old',revision:0,from,draft:draftFor(row,academics,zone,until)},academics);

test('extraction rejects invented fields, invalid times and contradictory no-timetable output',()=>{
  for(const classes of [[{...extracted,start:'25:00'}],[{...extracted,secret:'extra'}]]) assert.throws(()=>parseExtraction({timetable_found:true,classes}));
  assert.throws(()=>parseExtraction({timetable_found:false,classes:[extracted]}));
  assert.deepEqual(parseExtraction({timetable_found:false,classes:[]}).classes,[]);
});
test('missing and reversed times force review without inventing values',()=>{
  const missing=parseExtraction({timetable_found:true,classes:[{...extracted,start:null}]}).classes[0];
  assert.equal(missing.start,null);assert.equal(missing.needs_review,true);
  assert.equal(parseExtraction({timetable_found:true,classes:[{...extracted,end:'09:00'}]}).classes[0].needs_review,true);
  assert.ok(proposalErrors({...row,needs_review:true},academics,zone,from,until).length);
  assert.equal(proposalErrors({...row,needs_review:true,reviewed:true},academics,zone,from,until).length,0);
});
test('mobile and server schema contracts are identical',()=>{
  const mobile=readFileSync(new URL('../src/features/timetable-import/schema.ts',import.meta.url),'utf8');
  const server=readFileSync(new URL('../../backend/supabase/functions/timetable-import/schema.ts',import.meta.url),'utf8');
  assert.equal(mobile.replace("'zod'","'npm:zod@4.3.6'").trim(),server.trim());
});
test('duplicates, overlapping meetings, adjacency and skipped proposals',()=>{
  assert.equal(conflicts([row],academics,existing(),zone,from,until)[0].kind,'duplicate');
  assert.equal(conflicts([{...row,courseId:'physics',start:'10:30'}],academics,existing(),zone,from,until)[0].kind,'overlap');
  assert.equal(conflicts([{...row,start:'11:00',end:'12:00'}],academics,existing(),zone,from,until).length,0);
  assert.equal(conflicts([{...row,skipped:true}],academics,existing(),zone,from,until).length,0);
  assert.equal(conflicts([row,{...row,id:'new2'}],academics,emptyPlanner('student'),zone,from,until)[0].kind,'duplicate');
});
test('cancelled series and nonintersecting recurrence ranges do not conflict',()=>{
  const data=existing();data.series[0].versions[0].cancelled=true;
  assert.equal(conflicts([row],academics,data,zone,from,until).length,0);
  data.series[0].versions[0].cancelled=false;data.series[0].versions[0].until='2026-10-15';
  assert.equal(conflicts([row],academics,data,zone,'2026-11-01',until).length,0);
  assert.ok(proposalErrors(row,academics,zone,from,'2027-01-01').length);
});
test('single-date meetings match the weekday and do not repeat into later weeks',()=>{
  const once={...row,recurrence:'once' as const,date:'2026-10-05'};
  assert.equal(proposalErrors(once,academics,zone,from,until).length,0);
  assert.ok(proposalErrors({...once,date:'2026-10-06'},academics,zone,from,until).length);
  const data=existing();data.series[0].versions[0].from='2026-10-12';
  assert.equal(conflicts([once],academics,data,zone,from,until).length,0);
  assert.ok(proposalErrors(row,academics,zone,'2026-10-06','2026-10-07').length);
});
test('retry after an accepted write with a lost response does not duplicate classes',async()=>{
  let data=emptyPlanner('student'),count=0,loseResponse=true;
  const queue:PlannerChange[]=[row,{...row,id:'second',day:'tuesday' as const}].map((p,i)=>({kind:'class',id:p.id,operation:`import-${i}`,revision:i,from,draft:draftFor(p,academics,zone,until)}));
  const save=async(change:PlannerChange)=>{
    data=applyPlannerChange(data,change,academics);
    if(change.id==='second'&&loseResponse){loseResponse=false;throw new Error('Lost acknowledgement');}
    return data;
  };
  await assert.rejects(saveImport(queue,0,save,n=>count=n));
  assert.equal(count,1);assert.equal(data.series.length,2);
  await saveImport(queue,count,save,n=>count=n);
  assert.equal(count,2);assert.equal(data.series.length,2);assert.equal(data.revision,2);
});
test('classes link to saved courses by name, and unknown names become one new course each',()=>{
  let n=0;const next=()=>'c'+(++n);
  const rows=linkCourses([{...row,id:'a',course:' calculus  ii',courseId:''},{...row,id:'b',course:'Data Structures',courseId:''},{...row,id:'c',course:'data structures',courseId:'',day:'tuesday'},{...row,id:'d',course:null,courseId:''}],academics,'fall',next);
  assert.deepEqual(rows.map(r=>r.courseId),['math','c1','c1','']);
  const added=newCourses(rows,academics,'fall');
  assert.equal(added.length,1);assert.equal(added[0].name,'Data Structures');assert.equal(added[0].periodId,'fall');assert.ok(added[0].color);
  const planned=withNewCourses(rows,academics,'fall');
  assert.equal(proposalErrors(rows[1],planned,zone,from,until).length,0);
  assert.deepEqual(proposalErrors(rows[3],planned,zone,from,until),['Enter the course name.']);
  assert.deepEqual(newCourses(rows.map(r=>({...r,skipped:r.courseId==='c1'})),academics,'fall'),[]);
  // Editing keeps the new id, so a retried import reuses the same course.
  assert.equal(linkCourses(rows,academics,'fall',next)[1].courseId,'c1');
});
