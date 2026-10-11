import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createStore } from '../backend/lib/store';
import { validateFile } from '../backend/lib/file-validation';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';

const policy={recoveryDays:7,operator:'Test operator',workflow:'Private queue',appealsEmail:'appeals@example.test'};
function setup(){const store=createStore(':memory:',policy);const account=(name:string)=>{const a=store.createGoogle(crypto.randomUUID(), 'UTC');store.mutate(a.token,randomUUID(),0,{kind:'profile',payload:{name,university:'',timezone:'UTC',theme:'system'}});return a.token;};const alice=account('Alice'),bob=account('Bob'),eve=account('Eve');const send=(token:string,kind:string,p:Record<string,unknown>,now=Date.now(),requestId=randomUUID())=>store.social.mutate(token,requestId,kind,p,now);const roomId=send(alice,'room.create',{name:'Team project',subject:'Biology',localDue:'2099-10-10T17:00',timezone:'UTC'}).id;const room=()=>store.social.room(alice,roomId);return {store,account,alice,bob,eve,send,roomId,room};}
const task={title:'Write introduction',localDue:'2099-10-08T17:00',timezone:'UTC',owner:'',status:'To do'};

test('invites disclose only name/subject; membership, management roles and names are enforced',()=>{
  const x=setup();try{const preview=x.store.social.invite(x.room().invite);assert.deepEqual(Object.keys(preview).sort(),['name','subject']);assert.throws(()=>x.store.social.room(x.bob,x.roomId),/unavailable/);assert.throws(()=>x.send(x.bob,'task',{...task,roomId:x.roomId}),/unavailable/);const unnamed=x.store.createGoogle(crypto.randomUUID(), 'UTC');assert.throws(()=>x.send(unnamed.token,'room.join',{invite:x.room().invite}),/display name/);x.send(x.bob,'room.join',{invite:x.room().invite});x.send(x.bob,'room.join',{invite:x.room().invite});assert.equal(x.room().members.length,2);assert.throws(()=>x.send(x.bob,'room.edit',{roomId:x.roomId,name:'Changed by peer',subject:'Biology',localDue:'2099-10-10T18:00',timezone:'UTC',version:1}),/Only the leader or an admin/);for(let i=0;i<8;i++)x.send(x.account(`Student ${i}`),'room.join',{invite:x.room().invite});assert.equal(x.room().members.length,10);x.send(x.eve,'room.join',{invite:x.room().invite});assert.equal(x.room().members.length,11);assert.throws(()=>x.send(x.alice,'room.leave',{roomId:x.roomId,confirm:true}),/Transfer ownership/);}finally{x.store.close();}
});
test('tasks deduplicate, detect stale edits, preserve completion ownership and restore without resurrection',()=>{
  const x=setup();try{x.send(x.bob,'room.join',{invite:x.room().invite});const bobId=x.store.social.home(x.bob).me,aliceId=x.store.social.home(x.alice).me;const request=randomUUID(),p={...task,owner:bobId,roomId:x.roomId};const id=x.send(x.alice,'task',p,Date.now(),request).id;x.send(x.alice,'task',p,Date.now(),request);assert.equal(x.room().tasks.length,1);assert.throws(()=>x.send(x.alice,'task',{...p,title:'changed'},Date.now(),request),/already used/);x.send(x.alice,'task',{...p,id,version:1,status:'Done'});assert.equal(x.room().tasks[0].credit,bobId);assert.equal(x.room().tasks[0].actor,aliceId);assert.throws(()=>x.send(x.bob,'task',{...p,id,version:1,title:'stale'}),/Newer/);x.send(x.bob,'task',{...p,id,version:2,status:'Done',owner:aliceId});assert.equal(x.room().tasks[0].credit,bobId);x.send(x.bob,'delete',{roomId:x.roomId,id,type:'task',version:3});assert.throws(()=>x.send(x.alice,'task',{...p,id,version:4}),/unavailable/);x.send(x.alice,'restore',{roomId:x.roomId,id,type:'task',version:4});x.send(x.alice,'restore',{roomId:x.roomId,id,type:'task',version:4});assert.equal(x.room().tasks[0].credit,bobId);x.send(x.alice,'task',{...p,id,version:5,status:'Doing'});x.send(x.bob,'room.leave',{roomId:x.roomId,confirm:true});assert.equal(x.room().tasks[0].owner,'');assert.throws(()=>x.store.social.room(x.bob,x.roomId),/unavailable/);assert.throws(()=>x.send(x.bob,'task',p,Date.now(),request),/unavailable/);}finally{x.store.close();}
});
test('chat references are room-bound, pins are unique, note edits conflict, history is bounded',()=>{
  const x=setup();try{const other=x.send(x.alice,'room.create',{name:'Other',subject:'Math',localDue:'2099-10-10T17:00',timezone:'UTC'}).id;const foreign=x.send(x.alice,'task',{...task,roomId:other}).id;assert.throws(()=>x.send(x.alice,'message',{roomId:x.roomId,body:'hello',taskId:foreign}),/referenced/);assert.throws(()=>x.send(x.alice,'task',{...task,roomId:x.roomId,owner:x.store.social.home(x.eve).me}),/current member/);const p={roomId:x.roomId,body:'Important explanation'},request=randomUUID();const id=x.send(x.alice,'message',p,1,request).id;x.send(x.alice,'message',p,1,request);assert.equal(x.room().messages.length,1);x.send(x.alice,'pin',{roomId:x.roomId,id});x.send(x.alice,'pin',{roomId:x.roomId,id});assert.equal(x.room().library.length,1);assert.equal(x.room().tasks.length,0);const item=x.send(x.alice,'library',{roomId:x.roomId,type:'note',title:'Notes',body:'first'}).id;x.send(x.alice,'library',{roomId:x.roomId,id:item,title:'Notes',body:'second',version:1});assert.throws(()=>x.send(x.alice,'library',{roomId:x.roomId,id:item,title:'Notes',body:'stale',version:1}),/Newer/);assert.throws(()=>x.send(x.alice,'library',{roomId:x.roomId,type:'link',title:'Bad',url:'javascript:alert(1)'}),/HTTP/);for(let i=0;i<54;i++)x.send(x.alice,'message',{roomId:x.roomId,body:`Message ${i}`},i+2);const first=x.room();assert.equal(first.messages.length,50);assert.equal(first.moreMessages,true);const oldest=first.messages[0];const earlier=x.store.social.room(x.alice,x.roomId,`${oldest.at}|${oldest.id}`);assert.equal(earlier.messages.length,5);assert.equal(earlier.moreMessages,false);}finally{x.store.close();}
});
test('reminder revisions cancel obsolete deliveries, deduplicate and remove departed access',()=>{
  const x=setup();try{x.send(x.bob,'room.join',{invite:x.room().invite});const now=Date.parse('2099-10-08T17:00:00Z'),p={roomId:x.roomId,title:'Practice',type:'Practice session',timezone:'UTC',localDue:'2099-10-08T17:00',notes:''};const id=x.send(x.alice,'reminder',p,now-10000).id;assert.equal(x.store.social.home(x.bob,now-1).alerts.length,0);const a=x.store.social.home(x.bob,now).alerts[0];assert.equal(x.store.social.home(x.bob,now).alerts[0].id,a.id);x.send(x.bob,'alert.read',{id:a.id,read:true},now);assert.equal(x.store.social.home(x.bob,now).alerts[0].read,true);x.send(x.alice,'reminder',{...p,id,version:1,localDue:'2099-10-08T18:00'},now);assert.equal(x.store.social.home(x.bob,now).alerts.length,0);x.send(x.bob,'room.leave',{roomId:x.roomId,confirm:true},now);assert.equal(x.store.social.home(x.bob,now+3600000).alerts.length,0);assert.equal(x.store.social.home(x.alice,now+3600000).alerts.length,1);x.send(x.alice,'reminder.cancel',{roomId:x.roomId,id,version:2},now);assert.equal(x.store.social.home(x.alice,now+3600000).alerts.length,0);}finally{x.store.close();}
});
test('Q&A supports named guests, duplicate-safe answers and only asker solving',()=>{
  const x=setup();try{const p={subject:'Math',title:'Why does this work?',body:'Explain the proof.'},request=randomUUID();const id=x.send(x.alice,'question',p,Date.now(),request).id;x.send(x.alice,'question',p,Date.now(),request);assert.equal(x.store.social.questions(x.bob).questions.length,1);const answerRequest=randomUUID();x.send(x.bob,'answer',{questionId:id,body:'Because…'},Date.now(),answerRequest);x.send(x.bob,'answer',{questionId:id,body:'Because…'},Date.now(),answerRequest);assert.equal(x.store.social.question(x.alice,id).answers.length,1);assert.throws(()=>x.send(x.bob,'question.solve',{questionId:id,version:1,solved:true}),/Only the asker/);x.send(x.alice,'question.solve',{questionId:id,version:1,solved:true});assert.equal(x.store.social.question(x.bob,id).question.solved,true);assert.throws(()=>x.store.social.questions('forged'),/session/);assert.throws(()=>x.store.delete(x.alice),/shared contributions/);}finally{x.store.close();}
});
test('three distinct reports hide content; urgent reports, review, warnings and account blocks work',()=>{
  const x=setup();try{const id=x.send(x.alice,'question',{subject:'Math',title:'Question',body:'Content'}).id;const p={id,type:'question',category:'Other',reason:'Review please'};const first=x.send(x.bob,'report',p);assert.equal(x.send(x.bob,'report',p).id,first.id);assert.equal(x.store.social.questions(x.bob).questions.length,1);x.send(x.eve,'report',p);assert.equal(x.store.social.questions(x.bob).questions.length,1);x.send(x.account('Fourth'),'report',p);assert.equal(x.store.social.questions(x.bob).questions.length,0);assert.throws(()=>x.store.social.question(x.bob,id),/unavailable/);assert.equal(x.store.social.moderationQueue().length,3);x.store.social.moderate(`question:${id}`,'dismiss','No violation');assert.equal(x.store.social.questions(x.bob).questions.length,1);x.send(x.bob,'report',{...p,category:'Threats'});assert.equal(x.store.social.questions(x.bob).questions.length,0);assert.equal(x.store.social.moderationQueue()[0].state,'urgent');x.store.social.moderate(`question:${id}`,'warn','Please follow the rules');assert.equal(x.store.social.home(x.alice).warnings.length,1);x.store.social.moderate(`question:${id}`,'block','Repeated abuse');assert.throws(()=>x.store.read(x.alice),/blocked/);x.store.social.moderate(`question:${id}`,'remove','Removed after review');assert.equal(x.store.social.moderationQueue().length,0);}finally{x.store.close();}
});
test('private reports require membership and message removal propagates to pins',()=>{
  const x=setup();try{const id=x.send(x.alice,'message',{roomId:x.roomId,body:'Reported message'}).id;x.send(x.alice,'pin',{roomId:x.roomId,id});assert.throws(()=>x.send(x.eve,'report',{roomId:x.roomId,type:'message',id,category:'Threats',reason:'No access'}),/unavailable/);x.send(x.alice,'report',{roomId:x.roomId,type:'message',id,category:'Threats',reason:'Please review'});assert.equal(x.room().messages.length,0);assert.equal(x.room().library.length,0);x.store.social.moderate(`message:${id}`,'dismiss','No violation');assert.equal(x.room().library.length,1);}finally{x.store.close();}
});
test('retention is finite and unconfigured policy gates affected controls',()=>{
  const x=setup();try{const now=Date.now(),id=x.send(x.alice,'task',{...task,roomId:x.roomId},now).id;x.send(x.alice,'delete',{roomId:x.roomId,type:'task',id,version:1},now);assert.throws(()=>x.send(x.alice,'restore',{roomId:x.roomId,type:'task',id,version:2},now+8*86400000),/expired/);}finally{x.store.close();}const store=createStore(':memory:',{production:true});try{const a=store.createGoogle(crypto.randomUUID(), 'UTC');store.mutate(a.token,randomUUID(),0,{kind:'profile',payload:{name:'Named',university:'',timezone:'UTC',theme:'light'}});assert.equal(store.social.home(a.token).recoveryDays,0);assert.equal(store.social.home(a.token).reporting,false);assert.throws(()=>store.social.mutate(a.token,randomUUID(),'question',{subject:'Math',title:'Question',body:'Body'}),/operational/);}finally{store.close();}
});
test('private file retrieval rechecks membership and exact byte cap rejects oversize/spoof',()=>{
  const x=setup();try{const bytes=Buffer.from('%PDF-1.7\n1 0 obj <<>> endobj\n%%EOF'),mime=validateFile('test.pdf',bytes);const request=randomUUID();const result=x.store.social.upload(x.alice,request,x.roomId,'Document','test.pdf',mime,bytes);assert.equal(x.store.social.upload(x.alice,request,x.roomId,'Document','test.pdf',mime,bytes).id,result.id);assert.deepEqual(Buffer.from(x.store.social.file(x.alice,x.roomId,result.id).bytes),bytes);assert.throws(()=>x.store.social.file(x.bob,x.roomId,result.id),/unavailable/);x.send(x.bob,'room.join',{invite:x.room().invite});assert.equal(x.store.social.file(x.bob,x.roomId,result.id).item.size,bytes.length);x.send(x.bob,'room.leave',{roomId:x.roomId,confirm:true});assert.throws(()=>x.store.social.file(x.bob,x.roomId,result.id),/unavailable/);const exact=Buffer.alloc(10_000_000);exact.write('%PDF-1.7');exact.write('%%EOF',exact.length-5);assert.equal(validateFile('exact.pdf',exact),'application/pdf');assert.throws(()=>validateFile('big.pdf',Buffer.alloc(10_000_001)),/10,000,000/);assert.throws(()=>validateFile('fake.pdf',Buffer.from('<script>bad</script>')),/content/);assert.throws(()=>validateFile('fake.docx',Buffer.from('PK fake')),/content/);}finally{x.store.close();}
});

