import test from 'node:test';
import assert from 'node:assert/strict';
import { boardSummary, deadlineCountdown, dueWarning, inviteToken, statusTasks, validateRoom, validateTask, type Room, type RoomTask, type TaskDraft } from '../src/features/rooms/model.ts';
const task = (id:string,status:RoomTask['status'],due=100,completedAt:number|null=null):RoomTask=>({id,title:id,status,due,completedAt,timezone:'UTC',owner:null,revision:1,completedBy:status==='Done'?'actor':null,creditedOwner:null,deletedAt:null});
const room:Room={id:'room',name:'Private',subject:'Project',due:200,timezone:'UTC',members:[{id:'alice',name:'Alice'}],tasks:[]};
test('six-task canonical board stays 3/6 regardless of filter; reopening and deletion remove progress',()=>{
  const tasks=[task('a','To do'),task('b','To do'),task('c','Doing'),task('d','Done',100,100),task('e','Done',100,200),task('f','Done',100,300)];
  assert.deepEqual(boardSummary(tasks),{counts:{'To do':2,Doing:1,Done:3},total:6,done:3,percent:50});
  assert.deepEqual(statusTasks(tasks,'Done').map(t=>t.id),['f','e','d']);
  assert.equal(boardSummary(tasks).percent,50);
  tasks[3]=task('d','To do'); assert.equal(boardSummary(tasks).done,2);
  tasks[4].deletedAt=400; assert.equal(boardSummary(tasks).total,5); assert.equal(boardSummary(tasks).done,1);
});
test('empty and filtered-empty are distinct; sorting has stable ties',()=>{
  assert.equal(boardSummary([]).percent,null);
  assert.deepEqual(statusTasks([task('b','To do',20),task('c','To do',10),task('a','To do',20)],'To do').map(t=>t.id),['c','a','b']);
  assert.deepEqual(statusTasks([task('a','Done')],'Doing'),[]);
});
test('task validation rejects departed owners, blank titles, and invalid due dates',()=>{
  const draft:TaskDraft={title:' Work ',owner:'alice',status:'Doing',date:'2026-10-09',time:'17:00',timezone:'UTC',fold:''};
  assert.deepEqual(validateTask(draft,room),{});
  assert.ok(validateTask({...draft,owner:'departed'},room).owner);
  assert.ok(validateTask({...draft,title:' '.repeat(10)},room).title);
  assert.ok(validateTask({...draft,date:'2026-02-30'},room).date);
  assert.deepEqual(validateTask({...draft,owner:''},room),{});
});
test('room validation requires subject and an exact DST-resolved deadline',()=>{
  const draft={name:'Room',subject:'Science',date:'2026-11-01',time:'01:30',timezone:'America/New_York',fold:'' as const};
  assert.ok(validateRoom(draft).time);
  assert.deepEqual(validateRoom({...draft,fold:'later'}),{});
  assert.ok(validateRoom({...draft,fold:'earlier',subject:''}).subject);
  assert.ok(validateRoom({...draft,date:'2026-03-08',time:'02:30'}).time);
});
test('countdown uses calendar days in the room timezone; warning boundaries are exact',()=>{
  assert.equal(deadlineCountdown(Date.parse('2026-10-09T12:00Z'),Date.parse('2026-10-06T04:35Z'),'Asia/Karachi'),'3 days left');
  assert.equal(deadlineCountdown(99,100,'UTC'),'Deadline passed');
  assert.equal(dueWarning(100,100,100),'');
  assert.match(dueWarning(99,200,100),/past/);
  assert.match(dueWarning(201,200,100),/after/);
});
test('invite parser accepts codes and app links without accepting room ids',()=>{
  const token='ab'.repeat(32);
  assert.equal(inviteToken(token),token);
  assert.equal(inviteToken(`studypilot://join-room?token=${token}`),token);
  assert.equal(inviteToken(`https://example.test/join-room?token=${token}`),token);
  assert.equal(inviteToken('room-identifier'),'');
});
