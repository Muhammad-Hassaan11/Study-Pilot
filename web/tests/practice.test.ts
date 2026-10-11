import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {resolve} from 'node:path';
import {rmSync} from 'node:fs';
import { createStore } from '../backend/lib/store';
import { createPracticeStore } from '../backend/lib/practice-store';
import { validateQuiz } from '../backend/lib/quiz-validation';
import { generateQuiz } from '../backend/lib/quiz-provider';
import { askPayload,scoreQuiz } from '../backend/lib/practice-types';
import { teachingPdf } from './helpers/study-pdf';
import { practiceFacts,practiceOutput } from './helpers/practice-fixture';

const pages=practiceFacts.map((text,i)=>({number:i+1,text,quality:'text' as const}));
function seed(store:ReturnType<typeof createStore>,token:string,suffix=''){
  const source=store.study.begin(token,{requestId:randomUUID(),title:'Authored practice fixture',filename:'practice.pdf',bytes:teachingPdf([...practiceFacts,...(suffix?[suffix]:[])])}).revision;
  store.study.finish(token,source.id,pages);return source;
}
function generated(store:ReturnType<typeof createStore>,token:string,source:string){const job=store.practice.begin(token,{source,count:5,focus:null,requestId:randomUUID(),model:'test-fixture'}).job;store.practice.complete(token,job.id,practiceOutput);return store.practice.list(token,source).quizzes[0].id;}
test('quiz structural validation rejects duplicates, invalid keys and unsupported references; fewer and zero questions are honest',()=>{
  assert.equal(validateQuiz({questions:practiceOutput.questions.slice(0,3)},pages,5).length,3);
  assert.deepEqual(validateQuiz({questions:[]},pages,5),[]);
  for(const mutate of [
    (q:any)=>q.questions[0].correctIndex=99,
    (q:any)=>q.questions[0].citations[0].page=9,
    (q:any)=>q.questions[0].citations[0].quote='This was never in the source.',
    (q:any)=>q.questions[1].prompt=q.questions[0].prompt,
    (q:any)=>q.questions[0].options[1]=q.questions[0].options[0],
  ]){const output=structuredClone(practiceOutput);mutate(output);assert.throws(()=>validateQuiz(output,pages,5),/validation/);}
  assert.throws(()=>validateQuiz(practiceOutput,pages.map(p=>({...p,quality:'no-text'})),5),/validation/);
  assert.equal(scoreQuiz({questions:[]},{}).percent,null);
});
test('3 correct, 1 incorrect, 1 skipped scores 60%; keys stay hidden; retries preserve stable IDs and academic records',()=>{
  const store=createStore(':memory:');try{
    const token=store.createGoogle(crypto.randomUUID(), 'UTC').token,before=store.read(token),source=seed(store,token),quiz=generated(store,token,source.id);
    let view=store.practice.start(token,quiz,randomUUID());const raw=validateQuiz(practiceOutput,pages,5);
    assert.equal(JSON.stringify(view).includes('correctId'),false);assert.equal(JSON.stringify(view).includes('explanation'),false);
    for(let i=0;i<4;i++){const q=view.quiz.questions[i],text=i<3?practiceOutput.questions[i].options[0]:practiceOutput.questions[i].options[1];view=store.practice.answer(token,view.attempt.id,view.attempt.version,q.id,q.options.find(o=>o.text===text)!.id);}
    view=store.practice.finish(token,view.attempt.id,view.attempt.version);
    assert.deepEqual(view.score,{total:5,correct:3,incorrect:1,unanswered:1,percent:60});
    assert.ok(view.quiz.questions[4].feedback);const remaining=store.practice.list(token,source.id);
    const retryId=randomUUID(),retry=store.practice.start(token,quiz,retryId);
    assert.equal(store.practice.start(token,quiz,retryId).attempt.id,retry.attempt.id);
    assert.notEqual(retry.attempt.id,view.attempt.id);assert.deepEqual(retry.quiz.questions.map(q=>q.id),view.quiz.questions.map(q=>q.id));
    assert.equal(retry.quiz.questions[0].feedback,undefined);assert.equal(store.practice.list(token,source.id).attemptsRemaining,remaining.attemptsRemaining);
    assert.deepEqual(store.read(token),before);assert.equal(raw.length,5);
  }finally{store.close();}
});
test('ownership, stale writes, replacement, exact-version issues and deletion preserve history without resurrection',()=>{
  const store=createStore(':memory:');try{
    const token=store.createGoogle(crypto.randomUUID(), 'UTC').token,other=store.createGoogle(crypto.randomUUID(), 'UTC').token,s=seed(store,token),q=generated(store,token,s.id),a=store.practice.start(token,q,randomUUID());
    assert.throws(()=>store.practice.read(other,a.attempt.id),/not found/);assert.throws(()=>store.practice.start(other,q,randomUUID()),/not found/);
    const question=a.quiz.questions[0],option=question.options[0];const checked=store.practice.answer(token,a.attempt.id,0,question.id,option.id);
    assert.throws(()=>store.practice.finish(token,a.attempt.id,0),/another tab/);
    assert.equal(store.practice.answer(token,a.attempt.id,0,question.id,option.id).attempt.version,1);
    const replacement=store.study.begin(token,{requestId:randomUUID(),title:'Replacement',filename:'practice.pdf',bytes:teachingPdf(['Replacement fact with enough text.']),replaceId:s.documentId,expectedRevision:s.id}).revision;
    store.study.finish(token,replacement.id,[{number:1,text:'Replacement fact with enough text.',quality:'text'}]);
    assert.equal(store.practice.read(token,a.attempt.id).oldSource,true);
    const issue=store.practice.report(token,q,question.id,'Please verify this answer.');store.practice.reviewIssue(issue.id,'annotated','Question may need clarification.','Fixture reviewer');
    assert.equal(store.practice.read(token,a.attempt.id).issues[0].state,'annotated');assert.deepEqual(store.practice.read(token,a.attempt.id).attempt,checked.attempt);
    const draft=store.practice.saveDraft(token,s.id,{question:'Explain this',excerpt:practiceFacts[0],include:false,page:1,version:0});assert.equal(draft.version,1);
    assert.throws(()=>store.practice.saveDraft(token,s.id,{...draft,version:0}),/another tab/);
    const job=store.practice.begin(token,{source:s.id,count:5,focus:null,requestId:randomUUID(),model:'fixture'}).job;
    store.study.delete(token,s.documentId);store.practice.complete(token,job.id,practiceOutput);
    assert.throws(()=>store.practice.read(token,a.attempt.id),/not found/);assert.throws(()=>store.practice.draft(token,s.id),/not found/);assert.equal(store.practice.issueQueue().length,0);
  }finally{store.close();}
});
test('reservations release on failure/cancel/zero output; successful source charges once and final daily slot cannot oversubscribe',()=>{
  const store=createStore(':memory:');try{
    const token=store.createGoogle(crypto.randomUUID(), 'UTC').token,s=seed(store,token);
    const begin=()=>store.practice.begin(token,{source:s.id,count:5,focus:null,requestId:randomUUID(),model:'fixture'});
    let job=begin().job;assert.equal(store.practice.list(token,s.id).documentsRemaining,2);
    assert.throws(()=>begin(),/active/);store.practice.end(token,job.id,'cancelled','Cancelled');store.practice.complete(token,job.id,practiceOutput);
    assert.equal(store.practice.list(token,s.id).quizzes.length,0);assert.equal(store.practice.list(token,s.id).documentsRemaining,3);
    job=begin().job;store.practice.complete(token,job.id,{questions:[]});assert.equal(store.practice.list(token,s.id).documentsRemaining,3);
    generated(store,token,s.id);generated(store,token,s.id);assert.equal(store.practice.list(token,s.id).documentsRemaining,2);assert.throws(()=>begin(),/attempt budget/);
    for(let i=0;i<2;i++)generated(store,token,seed(store,token,String(i)).id);
    const fourth=seed(store,token,'fourth');assert.throws(()=>store.practice.begin(token,{source:fourth.id,count:5,focus:null,requestId:randomUUID(),model:'fixture'}),/three-source/);
    assert.equal(store.practice.list(token,s.id).quizzes.length,2);
  }finally{store.close();}
});
test('UTC reservation remains in original day and expired generation cannot publish',()=>{
  const db=new DatabaseSync(':memory:');db.exec("PRAGMA foreign_keys=ON; CREATE TABLE students(id TEXT PRIMARY KEY); INSERT INTO students VALUES ('owner'); CREATE TABLE study_documents(id TEXT PRIMARY KEY,current TEXT); INSERT INTO study_documents VALUES ('doc','source'); CREATE TABLE study_revisions(id TEXT PRIMARY KEY,owner TEXT,document TEXT,hash TEXT,pages TEXT,title TEXT,state TEXT);");db.prepare('INSERT INTO study_revisions VALUES (?,?,?,?,?,?,?)').run('source','owner','doc','hash',JSON.stringify(pages),'Fixture','source-ready');
  let now=Date.parse('2026-10-05T23:59:59Z');const store=createPracticeStore(db,()=>({id:'owner'}),()=>now);
  try{const job=store.begin('token',{source:'source',count:5,focus:null,requestId:randomUUID(),model:'fixture'}).job;now+=2000;store.complete('token',job.id,practiceOutput);assert.equal(store.list('token','source').documentsRemaining,3);assert.equal((db.prepare('SELECT day FROM practice_usage').get() as {day:string}).day,'2026-10-05');const next=store.begin('token',{source:'source',count:5,focus:null,requestId:randomUUID(),model:'fixture'}).job;now+=121000;store.complete('token',next.id,practiceOutput);assert.equal(store.list('token','source').quizzes.length,1);assert.equal(store.list('token','source').jobs[0].state,'failed');}finally{db.close();}
});
test('Ask AI preview excludes unchecked excerpt; provider receives only selected text and never tools or unrelated records',async()=>{
  assert.equal(askPayload('Physics',1,{question:'Explain pressure',excerpt:'private excerpt',include:false}),'Question:\nExplain pressure\n\nSource: Physics\nPage: 1');
  const old={key:process.env.OPENAI_API_KEY,model:process.env.STUDYPILOT_QUIZ_MODEL,provider:process.env.STUDYPILOT_QUIZ_AI};
  process.env.OPENAI_API_KEY='fixture-not-a-real-key';process.env.STUDYPILOT_QUIZ_MODEL='fixture-model';process.env.STUDYPILOT_QUIZ_AI='openai';
  try {
    const result=await generateQuiz(pages,5,async(url,init)=>{
      assert.equal(url,'https://api.openai.com/v1/responses');const body=JSON.parse(init!.body as string);
      assert.equal(body.store,false);assert.equal(body.tools,undefined);
      assert.deepEqual(JSON.parse(body.input),{requestedQuestions:5,pages:pages.map(p=>({page:p.number,text:p.text}))});
      return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(practiceOutput)}]}]});
    });
    assert.deepEqual(result,practiceOutput);
    await assert.rejects(generateQuiz(pages,5,async()=>Response.json({}, {status:429})),/provider is at its limit/);
    await assert.rejects(generateQuiz(pages,5,async()=>Response.json({status:'incomplete'})),/incomplete/);
  } finally {
    for(const [key,value]of Object.entries({OPENAI_API_KEY:old.key,STUDYPILOT_QUIZ_MODEL:old.model,STUDYPILOT_QUIZ_AI:old.provider})){if(value===undefined)delete process.env[key];else process.env[key]=value;}
  }
});

