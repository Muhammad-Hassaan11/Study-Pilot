import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { applyMutation, initialData, type Mutation, type StudyData } from './model';
import { applyFixedGrading, FIXED_GRADING_ID } from './fixed-grading';
import { materialize } from './academic-data';
import { StoreError } from './store-error';
import { createSocialStore, type SocialPolicy } from './social-store';
import { createStudyStore } from './study-store';
import { createPracticeStore } from './practice-store';

export { StoreError } from './store-error';
export function createStore(path: string, policy: SocialPolicy = { recoveryDays: Number(process.env.STUDYPILOT_RECOVERY_DAYS), operator: process.env.STUDYPILOT_REPORT_OPERATOR, workflow: process.env.STUDYPILOT_MODERATOR_KEY ? 'Private operator queue' : '', appealsEmail:process.env.STUDYPILOT_APPEALS_EMAIL, production: process.env.NODE_ENV === 'production' }) {
  if (path !== ':memory:') mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS students (id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, student TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS google_students (identity TEXT PRIMARY KEY, student TEXT NOT NULL UNIQUE REFERENCES students(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS web_legacy_imports (proof TEXT PRIMARY KEY, source TEXT NOT NULL REFERENCES students(id), destination TEXT NOT NULL REFERENCES students(id), expires INTEGER NOT NULL, fingerprint TEXT NOT NULL DEFAULT '', receipt TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS requests (student TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, id TEXT NOT NULL, PRIMARY KEY(student,id));`);
  const hash = (token: string) => createHash('sha256').update(token).digest('hex');
  function student(token: string) {
    const row = db.prepare('SELECT students.id, students.data FROM sessions JOIN students ON students.id=sessions.student WHERE token=? AND expires>?').get(hash(token), Date.now()) as { id: string; data: string } | undefined;
    if (!row || !db.prepare('SELECT 1 FROM google_students WHERE student=?').get(row.id)) throw new StoreError('Your session has ended or requires Google sign-in. Existing legacy data is retained for migration.', 401);
    if (db.prepare('SELECT 1 FROM account_blocks WHERE student=?').get(row.id)) throw new StoreError('This account is blocked. Contact the appeals address on the community rules page.',403);
    const saved = JSON.parse(row.data) as StudyData;
    const upgraded = applyFixedGrading(materialize(saved));
    const serialized = JSON.stringify(upgraded);
    if (serialized !== row.data) { db.prepare('UPDATE students SET data=? WHERE id=?').run(serialized,row.id); row.data = serialized; }
    return row;
  }
  const social = createSocialStore(db,student,policy);
  const study = createStudyStore(db,student);
  const practice = createPracticeStore(db,student);
  return {
    social,
    study,
    practice,
    // Called only after the server verifies the Google identity with Supabase Auth.
    createGoogle(identity: string, timezone: string, legacyToken='') {
      if(!identity)throw new StoreError('Verified Google identity required.',401);
      const existing=db.prepare('SELECT student FROM google_students WHERE identity=?').get(identity) as {student:string}|undefined;
      const legacy=db.prepare('SELECT student FROM sessions WHERE token=? AND expires>?').get(hash(legacyToken),Date.now()) as {student:string}|undefined;
      const unlinked=legacy&&!db.prepare('SELECT 1 FROM google_students WHERE student=?').get(legacy.student);
      const collision=existing&&unlinked&&existing.student!==legacy.student;
      const proof=collision?randomBytes(32).toString('hex'):'';
      const owner=existing?.student||(unlinked?legacy!.student:randomUUID()),token=randomBytes(32).toString('hex');
      db.exec('BEGIN IMMEDIATE');try{
        db.prepare('INSERT OR IGNORE INTO students VALUES (?,?)').run(owner,JSON.stringify(applyFixedGrading(initialData(timezone))));
        db.prepare('INSERT OR IGNORE INTO google_students VALUES (?,?)').run(identity,owner);
        db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(hash(token),owner,Date.now()+3600000);
        if(collision)db.prepare('INSERT INTO web_legacy_imports(proof,source,destination,expires) VALUES (?,?,?,?)').run(hash(proof),legacy!.student,owner,Date.now()+3600000);
        db.exec('COMMIT');return {token,importProof:proof,data:JSON.parse((db.prepare('SELECT data FROM students WHERE id=?').get(owner) as {data:string}).data) as StudyData};
      }catch(error){db.exec('ROLLBACK');throw error;}
    },
    googleIdentity(token:string){const row=student(token);return (db.prepare('SELECT identity FROM google_students WHERE student=?').get(row.id) as {identity:string}).identity;},
    previewLegacyImport(token:string,proof:string){
      const destination=student(token).id;
      const row=db.prepare('SELECT source,destination,expires,receipt FROM web_legacy_imports WHERE proof=?').get(hash(proof)) as {source:string;destination:string;expires:number;receipt:string}|undefined;
      if(!row||row.destination!==destination||row.expires<Date.now())throw new StoreError('Import proof expired. Reopen the original session and sign in again.',403);
      const sourceBytes=(db.prepare('SELECT data FROM students WHERE id=?').get(row.source) as {data:string}).data;
      const destinationBytes=(db.prepare('SELECT data FROM students WHERE id=?').get(destination) as {data:string}).data;
      const roomBytes=(db.prepare('SELECT data FROM rooms ORDER BY id').all() as {data:string}[]).filter(r=>(JSON.parse(r.data) as {members:{id:string}[]}).members.some(m=>m.id===row.source)).map(r=>r.data);
      const fingerprint=createHash('sha256').update(JSON.stringify([sourceBytes,destinationBytes,roomBytes])).digest('hex');
      db.prepare('UPDATE web_legacy_imports SET fingerprint=? WHERE proof=? AND receipt=?').run(fingerprint,hash(proof),'');
      const source=JSON.parse(sourceBytes) as StudyData;
      return {periods:source.periods.length,courses:source.courses.length,slots:source.slots.length,deadlines:source.deadlines.length,attendance:source.classOccurrences.length,assessments:source.assessments.length,gradingRules:source.gradeRules.length,rooms:roomBytes.length,sourceRetained:true,complete:!!row.receipt};
    },
    commitLegacyImport(token:string,proof:string){
      const destination=student(token).id;
      db.exec('BEGIN IMMEDIATE');try{
        const row=db.prepare('SELECT source,destination,expires,fingerprint,receipt FROM web_legacy_imports WHERE proof=?').get(hash(proof)) as {source:string;destination:string;expires:number;fingerprint:string;receipt:string}|undefined;
        if(!row||row.destination!==destination||row.expires<Date.now())throw new StoreError('Import proof expired. Reopen the original session and sign in again.',403);
        if(row.receipt){db.exec('COMMIT');return JSON.parse(row.receipt);}
        const sourceBytes=(db.prepare('SELECT data FROM students WHERE id=?').get(row.source) as {data:string}).data;
        const targetBytes=(db.prepare('SELECT data FROM students WHERE id=?').get(destination) as {data:string}).data;
        const roomBytes=(db.prepare('SELECT data FROM rooms ORDER BY id').all() as {data:string}[]).filter(r=>(JSON.parse(r.data) as {members:{id:string}[]}).members.some(m=>m.id===row.source)).map(r=>r.data);
        if(!row.fingerprint||row.fingerprint!==createHash('sha256').update(JSON.stringify([sourceBytes,targetBytes,roomBytes])).digest('hex'))throw new StoreError('The import changed. Refresh the preview before confirming.',409);
        const source=JSON.parse(sourceBytes) as StudyData;
        const target=JSON.parse(targetBytes) as StudyData;
        const mapping=new Map<string,string>([[row.source,destination]]);
        const collect=(value:unknown):void=>{if(Array.isArray(value)){value.forEach(collect);return;}if(value&&typeof value==='object')for(const [key,entry] of Object.entries(value)){if(['id','familyId'].includes(key)&&typeof entry==='string'&&entry&&!mapping.has(entry))mapping.set(entry,randomUUID());collect(entry);}};
        collect(source);
        const remap=(value:unknown):unknown=>{if(typeof value==='string')return mapping.get(value)||value;if(Array.isArray(value))return value.map(remap);if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,entry])=>[mapping.get(key)||key,remap(entry)]));return value;};
        const imported=remap(source) as StudyData;
        const merged:StudyData={...target,revision:target.revision+1,periods:[...target.periods,...imported.periods],courses:[...target.courses,...imported.courses],slots:[...target.slots,...imported.slots],deadlines:[...target.deadlines,...imported.deadlines],classOccurrences:[...target.classOccurrences,...imported.classOccurrences],assessments:[...target.assessments,...imported.assessments],gradeRules:[...target.gradeRules,...imported.gradeRules]};
        db.prepare('UPDATE students SET data=? WHERE id=?').run(JSON.stringify(merged),destination);
        let rooms=0;
        for(const record of db.prepare('SELECT id,data FROM rooms').all() as {id:string;data:string}[]){
          const room=JSON.parse(record.data) as {creator:string;members:{id:string;name:string;role?:'admin'|'member'}[];tasks:{owner:string;credit:string;actor:string}[];library:{author:string;editor:string}[];transfer?:{sender:string;recipient:string}};
          if(!room.members.some(m=>m.id===row.source))continue;
          const oldMember=room.members.find(m=>m.id===row.source)!;
          room.members=room.members.filter(m=>m.id!==row.source);
          if(!room.members.some(m=>m.id===destination))room.members.push({...oldMember,id:destination});
          else if(oldMember.role==='admin')room.members=room.members.map(m=>m.id===destination?{...m,role:'admin'}:m);
          if(room.creator===row.source)room.creator=destination;
          for(const task of room.tasks)for(const field of ['owner','credit','actor'] as const)if(task[field]===row.source)task[field]=destination;
          for(const item of room.library)for(const field of ['author','editor'] as const)if(item[field]===row.source)item[field]=destination;
          if(room.transfer){if(room.transfer.sender===row.source)room.transfer.sender=destination;if(room.transfer.recipient===row.source)room.transfer.recipient=destination;}
          db.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(room),record.id);rooms++;
        }
        for(const table of ['room_messages','room_activity'] as const){for(const record of db.prepare(`SELECT id,data FROM ${table}`).all() as {id:string;data:string}[]){const value=JSON.parse(record.data) as Record<string,unknown>;for(const field of ['author','actor'])if(value[field]===row.source)value[field]=destination;db.prepare(`UPDATE ${table} SET data=? WHERE id=?`).run(JSON.stringify(value),record.id);}}
        const result={complete:true,courses:source.courses.length,rooms,sourceRetained:true};
        db.prepare('UPDATE web_legacy_imports SET receipt=? WHERE proof=?').run(JSON.stringify(result),hash(proof));
        db.exec('COMMIT');return result;
      }catch(error){db.exec('ROLLBACK');throw error;}
    },

    read(token: string): StudyData { return JSON.parse(student(token).data); },
    mutate(token: string, requestId: string, revision: number, mutation: Mutation): StudyData {
      db.exec('BEGIN IMMEDIATE');
      try {
        const row = student(token), current: StudyData = JSON.parse(row.data);
        if (db.prepare('SELECT 1 FROM requests WHERE student=? AND id=?').get(row.id, requestId)) { db.exec('COMMIT'); return current; }
        if (current.revision !== revision) throw new StoreError('Your workspace changed in another tab. Reload the latest data, review your draft, then save again.', 409);
        let data: StudyData;
        try {
          if (mutation.kind === 'rule' || mutation.kind === 'assign-rule') throw new Error('The grading scale is fixed and cannot be changed.');
          if (mutation.kind === 'semester-goal' && mutation.payload.ruleId !== FIXED_GRADING_ID && mutation.payload.value !== '') throw new Error('Semester GPA uses the fixed 4.00 grading scale.');
          data = applyFixedGrading(applyMutation(current, mutation));
        } catch (error) { throw new StoreError(error instanceof Error ? error.message : 'Invalid input.', 400); }
        db.prepare('UPDATE students SET data=? WHERE id=?').run(JSON.stringify(data), row.id);
        db.prepare('INSERT INTO requests VALUES (?,?)').run(row.id, requestId);
        db.exec('COMMIT'); return data;
      } catch (error) { db.exec('ROLLBACK'); throw error; }
    },
    signout(token: string) { db.prepare('DELETE FROM sessions WHERE token=?').run(hash(token)); },
    delete(token: string) { social.guardDeletion(token); const row = student(token); db.prepare('DELETE FROM students WHERE id=?').run(row.id); },
    close() { db.close(); }
  };
}
let store: ReturnType<typeof createStore> | undefined;
export function getStore() { return store ??= createStore(process.env.STUDYPILOT_DB_PATH || '.data/studypilot.sqlite'); }
