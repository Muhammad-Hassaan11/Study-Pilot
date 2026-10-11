import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeUrl,messageError,mergeMessages,upcomingReminders,searchResources,type Message,type Reminder,type Resource } from '../src/features/rooms/collaboration.ts';
import { deadlineAlerts } from '../src/features/rooms/notification-model.ts';
import type { Deadline } from '../src/features/planner/model.ts';
test('safe links and plain text limits',()=>{
 for(const url of ['javascript:alert(1)','file:///secret','https://me:pass@example.com','https://example.org/a b','data:text/html,hello'])assert.equal(safeUrl(url),false);
 assert.equal(safeUrl('https://example.org/path?q=study'),true);assert.ok(messageError(' \n '));assert.equal(messageError('a'.repeat(4000)),'');assert.ok(messageError('a'.repeat(4001)));
});
test('history merges retries once and sorts stable timestamp ties',()=>{
 const base={room_id:'room',author:'a',body:'hello',task_id:null,resource_id:null,at:'2026-10-09T12:00:00Z'};
 const messages=mergeMessages([{...base,id:'a'}],[{...base,id:'b'},{...base,id:'a'}] as Message[]);assert.deepEqual(messages.map(m=>m.id),['b','a']);
});
test('Library search only matches stored title URL and note, reminder previews agree',()=>{
 const resources=[{id:'1',title:'Research',url:'https://example.com',body:'Climate'}] as Resource[];
 assert.equal(searchResources(resources,'climate').length,1);assert.equal(searchResources(resources,'unindexed PDF').length,0);
 const now=Date.now(),events=[{id:'a',due:new Date(now+1000).toISOString(),cancelled:true},{id:'b',due:new Date(now+2000).toISOString(),cancelled:false},{id:'c',due:new Date(now-1000).toISOString(),cancelled:false}] as Reminder[];
 assert.deepEqual(upcomingReminders(events,[],now).map(e=>e.id),['b']);
});
test('personal alerts suppress completion, past offsets, stale revisions and preserve read identity',()=>{
 const now=Date.now(),deadline={id:'d',title:'Study',due:now+60000,timezone:'UTC',done:false,reminders:[15,60],reminderRevision:1} as Deadline;
 assert.equal(deadlineAlerts([deadline],now,now,[]).length,0);
 const alerts=deadlineAlerts([deadline],now,now-3600000,[]);assert.equal(alerts.length,2);
 assert.equal(deadlineAlerts([{...deadline,done:true}],now,0,[]).length,0);
 assert.equal(deadlineAlerts([deadline],now,0,[alerts[0].id])[0].read,true);
 assert.ok(deadlineAlerts([{...deadline,reminderRevision:2}],now,0,[]).every(a=>!alerts.some(old=>old.id===a.id)));
});