test('two independent SQLite writers join concurrently without losing membership; records survive reopening',async()=>{
  const path=resolve('.data',`social-race-${randomUUID()}.sqlite`),store=createStore(path,policy),tokens:string[]=[];
  try{
    for(let i=0;i<11;i++){const a=store.createGoogle(crypto.randomUUID(), 'UTC');store.mutate(a.token,randomUUID(),0,{kind:'profile',payload:{name:`Student ${i}`,university:'',timezone:'UTC',theme:'light'}});tokens.push(a.token);}
    const id=store.social.mutate(tokens[0],randomUUID(),'room.create',{name:'Concurrent room',subject:'Math',localDue:'2099-10-10T17:00',timezone:'UTC'}).id,invite=store.social.room(tokens[0],id).invite;
    for(let i=1;i<9;i++)store.social.mutate(tokens[i],randomUUID(),'room.join',{invite});
    const script="import {createStore} from './backend/lib/store.ts'; import {randomUUID} from 'node:crypto'; const s=createStore(process.env.TEST_DB); try{s.social.mutate(process.env.TEST_TOKEN,randomUUID(),'room.join',{invite:process.env.TEST_INVITE}); console.log('joined');}catch(e){console.log(e.message);}finally{s.close();}";
    const run=promisify(execFile);
    const results=await Promise.all([9,10].map(index=>run(process.execPath,['--import','tsx','--input-type=module','-e',script],{cwd:process.cwd(),env:{...process.env,TEST_DB:path,TEST_TOKEN:tokens[index],TEST_INVITE:invite}})));
    assert.equal(results.filter(r=>r.stdout.trim()==='joined').length,2);assert.equal(store.social.room(tokens[0],id).members.length,11);
    const reopened=createStore(path,policy);try{assert.equal(reopened.social.room(tokens[0],id).members.length,11);}finally{reopened.close();}
  }finally{store.close();for(const suffix of ['','-wal','-shm'])rmSync(path+suffix,{force:true});}
});

