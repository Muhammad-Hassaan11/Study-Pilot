import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createStore } from '../backend/lib/store';
import { processPdf } from '../backend/lib/study-pdf';
import { teachingPdf } from './helpers/study-pdf';
import { DatabaseSync } from 'node:sqlite';
import { createStudyStore } from '../backend/lib/study-store';

const input = (bytes = teachingPdf()) => ({requestId:randomUUID(),title:'Thermal physics',filename:'lecture.pdf',bytes});
test('UTC attempts stay in their original day and interrupted jobs cannot publish late', () => {
  const db = new DatabaseSync(':memory:');
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE students(id TEXT PRIMARY KEY); INSERT INTO students VALUES ('owner');");
  let now = Date.parse('2026-10-05T23:59:59Z');
  const store = createStudyStore(db,() => ({id:'owner'}),() => now);
  try {
    const source = store.begin('token',input()).revision;
    assert.equal(store.list('token').attemptsRemaining,9);
    now += 2000;
    store.finish('token',source.id,[{number:1,text:'Same source',quality:'text'}]);
    assert.equal(store.list('token').attemptsRemaining,10);
    assert.equal(store.list('token').resetsAt,Date.parse('2026-10-07T00:00:00Z'));
    const pending = store.begin('token',input(teachingPdf(['Interrupted']))).revision;
    now += 121_000;
    assert.equal(store.source('token',pending.id).state,'failed');
    assert.equal(store.source('token',pending.id).bytes.length,0);
    store.finish('token',pending.id,[{number:1,text:'Late',quality:'text'}]);
    assert.equal(store.source('token',pending.id).state,'failed');
    assert.equal(store.list('token').attemptsRemaining,9);
  } finally { db.close(); }
});
test('real PDF extraction preserves ordered pages, flags blank pages, renders original PNG and rejects corrupt/oversize page counts', async () => {
  const result = await processPdf(teachingPdf(['Pressure matters.','','Do not assume constant volume.']));
  assert.deepEqual(result.pages?.map(p => p.quality),['text','no-text','text']);
  assert.match(result.pages![2].text,/Do not assume constant volume/);
  const image = await processPdf(teachingPdf(),1);
  assert.equal(Buffer.from(image.png!).subarray(1,4).toString(),'PNG');
  await assert.rejects(processPdf(Buffer.from('%PDF-1.7\nbroken')), /could not be read/);
  await assert.rejects(processPdf(teachingPdf(Array(51).fill('Page'))), /at most 50/);
});
test('private sources are retry-safe, identical content is reused and replacements preserve old page references', () => {
  const store = createStore(':memory:');
  try {
    const a = store.createGoogle(crypto.randomUUID(), 'UTC').token, b = store.createGoogle(crypto.randomUUID(), 'UTC').token, first = input();
    const start = store.study.begin(a,first), id = start.revision.id, doc = start.revision.documentId;
    assert.equal(store.study.begin(a,first).revision.id,id);
    assert.throws(() => store.study.source(b,id),/not found/);
    assert.throws(() => store.study.cancel(b,id),/not found/);
    assert.throws(() => store.study.delete(b,doc),/not found/);
    assert.throws(() => store.study.begin(a,input(teachingPdf(['other']))),/active/);
    store.study.finish(a,id,[{number:1,text:'Pressure matters.',quality:'text'}]);
    assert.equal(store.study.begin(a,input()).revision.id,id);
    const replacement = store.study.begin(a,{...input(teachingPdf(['Changed source'])),replaceId:doc,expectedRevision:id});
    assert.equal(store.study.list(a).documents[0].currentRevision,id);
    store.study.finish(a,replacement.revision.id,[{number:1,text:'Changed source',quality:'text'}]);
    assert.equal(store.study.list(a).documents[0].currentRevision,replacement.revision.id);
    assert.match(store.study.source(a,id).pages,/Pressure matters/);
    assert.throws(() => store.study.begin(a,{...input(),replaceId:doc,expectedRevision:id}),/changed in another tab/);
    assert.equal(store.study.list(b).documents.length,0);
  } finally { store.close(); }
});
test('cancellation and deletion block late publication; account deletion cascades study data', () => {
  const store = createStore(':memory:');
  try {
    const token = store.createGoogle(crypto.randomUUID(), 'UTC').token, start = store.study.begin(token,input()).revision;
    store.study.cancel(token,start.id);
    store.study.finish(token,start.id,[{number:1,text:'Late result',quality:'text'}]);
    assert.equal(store.study.source(token,start.id).state,'cancelled');
    assert.equal(store.study.source(token,start.id).bytes.length,0);
    const retryInput = input();
    const next = store.study.begin(token,retryInput).revision;
    store.study.delete(token,next.documentId);
    assert.throws(() => store.study.finish(token,next.id,[{number:1,text:'Late',quality:'text'}]),/not found/);
    assert.throws(() => store.study.begin(token,retryInput),/upload was deleted/);
    assert.equal(store.study.list(token).documents.length,1);
    store.delete(token);
    assert.throws(() => store.study.list(token),/session has ended/);
  } finally { store.close(); }
});
test('attempt budget is independent of deletion and rejected work, with bounded page validation', () => {
  const store = createStore(':memory:');
  try {
    const token = store.createGoogle(crypto.randomUUID(), 'UTC').token;
    assert.throws(() => store.study.begin(token,input(Buffer.from('not a pdf'))),/valid PDF/);
    assert.equal(store.study.list(token).attemptsRemaining,10);
    for (let i=0;i<10;i++) {
      const start = store.study.begin(token,input()).revision;
      assert.throws(() => store.study.finish(token,start.id,[{number:2,text:'bad map',quality:'text'}]),/Invalid extracted/);
      store.study.delete(token,start.documentId);
    }
    assert.equal(store.study.list(token).attemptsRemaining,0);
    assert.throws(() => store.study.begin(token,input()),/Daily extraction/);
  } finally { store.close(); }
});
