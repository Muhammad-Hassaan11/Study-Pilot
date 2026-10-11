import type { DatabaseSync } from 'node:sqlite';
import { randomInt, randomUUID } from 'node:crypto';
import { StoreError } from './store-error';
import { PRACTICE_LIMITS, scoreQuiz, type AskDraft, type Attempt, type GenerationJob, type PracticeLibrary, type PracticeView, type Quiz } from './practice-types';
import type { StudyPage } from './study-types';
import { validateQuiz } from './quiz-validation';

type Source = { id:string; owner:string; document:string; hash:string; pages:string; title:string; state:string };
type Job = GenerationJob & { owner:string; count:number; focus:number|null; model:string; reservation:string|null };
const utcDay = (now:number) => new Date(now).toISOString().slice(0,10);
function requestId(id:unknown) { if (typeof id !== 'string' || !/^[a-zA-Z0-9-]{8,64}$/.test(id)) throw new StoreError('Invalid operation identifier.',400); return id; }
export function practiceReportingEnabled() { return (process.env.STUDYPILOT_MODERATOR_KEY?.length || 0) >= 32 && !!process.env.STUDYPILOT_REPORT_OPERATOR?.trim(); }
export function createPracticeStore(db:DatabaseSync, student:(token:string)=>{id:string}, clock=Date.now) {
  db.exec(`CREATE TABLE IF NOT EXISTS practice_jobs (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    source TEXT NOT NULL REFERENCES study_revisions(id) ON DELETE CASCADE,
    count INTEGER NOT NULL, focus INTEGER, model TEXT NOT NULL, reservation TEXT,
    state TEXT NOT NULL, error TEXT NOT NULL, quiz TEXT, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS practice_usage (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    source TEXT NOT NULL, hash TEXT NOT NULL, day TEXT NOT NULL, state TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS practice_compute (
    owner TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, day TEXT NOT NULL, hash TEXT NOT NULL,
    count INTEGER NOT NULL, PRIMARY KEY(owner,day,hash));
    CREATE TABLE IF NOT EXISTS practice_receipts (
    owner TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, request TEXT NOT NULL,
    kind TEXT NOT NULL, target TEXT NOT NULL, result TEXT NOT NULL, PRIMARY KEY(owner,request));
    CREATE TABLE IF NOT EXISTS practice_quizzes (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    source TEXT NOT NULL REFERENCES study_revisions(id) ON DELETE CASCADE, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS practice_attempts (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    quiz TEXT NOT NULL REFERENCES practice_quizzes(id) ON DELETE CASCADE, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS practice_drafts (
    owner TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    source TEXT NOT NULL REFERENCES study_revisions(id) ON DELETE CASCADE, data TEXT NOT NULL,
    PRIMARY KEY(owner,source));
    CREATE TABLE IF NOT EXISTS practice_issues (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    quiz TEXT NOT NULL REFERENCES practice_quizzes(id) ON DELETE CASCADE, question TEXT NOT NULL,
    reason TEXT NOT NULL, state TEXT NOT NULL, note TEXT NOT NULL, operator TEXT NOT NULL,
    created INTEGER NOT NULL, reviewed INTEGER, UNIQUE(owner,quiz,question));
    CREATE TRIGGER IF NOT EXISTS practice_source_delete BEFORE DELETE ON study_revisions BEGIN
      UPDATE practice_usage SET state='released' WHERE source=OLD.id AND state='reserved';
    END;
    CREATE INDEX IF NOT EXISTS practice_jobs_owner ON practice_jobs(owner,source);
    CREATE INDEX IF NOT EXISTS practice_quizzes_owner ON practice_quizzes(owner,source);
    CREATE INDEX IF NOT EXISTS practice_attempts_owner ON practice_attempts(owner,quiz);`);
  function transaction<T>(action:()=>T):T { db.exec('BEGIN IMMEDIATE'); try { const result=action(); db.exec('COMMIT');return result; } catch(e){db.exec('ROLLBACK');throw e;} }
  function source(owner:string,id:string):Source {
    const row=db.prepare('SELECT id,owner,document,hash,pages,title,state FROM study_revisions WHERE owner=? AND id=?').get(owner,id) as Source|undefined;
    if(!row)throw new StoreError('Study source not found.',404);return row;
  }
  function quiz(owner:string,id:string):Quiz {
    const row=db.prepare('SELECT data FROM practice_quizzes WHERE owner=? AND id=?').get(owner,id) as {data:string}|undefined;
    if(!row)throw new StoreError('Quiz not found.',404);return JSON.parse(row.data);
  }
  function attempt(owner:string,id:string):Attempt {
    const row=db.prepare('SELECT data FROM practice_attempts WHERE owner=? AND id=?').get(owner,id) as {data:string}|undefined;
    if(!row)throw new StoreError('Attempt not found.',404);return JSON.parse(row.data);
  }
  function receipt(owner:string,id:string,kind:string,target:string) {
    requestId(id);const row=db.prepare('SELECT * FROM practice_receipts WHERE owner=? AND request=?').get(owner,id) as {kind:string;target:string;result:string}|undefined;
    if(row && (row.kind!==kind || row.target!==target))throw new StoreError('Operation identifier belongs to different input.',409);
    return row?.result;
  }
  function record(owner:string,id:string,kind:string,target:string,result:string){db.prepare('INSERT INTO practice_receipts VALUES (?,?,?,?,?)').run(owner,id,kind,target,result);}
  function expire(owner:string) {
    const stale=db.prepare("SELECT reservation FROM practice_jobs WHERE owner=? AND state='generating' AND created<?").all(owner,clock()-120_000) as {reservation:string|null}[];
    for(const job of stale)if(job.reservation)db.prepare("UPDATE practice_usage SET state='released' WHERE id=? AND state='reserved'").run(job.reservation);
    db.prepare("UPDATE practice_jobs SET state='failed',error='Generation was interrupted. Generate again explicitly; saved quizzes remain available.' WHERE owner=? AND state='generating' AND created<?").run(owner,clock()-120_000);
  }
  function view(owner:string,id:string):PracticeView {
    const a=attempt(owner,id),q=quiz(owner,a.quiz),s=source(owner,q.source);
    const current=db.prepare('SELECT current FROM study_documents WHERE id=?').get(s.document) as {current:string};
    const issues=db.prepare('SELECT question,state,note FROM practice_issues WHERE quiz=?').all(q.id) as PracticeView['issues'];
    return {attempt:a,quiz:{...q,questions:q.questions.map(({correctId,explanation,citations,...question})=>({...question,options:a.order[question.id].map(id=>question.options.find(o=>o.id===id)!),...(a.finished || a.answers[question.id]?{feedback:{correctId,explanation,citations}}:{})}))},score:a.finished?scoreQuiz(q,a.answers):null,oldSource:current.current!==s.id,issues};
  }
  return {
    list(token:string,sourceId:string):PracticeLibrary {
      const owner=student(token).id;source(owner,sourceId);expire(owner);
      const quizzes=(db.prepare('SELECT data FROM practice_quizzes WHERE owner=? AND source=? ORDER BY rowid DESC').all(owner,sourceId) as {data:string}[]).map(r=>JSON.parse(r.data) as Quiz);
      const attempts=(db.prepare('SELECT a.data FROM practice_attempts a JOIN practice_quizzes q ON q.id=a.quiz WHERE a.owner=? AND q.source=? ORDER BY a.rowid DESC LIMIT 100').all(owner,sourceId) as {data:string}[]).map(r=>JSON.parse(r.data) as Attempt);
      const used=db.prepare("SELECT COUNT(*) AS n FROM practice_usage WHERE owner=? AND day=? AND state IN ('reserved','committed')").get(owner,utcDay(clock())) as {n:number};
      const compute=db.prepare('SELECT COALESCE(SUM(count),0) AS n FROM practice_compute WHERE owner=? AND day=?').get(owner,utcDay(clock())) as {n:number};
      return {quizzes:quizzes.map(q=>({id:q.id,version:q.version,created:q.created,count:q.questions.length,source:q.source})),attempts:attempts.map(a=>({id:a.id,quiz:a.quiz,finished:a.finished,created:a.created})),jobs:db.prepare('SELECT id,source,state,error,quiz,created FROM practice_jobs WHERE owner=? AND source=? ORDER BY created DESC,rowid DESC LIMIT 10').all(owner,sourceId) as GenerationJob[],documentsRemaining:Math.max(0,3-used.n),attemptsRemaining:Math.max(0,8-compute.n),resetsAt:Date.parse(utcDay(clock()))+86400000};
    },
    begin(token:string,input:{source:string;count:number;focus:number|null;requestId:string;model:string}) {
      return transaction(()=>{
        const owner=student(token).id,s=source(owner,input.source);expire(owner);
        if(!Number.isInteger(input.count)||input.count<1||input.count>10)throw new StoreError('Choose 1 to 10 questions.',400);
        if(input.focus!==null && (!Number.isInteger(input.focus)||input.focus<1))throw new StoreError('Choose a valid source page.',400);
        const target=JSON.stringify([s.id,input.count,input.focus]),prior=receipt(owner,input.requestId,'generate',target);
        if(prior){const job=db.prepare('SELECT * FROM practice_jobs WHERE owner=? AND id=?').get(owner,prior) as Job|undefined;if(!job)throw new StoreError('This generation was deleted. Start a new operation.',410);return {job,pages:[] as StudyPage[],reused:true};}
        if(!['source-ready','partial'].includes(s.state))throw new StoreError('This source has insufficient readable text for a quiz.',422);
        const pages=(JSON.parse(s.pages) as StudyPage[]).filter(p=>p.quality==='text'&&(input.focus===null||p.number===input.focus));
        if(!pages.length||pages.reduce((n,p)=>n+p.text.trim().length,0)<30)throw new StoreError('There is insufficient readable content in this selection.',422);
        if(pages.reduce((n,p)=>n+p.text.length,0)>PRACTICE_LIMITS.inputCharacters)throw new StoreError('Selected text exceeds 60,000 characters. Choose a single page or upload a smaller source; nothing was truncated.',413);
        if(db.prepare("SELECT 1 FROM practice_jobs WHERE owner=? AND state='generating'").get(owner))throw new StoreError('Wait for or cancel your active quiz generation.',409);
        const day=utcDay(clock());
        const used=db.prepare('SELECT COALESCE(SUM(count),0) AS n FROM practice_compute WHERE owner=? AND day=?').get(owner,day) as {n:number};
        const perSource=db.prepare('SELECT count AS n FROM practice_compute WHERE owner=? AND day=? AND hash=?').get(owner,day,s.hash) as {n:number}|undefined;
        const global=db.prepare('SELECT COALESCE(SUM(count),0) AS n FROM practice_compute WHERE day=?').get(day) as {n:number};
        if(used.n>=8||(perSource?.n||0)>=4)throw new StoreError('Generation attempt budget reached (8 per day, 4 per source). Saved quizzes and retries remain available.',429);
        if(global.n>=100)throw new StoreError('The server daily generation budget is exhausted. Saved quizzes and Ask AI remain available.',429);
        let reservation:string|null=null;
        if(!db.prepare("SELECT 1 FROM practice_usage WHERE owner=? AND hash=? AND state='committed'").get(owner,s.hash)) {
          const slots=db.prepare("SELECT COUNT(*) AS n FROM practice_usage WHERE owner=? AND day=? AND state IN ('reserved','committed')").get(owner,day) as {n:number};
          if(slots.n>=3)throw new StoreError('Today’s three-source AI allowance is exhausted. Saved quizzes and retries remain available.',429);
          reservation=randomUUID();db.prepare('INSERT INTO practice_usage VALUES (?,?,?,?,?,?)').run(reservation,owner,s.id,s.hash,day,'reserved');
        }
        const id=randomUUID(),created=clock();
        db.prepare('INSERT INTO practice_compute VALUES (?,?,?,1) ON CONFLICT(owner,day,hash) DO UPDATE SET count=count+1').run(owner,day,s.hash);
        db.prepare('INSERT INTO practice_jobs VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(id,owner,s.id,input.count,input.focus,input.model,reservation,'generating','',null,created);
        record(owner,input.requestId,'generate',target,id);
        return {job:db.prepare('SELECT * FROM practice_jobs WHERE id=?').get(id) as Job,pages,reused:false};
      });
    },
    complete(token:string,id:string,value:unknown) {
      return transaction(()=>{
        const owner=student(token).id;expire(owner);
        const job=db.prepare('SELECT * FROM practice_jobs WHERE owner=? AND id=?').get(owner,id) as Job|undefined;
        if(!job||job.state!=='generating')return;
        const s=source(owner,job.source),pages=(JSON.parse(s.pages) as StudyPage[]).filter(p=>job.focus===null||p.number===job.focus);
        const questions=validateQuiz(value,pages,job.count);
        if(!questions.length){db.prepare("UPDATE practice_jobs SET state='insufficient',error='The source did not support a defensible quiz. No questions were invented.' WHERE id=?").run(id);if(job.reservation)db.prepare("UPDATE practice_usage SET state='released' WHERE id=?").run(job.reservation);return;}
        const version=(db.prepare('SELECT COUNT(*) AS n FROM practice_quizzes WHERE source=?').get(s.id) as {n:number}).n+1;
        const q:Quiz={id:randomUUID(),source:s.id,version,created:clock(),requested:job.count,focus:job.focus,questions,model:job.model};
        db.prepare('INSERT INTO practice_quizzes VALUES (?,?,?,?)').run(q.id,owner,s.id,JSON.stringify(q));
        db.prepare("UPDATE practice_jobs SET state='ready',quiz=? WHERE id=?").run(q.id,id);
        if(job.reservation)db.prepare("UPDATE practice_usage SET state='committed' WHERE id=? AND state='reserved'").run(job.reservation);
      });
    },
    end(token:string,id:string,state:'failed'|'cancelled',error:string) {
      return transaction(()=>{const owner=student(token).id;const job=db.prepare('SELECT * FROM practice_jobs WHERE owner=? AND id=?').get(owner,id) as Job|undefined;if(!job)throw new StoreError('Generation not found.',404);if(job.state!=='generating')return;db.prepare('UPDATE practice_jobs SET state=?,error=? WHERE id=?').run(state,error.slice(0,500),id);if(job.reservation)db.prepare("UPDATE practice_usage SET state='released' WHERE id=? AND state='reserved'").run(job.reservation);});
    },
    start(token:string,quizId:string,id:string) {
      return transaction(()=>{
        const owner=student(token).id,q=quiz(owner,quizId),prior=receipt(owner,id,'attempt',quizId);if(prior)return view(owner,prior);
        if((db.prepare('SELECT COUNT(*) AS n FROM practice_attempts WHERE owner=?').get(owner) as {n:number}).n>=1000)throw new StoreError('Attempt storage is full. Delete a study document to make room.',409);
        const order:Record<string,string[]>={};for(const question of q.questions){const ids=question.options.map(o=>o.id);for(let i=ids.length-1;i>0;i--){const j=randomInt(i+1);[ids[i],ids[j]]=[ids[j],ids[i]];}order[question.id]=ids;}
        const a:Attempt={id:randomUUID(),quiz:q.id,version:0,finished:false,created:clock(),answers:{},order};
        db.prepare('INSERT INTO practice_attempts VALUES (?,?,?,?)').run(a.id,owner,q.id,JSON.stringify(a));record(owner,id,'attempt',quizId,a.id);return view(owner,a.id);
      });
    },
    read(token:string,id:string){return view(student(token).id,id);},
    answer(token:string,id:string,version:number,questionId:string,optionId:string) {
      return transaction(()=>{const owner=student(token).id,a=attempt(owner,id),q=quiz(owner,a.quiz),question=q.questions.find(q=>q.id===questionId);
        if(!question||!question.options.some(o=>o.id===optionId))throw new StoreError('Choose a valid answer.',400);
        if(a.answers[questionId]===optionId)return view(owner,id);
        if(a.version!==version)throw new StoreError('This attempt changed in another tab. Reload the saved attempt.',409);
        if(a.finished||a.answers[questionId])throw new StoreError('Checked answers are final for this attempt. Retry the quiz for a fresh attempt.',409);
        a.answers[questionId]=optionId;a.version++;db.prepare('UPDATE practice_attempts SET data=? WHERE id=?').run(JSON.stringify(a),id);return view(owner,id);
      });
    },
    finish(token:string,id:string,version:number) {
      return transaction(()=>{const owner=student(token).id,a=attempt(owner,id);if(a.finished)return view(owner,id);if(a.version!==version)throw new StoreError('This attempt changed in another tab. Reload before finishing.',409);a.finished=true;a.version++;db.prepare('UPDATE practice_attempts SET data=? WHERE id=?').run(JSON.stringify(a),id);return view(owner,id);});
    },
    draft(token:string,sourceId:string):AskDraft|null {const owner=student(token).id;source(owner,sourceId);const row=db.prepare('SELECT data FROM practice_drafts WHERE owner=? AND source=?').get(owner,sourceId) as {data:string}|undefined;return row?JSON.parse(row.data):null;},
    saveDraft(token:string,sourceId:string,draft:AskDraft) {
      return transaction(()=>{const owner=student(token).id,s=source(owner,sourceId);if(typeof draft.question!=='string'||draft.question.length>4000||typeof draft.excerpt!=='string'||draft.excerpt.length>8000||typeof draft.include!=='boolean'||!Number.isInteger(draft.page)||!(JSON.parse(s.pages) as StudyPage[]).some(p=>p.number===draft.page)||!Number.isInteger(draft.version))throw new StoreError('Question limit is 4,000 characters; excerpt limit is 8,000. Choose a valid source page.',400);
        const row=db.prepare('SELECT data FROM practice_drafts WHERE owner=? AND source=?').get(owner,sourceId) as {data:string}|undefined,current:AskDraft|null=row?JSON.parse(row.data):null;
        if((current?.version||0)!==draft.version)throw new StoreError('This draft changed in another tab. Your edits are kept here; reload the saved draft to resolve.',409);
        const next={question:draft.question,excerpt:draft.excerpt,include:draft.include,page:draft.page,version:draft.version+1};db.prepare('INSERT INTO practice_drafts VALUES (?,?,?) ON CONFLICT(owner,source) DO UPDATE SET data=excluded.data').run(owner,sourceId,JSON.stringify(next));return next;
      });
    },
    report(token:string,quizId:string,questionId:string,reason:string) {
      const owner=student(token).id,q=quiz(owner,quizId);if(!q.questions.some(p=>p.id===questionId)||typeof reason!=='string'||reason.trim().length<5||reason.length>2000)throw new StoreError('Describe the issue in 5 to 2,000 characters.',400);
      const prior=db.prepare('SELECT id FROM practice_issues WHERE owner=? AND quiz=? AND question=?').get(owner,quizId,questionId) as {id:string}|undefined;if(prior)return prior;
      const id=randomUUID();db.prepare('INSERT INTO practice_issues VALUES (?,?,?,?,?,?,?,?,?,?)').run(id,owner,quizId,questionId,reason.trim(),'pending','','',clock(),null);return {id};
    },
    issueQueue(){return (db.prepare('SELECT * FROM practice_issues ORDER BY created DESC LIMIT 100').all() as {id:string;owner:string;quiz:string;question:string;reason:string;state:string;note:string;operator:string;created:number}[]).map(r=>{const q=quiz(r.owner,r.quiz);return {...r,content:{quizVersion:q.version,source:q.source,question:q.questions.find(p=>p.id===r.question)}};});},
    reviewIssue(id:string,state:string,note:string,operator:string){if(!['annotated','dismissed'].includes(state)||!note.trim()||note.length>2000||!operator)throw new StoreError('Choose a review outcome and add a note.',400);if(!db.prepare('UPDATE practice_issues SET state=?,note=?,operator=?,reviewed=? WHERE id=?').run(state,note.trim(),operator,clock(),id).changes)throw new StoreError('Issue not found.',404);},
  };
}
