import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyJournal,queueEntry,mergeJournal,parseJournal,validJournal,type JournalEntry} from '../src/features/journal/model.ts';
const entry:JournalEntry={id:'one',owner:'sara',date:'2026-10-17',title:'',body:'Dinner with my family',tags:[],mood:'',courseId:'',attachments:[],draft:false,aiAssisted:false,createdAt:1,updatedAt:1,revision:1};
test('offline writing survives reopening and remains queued until acknowledged',()=>{
 const saved=queueEntry(emptyJournal('sara'),entry,'offline-operation');
 const reopened=parseJournal(JSON.stringify(saved),'sara');
 const downloaded=mergeJournal(reopened,[]);
 assert.equal(downloaded.entries[0].body,entry.body);
 assert.equal(downloaded.pending[0].operation,'offline-operation');
 const deleted=queueEntry(downloaded,{...entry,body:'',deleted:true,revision:2},'delete-operation');
 const restored=parseJournal(JSON.stringify(deleted),'sara');
 assert.equal(restored.entries[0].deleted,true);
 assert.equal(restored.pending[0].baseRevision,0);
});
test('general diary needs no course, title, mood, or achievement',()=>{assert.doesNotThrow(()=>validJournal(entry));assert.throws(()=>validJournal({...entry,date:'2026-02-30'}));assert.throws(()=>validJournal({...entry,body:''}));assert.doesNotThrow(()=>validJournal({...entry,body:'',draft:true}));});
test('offline edits retain original server revision and latest text',()=>{const once=queueEntry(emptyJournal('sara'),entry,'first');const twice=queueEntry(once,{...entry,body:'Dinner and a walk',revision:2},'second');assert.equal(twice.pending.length,1);assert.equal(twice.pending[0].baseRevision,0);assert.equal(twice.pending[0].entry.body,'Dinner and a walk');});
test('download cannot erase offline or conflicting writing',()=>{const local=queueEntry(emptyJournal('sara'),entry,'first'),remote={...entry,body:'Other device'};assert.equal(mergeJournal(local,[remote]).entries[0].body,entry.body);const conflict={...local,pending:[],conflicts:[{id:entry.id,local:entry,remote}]};assert.equal(mergeJournal(conflict,[remote]).entries[0].body,entry.body);});
test('journal account isolation and multiple entries on one day',()=>{const store=queueEntry(queueEntry(emptyJournal('sara'),entry,'first'),{...entry,id:'two'},'second');assert.equal(store.entries.length,2);assert.throws(()=>parseJournal(JSON.stringify(store),'other'));assert.equal(parseJournal(JSON.stringify(store),'sara').entries.length,2);});
