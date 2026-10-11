import test from 'node:test';
import assert from 'node:assert/strict';
import { attendanceAdvice, attendanceHistory, attendanceSummaries } from '../src/features/attendance/model.ts';
import { validRequirement } from '../src/features/attendance/requirements.ts';
import { applyChange, emptyAcademics, parseAcademics } from '../src/features/courses/model.ts';
import { applyPlannerChange, emptyPlanner, parsePlanner, type PlannerChange } from '../src/features/planner/model.ts';
const now = Date.parse('2026-10-08T12:00:00Z');
const academics = { ...emptyAcademics('student'), periods: [{ id: 'fall', name: 'Fall', start: '2026-10-01', end: '2026-12-31' }], courses: [{ id: 'math', periodId: 'fall', name: 'Math', code: '', credits: '', color: '', archived: false, attendanceRequirement: '75' }] };
function scheduled() {
  let p = emptyPlanner('student');
  for (const [id, start, end, cancelled] of [['one','09:00','10:00',false], ['two','10:00','11:00',false], ['cancelled','11:00','12:00',true]] as const)
    p = applyPlannerChange(p, { kind: 'class', id, operation: id, revision: p.revision, from: '2026-10-08', draft: { courseId: 'math', periodId: 'fall', days: [4], start, end, timezone: 'UTC', room: '', fold: '', cancelled } }, academics, now);
  return p;
}
test('MP04-AC-001/002/003: fixture advice and independent boundary arithmetic', () => {
  const a = attendanceAdvice(18,2,'75'); assert.equal(a.display,'90%'); assert.equal(a.risk,'track'); assert.equal(a.count,4); assert.ok(18/24 >= .75); assert.ok(18/25 < .75);
  const b = attendanceAdvice(14,4,'75'); assert.equal(b.display,'77.8%'); assert.equal(b.risk,'caution'); assert.equal(b.count,0); assert.ok(14/19 < .75);
  const c = attendanceAdvice(12,6,'75'); assert.equal(c.display,'66.7%'); assert.equal(c.risk,'below'); assert.equal(c.count,6); assert.ok(18/24 >= .75); assert.ok(17/23 < .75);
});
test('rounded display never changes exact risk; caution includes five points', () => {
  assert.equal(attendanceAdvice(74999,25001,'75').display,'75%');
  assert.equal(attendanceAdvice(74999,25001,'75').risk,'below');
  assert.equal(attendanceAdvice(4,1,'75').risk,'caution');
  assert.equal(attendanceAdvice(8001,1999,'75').risk,'track');
  assert.equal(attendanceAdvice(3,1,'75.01').count,1);
});
test('zero, unset, empty and 100% are distinct; invalid requirements suppressed', () => {
  assert.equal(attendanceAdvice(0,0,'75').risk,'empty');
  assert.equal(attendanceAdvice(0,0,'0').risk,'none');
  assert.equal(attendanceAdvice(1,1,'').risk,'setup');
  assert.equal(attendanceAdvice(1,1,'NaN').risk,'setup');
  assert.equal(attendanceAdvice(1,1,'100').count,null);
  assert.equal(attendanceAdvice(1,0,'100').count,0);
  for (const invalid of ['-1','100.01','1.001','NaN','Infinity',' 75','1e2']) assert.equal(validRequirement(invalid),false,invalid);
});
test('sufficient minima over decimal thresholds and all small count combinations', () => {
  for (const q of [1,1250,6667,7500,9999,10000]) for (let a=0;a<20;a++) for (let m=0;m<20;m++) {
    if (!a && !m) continue;
    const s=attendanceAdvice(a,m,String(q/100));
    if (s.count === null) continue;
    if (s.risk === 'below') { assert.ok((a+s.count)*10000 >= q*(a+m+s.count)); assert.ok((a+s.count-1)*10000 < q*(a+m+s.count-1)); }
    else { assert.ok(a*10000 >= q*(a+m+s.count)); assert.ok(a*10000 < q*(a+m+s.count+1)); }
  }
});
test('MP04-AC-004/006: occurrence identity, retries, correction, clear and incompleteness', () => {
  let p=scheduled();
  const change: PlannerChange={kind:'attendance', id:'one',date:'2026-10-08',status:'Attended',operation:'mark',revision:p.revision};
  p=applyPlannerChange(p,change,academics,now);
  assert.deepEqual(applyPlannerChange(p,change,academics,now),p);
  assert.deepEqual(attendanceHistory(p,academics.courses,now).map(o=>o.status).sort(),['Attended','Unmarked']);
  let summary=attendanceSummaries(p,academics.courses,now)[0]; assert.equal(summary.total,1); assert.equal(summary.unmarked,1);
  p=applyPlannerChange(p,{...change,operation:'correct',revision:p.revision,status:'Missed'},academics,now);
  assert.equal(attendanceSummaries(p,academics.courses,now)[0].missed,1);
  p=applyPlannerChange(p,{...change,operation:'clear',revision:p.revision,status:'Unmarked'},academics,now);
  summary=attendanceSummaries(p,academics.courses,now)[0]; assert.equal(summary.total,0); assert.equal(summary.unmarked,2);
  assert.equal(p.attendance?.['one:2026-10-08'].revision,3);
  assert.deepEqual(parsePlanner(JSON.stringify(p),'student'),p);
});
test('reject future, cancelled, missing, foreign identity, conflicting and changed-retry writes', () => {
  const p=scheduled(); const c: PlannerChange={kind:'attendance',id:'one',date:'2026-10-08',status:'Attended',operation:'mark',revision:p.revision};
  assert.throws(()=>applyPlannerChange(p,{...c,date:'2026-10-15'},academics,now));
  assert.throws(()=>applyPlannerChange(p,{...c,id:'cancelled'},academics,now));
  assert.throws(()=>applyPlannerChange(p,{...c,id:'missing'},academics,now));
  assert.throws(()=>applyPlannerChange(p,c,{...academics,owner:'other'},now));
  assert.throws(()=>applyPlannerChange(p,c,{...academics,courses:[]},now));
  const saved=applyPlannerChange(p,c,academics,now);
  assert.throws(()=>applyPlannerChange(saved,{...c,operation:'stale'},academics,now),/changed elsewhere/);
  assert.throws(()=>applyPlannerChange(saved,{...c,status:'Missed'},academics,now),/different data/);
  assert.throws(()=>parsePlanner(JSON.stringify(saved),'other'));
});
test('MP04-AC-005: default applies at creation; ordinary edits preserve requirements', () => {
  const data=applyChange(academics,{kind:'defaultAttendance',id:'default',value:'80',revision:0,operation:'default'});
  assert.equal(data.courses[0].attendanceRequirement,'75');
  const draft={periodId:'fall',name:'New',code:'',credits:'',color:''};
  const created=applyChange(data,{kind:'course',id:'new',draft,revision:data.revision,operation:'new'});
  assert.equal(created.courses[1].attendanceRequirement,'80');
  const edited=applyChange(created,{kind:'course',id:'math',draft,revision:created.revision,operation:'edit'});
  assert.equal(edited.courses[0].attendanceRequirement,'75');
  const zero=applyChange(edited,{kind:'requirement',id:'math',value:'0',revision:edited.revision,operation:'zero'});
  assert.equal(zero.courses[0].attendanceRequirement,'0');
  assert.deepEqual(parseAcademics(JSON.stringify(zero),'student'),zero);
  assert.throws(()=>applyChange(zero,{kind:'requirement',id:'other',value:'75',revision:zero.revision,operation:'foreign'}));
});
test('risk ordering and historical schedules survive future recurrence changes', () => {
  let p=scheduled();
  p=applyPlannerChange(p,{kind:'attendance',id:'one',date:'2026-10-08',status:'Attended',operation:'mark',revision:p.revision},academics,now);
  const d=p.series[0].versions[0];
  p=applyPlannerChange(p,{kind:'class',id:'one',from:'2026-10-09',draft:{...d,days:[1],start:'14:00',end:'15:00'},operation:'reschedule',revision:p.revision},academics,now);
  assert.equal(attendanceHistory(p,academics.courses,now).find(o=>o.seriesId==='one')?.status,'Attended');
  const courses=[{...academics.courses[0],id:'empty'},academics.courses[0]];
  assert.equal(attendanceSummaries(p,courses,now)[0].course.id,'math');
});
