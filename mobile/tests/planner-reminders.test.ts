import test from 'node:test';
import assert from 'node:assert/strict';
import { createReminderReconciler } from '../src/features/planner/reminder-reconciler.ts';
import { plannerReminders, type ScheduledReminder } from '../src/features/planner/reminder-schedule.ts';
import { emptyPlanner, applyPlannerChange } from '../src/features/planner/model.ts';
import { emptyAcademics } from '../src/features/courses/model.ts';

const now=Date.parse('2026-10-13T10:00:00Z');
const reminder=(id='one',at=now+60_000):ScheduledReminder=>({id:`planning:student:${id}`,target:id,at,title:'Exam',timezone:'UTC'});
function fixture(){
  const scheduled=new Map<string,ScheduledReminder>(),cancelled:string[]=[],sent:string[]=[];
  const ports={now:()=>now,list:async()=>[...scheduled.keys()].map(identifier=>({identifier})),
    cancel:async(id:string)=>{cancelled.push(id);scheduled.delete(id);},
    schedule:async(_owner:string,r:ScheduledReminder)=>{sent.push(r.id);scheduled.set(r.id,r);}};
  return {scheduled,cancelled,sent,ports};
}
test('offline exam reminder identity survives cloud revision changes; edits and completion reconcile',async()=>{
  const academics=emptyAcademics('student');
  const saved=applyPlannerChange(emptyPlanner('student'),{kind:'deadline',id:'exam',operation:'create',revision:0,
    draft:{title:'Exam',courseId:'',type:'Exam',subtype:'',date:'2026-10-14',time:'12:00',timezone:'UTC',fold:'',notes:'',reminders:[60]}},academics,now);
  const first=plannerReminders(saved,now,'UTC');assert.equal(first.length,1);
  const accepted={...saved,revision:30,deadlines:saved.deadlines.map(d=>({...d,revision:50,reminderRevision:50}))};
  assert.equal(plannerReminders(accepted,now,'UTC')[0].id,first[0].id);
  const f=fixture(),worker=createReminderReconciler(f.ports);
  await worker.reconcile('student',first,()=>true);
  // A fresh scheduler represents a restarted JS process; the OS retains jobs.
  await createReminderReconciler(f.ports).reconcile('student',plannerReminders(accepted,now,'UTC'),()=>true);
  assert.equal(f.sent.length,1);
  const edited={...saved,deadlines:saved.deadlines.map(d=>({...d,due:d.due+3600000}))};
  const replacement=plannerReminders(edited,now,'UTC');assert.notEqual(replacement[0].id,first[0].id);
  await worker.reconcile('student',replacement,()=>true);assert.equal(f.scheduled.size,1);assert.deepEqual(f.cancelled,[first[0].id]);
  await worker.reconcile('student',plannerReminders({...edited,deadlines:edited.deadlines.map(d=>({...d,done:true}))},now,'UTC'),()=>true);
  assert.equal(f.scheduled.size,0);
});
test('failed native scheduling retries without duplicating successful jobs or losing later work',async()=>{
  const f=fixture(),original=f.ports.schedule;let fail=true;
  f.ports.schedule=async(owner,r)=>{if(r.target==='two'&&fail)throw new Error('OS unavailable');await original(owner,r);};
  const worker=createReminderReconciler(f.ports),desired=[reminder(),reminder('two')];
  await assert.rejects(worker.reconcile('student',desired,()=>true),/OS unavailable/);
  fail=false;await worker.reconcile('student',desired,()=>true);
  assert.equal(f.scheduled.size,2);assert.deepEqual(f.sent,desired.map(r=>r.id));
});
test('account switch cancels in-flight old-owner schedule before next owner schedules',async()=>{
  const f=fixture();let active=true,release!:()=>void,entered!:()=>void;
  const started=new Promise<void>(resolve=>{entered=resolve;}),gate=new Promise<void>(resolve=>{release=resolve;});
  const original=f.ports.schedule;
  f.ports.schedule=async(owner,r)=>{if(owner==='student'){entered();await gate;}await original(owner,r);};
  const worker=createReminderReconciler(f.ports),first=worker.reconcile('student',[reminder()],()=>active);
  await started;active=false;
  const next=worker.reconcile('other',[{...reminder(),id:'planning:other:one'}],()=>true);
  release();await first;await next;
  assert.deepEqual([...f.scheduled.keys()],['planning:other:one']);
});
test('capacity is visible, expired triggers are skipped, and signout preserves unrelated notifications',async()=>{
  const f=fixture();for(let i=0;i<59;i++)f.scheduled.set(`focus-${i}`,reminder());
  const worker=createReminderReconciler(f.ports);
  const result=await worker.reconcile('student',[reminder('past',now-1),reminder('first'),reminder('later',now+120_000)],()=>true);
  assert.equal(result.deferred,1);assert.deepEqual(f.sent,['planning:student:first']);
  await worker.cancelOwner('student');assert.equal(f.scheduled.size,59);
});
test('disabling reminders or deleting their source cancels pending jobs',async()=>{
  const f=fixture(),worker=createReminderReconciler(f.ports);
  await worker.reconcile('student',[reminder()],()=>true);
  await worker.reconcile('student',[],()=>true);
  assert.equal(f.scheduled.size,0);
});

test('items without their own reminders get defaults; their own reminders replace the defaults', () => {
  const academics = emptyAcademics('student');
  const base = { courseId: '', type: 'Exam', subtype: '', timezone: 'UTC', fold: '', notes: '' } as const;
  let data = applyPlannerChange(emptyPlanner('student'), { kind: 'deadline', id: 'timed', operation: 'create-timed', revision: 0, draft: { ...base, title: 'Timed', date: '2026-10-20', time: '12:00', reminders: [] } }, academics, now);
  data = applyPlannerChange(data, { kind: 'deadline', id: 'mine', operation: 'create-mine', revision: data.revision, draft: { ...base, title: 'Mine', date: '2026-10-21', time: '12:00', reminders: [30] } }, academics, now);
  const list = plannerReminders(data, now, 'UTC');
  const at = (target: string) => list.filter(r => r.target === target).map(r => new Date(r.at).toISOString());
  assert.deepEqual(at('timed'), ['2026-10-19T12:00:00.000Z', '2026-10-20T11:00:00.000Z']);
  assert.deepEqual(at('mine'), ['2026-10-21T11:30:00.000Z']);
  const dated = { ...data, deadlines: [{ ...data.deadlines[0], id: 'dated', dueKind: 'date' as const, reminderRules: [] }] };
  assert.deepEqual(plannerReminders(dated, now, 'UTC').map(r => new Date(r.at).toISOString()), ['2026-10-19T09:00:00.000Z']);
});