test('personal deadline revisions and browser claims preserve one accessible notification and read state',()=>{
  const store=createStore(':memory:');try{
    const a=store.createGoogle(crypto.randomUUID(), 'UTC');let revision=0;const write=(kind:string,payload:Record<string,unknown>)=>{const result=store.mutate(a.token,randomUUID(),revision,{kind,payload});revision=result.revision;return result;};
    write('course',{id:'biology',name:'Biology',code:'BIO',color:'#445566',credits:''});
    const deadline={id:'essay',courseId:'biology',title:'Private essay',type:'assignment',localDue:'2020-10-04T17:00',timezone:'UTC',notes:''};write('deadline',deadline);
    const first=store.social.home(a.token).alerts[0];assert.equal(first.title,'Private essay');
    store.social.mutate(a.token,randomUUID(),'preferences',{enabled:true});store.social.mutate(a.token,randomUUID(),'alert.claim',{id:first.id});assert.throws(()=>store.social.mutate(a.token,randomUUID(),'alert.claim',{id:first.id}),/already claimed/);
    store.social.mutate(a.token,randomUUID(),'alert.read',{id:first.id});assert.equal(store.social.home(a.token).alerts[0].read,true);
    write('deadline',{...deadline,localDue:'2099-10-04T17:00'});assert.equal(store.social.home(a.token).alerts.length,0);
    write('deadline',deadline);const second=store.social.home(a.token).alerts[0];assert.notEqual(second.id,first.id);assert.equal(second.read,false);
    write('complete',{id:'essay',done:true});assert.equal(store.social.home(a.token).alerts.length,0);
  }finally{store.close();}
});