test('two independent writers cannot both consume the final document slot; attempts survive reopen',async()=>{
  const path=resolve('.data',`practice-race-${randomUUID()}.sqlite`),store=createStore(path);
  try {
    const token=store.createGoogle(crypto.randomUUID(), 'UTC').token;
    generated(store,token,seed(store,token,'one').id);generated(store,token,seed(store,token,'two').id);
    const candidates=[seed(store,token,'three').id,seed(store,token,'four').id];
    const script="import {createStore} from './backend/lib/store.ts'; import {practiceOutput} from './tests/helpers/practice-fixture.ts'; import {randomUUID} from 'node:crypto'; const s=createStore(process.env.TEST_DB); try{const j=s.practice.begin(process.env.TEST_TOKEN,{source:process.env.TEST_SOURCE,count:5,focus:null,requestId:randomUUID(),model:'fixture'}).job;s.practice.complete(process.env.TEST_TOKEN,j.id,practiceOutput);console.log('accepted');}catch{console.log('rejected');}finally{s.close();}";
    const run=promisify(execFile),results=await Promise.all(candidates.map(source=>run(process.execPath,['--import','tsx','--input-type=module','-e',script],{cwd:process.cwd(),env:{...process.env,TEST_DB:path,TEST_TOKEN:token,TEST_SOURCE:source}})));
    assert.equal(results.filter(r=>r.stdout.trim()==='accepted').length,1);
    assert.equal(store.practice.list(token,candidates[0]).documentsRemaining,0);
    const winner=candidates.find(id=>store.practice.list(token,id).quizzes.length)!;
    const attempt=store.practice.start(token,store.practice.list(token,winner).quizzes[0].id,randomUUID());
    const reopened=createStore(path);try{assert.deepEqual(reopened.practice.read(token,attempt.attempt.id),attempt);}finally{reopened.close();}
  }finally{store.close();for(const suffix of ['','-wal','-shm'])rmSync(path+suffix,{force:true});}
});
