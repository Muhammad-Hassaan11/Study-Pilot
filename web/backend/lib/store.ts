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
      if(existing&&unlinked&&existing.student!==legacy.student)throw new StoreError('This Google account already has a workspace. The legacy workspace remains unchanged; reopen it for an explicit migration preview.',409);
      const owner=existing?.student||(unlinked?legacy!.student:randomUUID()),token=randomBytes(32).toString('hex');
      db.exec('BEGIN IMMEDIATE');try{
        db.prepare('INSERT OR IGNORE INTO students VALUES (?,?)').run(owner,JSON.stringify(applyFixedGrading(initialData(timezone))));
        db.prepare('INSERT OR IGNORE INTO google_students VALUES (?,?)').run(identity,owner);
        db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(hash(token),owner,Date.now()+3600000);
        db.exec('COMMIT');return {token,data:JSON.parse((db.prepare('SELECT data FROM students WHERE id=?').get(owner) as {data:string}).data) as StudyData};
      }catch(error){db.exec('ROLLBACK');throw error;}
    },
    googleIdentity(token:string){const row=student(token);return (db.prepare('SELECT identity FROM google_students WHERE student=?').get(row.id) as {identity:string}).identity;},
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