test('leader appoints multiple admins; only owners delete rooms, before or after the deadline',()=>{
 for(const now of [Date.now(),Date.parse('2100-01-01T00:00:00Z')]) {
  const x=setup();try{
   const invite=x.room().invite;
   for(const token of [x.bob,x.eve])x.send(token,'room.join',{invite});
   const bobId=x.store.social.home(x.bob).me,eveId=x.store.social.home(x.eve).me;
   assert.throws(()=>x.send(x.bob,'room.delete',{roomId:x.roomId,version:x.room().version,confirm:true},now),/Only the room owner/);
   for(const memberId of [bobId,eveId])x.send(x.alice,'room.role',{roomId:x.roomId,memberId,role:'admin',version:x.room().version});
   assert.equal(x.room().members.filter(m=>m.role==='admin').length,2);
   assert.throws(()=>x.send(x.bob,'room.role',{roomId:x.roomId,memberId:eveId,role:'member',version:x.room().version}),/Only the leader/);
   x.send(x.alice,'room.role',{roomId:x.roomId,memberId:bobId,role:'member',version:x.room().version});
   assert.throws(()=>x.send(x.bob,'room.delete',{roomId:x.roomId,version:x.room().version,confirm:true}),/Only the room owner/);
   x.send(x.eve,'room.edit',{roomId:x.roomId,name:'Admin managed',subject:'Biology',localDue:'2099-10-10T18:00',timezone:'UTC',version:x.room().version});
   x.send(x.alice,'message',{roomId:x.roomId,body:'Room history'});
   x.store.social.upload(x.alice,randomUUID(),x.roomId,'File','test.pdf','application/pdf',Buffer.from('%PDF-1.7\n%%EOF'));
   x.send(x.alice,'reminder',{roomId:x.roomId,title:'Meeting',type:'Meeting',timezone:'UTC',localDue:'2099-10-08T17:00',notes:''});
   x.store.social.home(x.eve,Date.parse('2100-01-01T00:00:00Z'));
   assert.throws(()=>x.send(x.eve,'room.delete',{roomId:x.roomId,version:x.room().version,confirmation:'DELETE'}),/Only the room owner/);
   assert.throws(()=>x.send(x.alice,'room.delete',{roomId:x.roomId,version:x.room().version}),/DELETE/);
   x.send(x.alice,'room.delete',{roomId:x.roomId,version:x.room().version,confirmation:'DELETE'},now);
   assert.throws(()=>x.room(),/unavailable/);assert.throws(()=>x.store.social.invite(invite),/unavailable/);
   assert.equal(x.store.social.home(x.eve,now).alerts.length,0);
  }finally{x.store.close();}
 }
});
test('ownership transfer needs recipient acceptance; sole owner must delete explicitly',()=>{
 const x=setup();try{
  x.send(x.bob,'room.join',{invite:x.room().invite});const bobId=x.store.social.home(x.bob).me;
  assert.throws(()=>x.send(x.alice,'room.leave',{roomId:x.roomId,successorId:bobId,confirm:true}),/Transfer ownership/);
  x.send(x.alice,'room.transfer',{roomId:x.roomId,successorId:bobId,version:x.room().version});
  assert.notEqual(x.room().creator,bobId);
  x.send(x.bob,'room.accept',{roomId:x.roomId,version:x.room().version});
  assert.equal(x.store.social.room(x.bob,x.roomId).creator,bobId);
  x.send(x.alice,'room.leave',{roomId:x.roomId,confirm:true});
  assert.throws(()=>x.send(x.bob,'room.leave',{roomId:x.roomId,confirm:true}),/Transfer ownership/);
  x.send(x.bob,'room.delete',{roomId:x.roomId,version:x.store.social.room(x.bob,x.roomId).version,confirmation:'DELETE'});
  assert.throws(()=>x.store.social.room(x.bob,x.roomId),/unavailable/);
 }finally{x.store.close();}
});
