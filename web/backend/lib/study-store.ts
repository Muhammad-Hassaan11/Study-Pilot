import type { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import { StoreError } from './store-error';
import { STUDY_LIMITS, type StudyDocument, type StudyLibrary, type StudyPage, type StudyRevision } from './study-types';

type Row = { id: string; owner: string; document: string; hash: string; request: string; filename: string; title: string; size: number; created: number; state: StudyRevision['state']; error: string; pages: string; bytes: Uint8Array };
const day = (now: number) => new Date(now).toISOString().slice(0, 10);
export function createStudyStore(db: DatabaseSync, student: (token: string) => { id: string }, clock = Date.now) {
  db.exec(`CREATE TABLE IF NOT EXISTS study_documents (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    title TEXT NOT NULL, current TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS study_revisions (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    document TEXT NOT NULL REFERENCES study_documents(id) ON DELETE CASCADE,
    hash TEXT NOT NULL, request TEXT NOT NULL, filename TEXT NOT NULL, title TEXT NOT NULL,
    size INTEGER NOT NULL, created INTEGER NOT NULL, state TEXT NOT NULL, error TEXT NOT NULL,
    pages TEXT NOT NULL, bytes BLOB NOT NULL, UNIQUE(owner,request));
    CREATE TABLE IF NOT EXISTS study_attempts (
    owner TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, day TEXT NOT NULL,
    count INTEGER NOT NULL, PRIMARY KEY(owner,day));
    CREATE TABLE IF NOT EXISTS study_upload_requests (
    owner TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, request TEXT NOT NULL,
    revision TEXT NOT NULL, hash TEXT NOT NULL, destination TEXT NOT NULL,
    PRIMARY KEY(owner,request));
    CREATE INDEX IF NOT EXISTS study_owner ON study_revisions(owner,document);`);
  function transaction<T>(action: () => T): T {
    db.exec('BEGIN IMMEDIATE');
    try { const result = action(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  function expire(owner: string) {
    db.prepare("UPDATE study_revisions SET state='failed',error='Processing was interrupted. Upload again to retry.',bytes=X'',size=0 WHERE owner=? AND state='extracting' AND created<?").run(owner, clock() - 120_000);
  }
  function owned(token: string, id: string) {
    const owner = student(token).id; expire(owner);
    const row = db.prepare('SELECT * FROM study_revisions WHERE owner=? AND id=?').get(owner, id) as Row | undefined;
    if (!row) throw new StoreError('Study source not found.', 404);
    return row;
  }
  function revision(row: Row): StudyRevision {
    return { id: row.id, documentId: row.document, title: row.title, filename: row.filename, size: row.size, createdAt: row.created, state: row.state, error: row.error, pages: JSON.parse(row.pages) };
  }
  return {
    list(token: string): StudyLibrary {
      const owner = student(token).id, now = clock(); expire(owner);
      const docs = db.prepare('SELECT * FROM study_documents WHERE owner=? ORDER BY rowid DESC').all(owner) as { id: string; title: string; current: string }[];
      const rows = db.prepare('SELECT id,document,title,filename,size,created,state,error,pages FROM study_revisions WHERE owner=? ORDER BY created DESC,rowid DESC').all(owner) as Row[];
      const used = db.prepare('SELECT count FROM study_attempts WHERE owner=? AND day=?').get(owner, day(now)) as { count: number } | undefined;
      return { documents: docs.map((doc): StudyDocument => ({ id: doc.id, title: doc.title, currentRevision: doc.current, revisions: rows.filter(r => r.document === doc.id).map(revision) })), attemptsRemaining: Math.max(0, STUDY_LIMITS.dailyAttempts - (used?.count || 0)), resetsAt: Date.parse(day(now)) + 86400000 };
    },
    begin(token: string, input: { requestId: string; title: string; filename: string; bytes: Uint8Array; replaceId?: string; expectedRevision?: string }) {
      return transaction(() => {
        const owner = student(token).id, now = clock(); expire(owner);
        if (!/^[a-zA-Z0-9-]{8,64}$/.test(input.requestId)) throw new StoreError('Invalid upload identifier.', 400);
        if (!input.filename.toLowerCase().endsWith('.pdf') || input.bytes.length < 8 || Buffer.from(input.bytes.subarray(0,5)).toString() !== '%PDF-') throw new StoreError('Choose a valid PDF. Export PPT/PPTX presentations to PDF first.', 400);
        if (input.bytes.length > STUDY_LIMITS.bytes) throw new StoreError('PDFs must be at most 10,000,000 bytes.', 413);
        const title = input.title.trim() || input.filename;
        if (title.length > 160 || input.filename.length > 200) throw new StoreError('Use a shorter title or filename.', 400);
        const hash = createHash('sha256').update(input.bytes).digest('hex');
        const receipt = db.prepare('SELECT * FROM study_upload_requests WHERE owner=? AND request=?').get(owner,input.requestId) as { revision: string; hash: string; destination: string } | undefined;
        if (receipt && (receipt.hash !== hash || receipt.destination !== (input.replaceId || ''))) throw new StoreError('This upload identifier was already used for different content.',409);
        const previous = db.prepare('SELECT * FROM study_revisions WHERE owner=? AND id=?').get(owner,receipt?.revision || '') as Row | undefined;
        if (receipt && !previous) throw new StoreError('This upload was deleted. Select the file again to start a new operation.',410);
        if (previous) {
          if (previous.hash !== hash || (input.replaceId && previous.document !== input.replaceId)) throw new StoreError('This upload identifier was already used for different content.', 409);
          return { revision: revision(previous), reused: true };
        }
        if (input.replaceId) {
          const doc = db.prepare('SELECT current FROM study_documents WHERE owner=? AND id=?').get(owner, input.replaceId) as { current: string } | undefined;
          if (!doc) throw new StoreError('Study document not found.', 404);
          if (doc.current !== input.expectedRevision) throw new StoreError('The source changed in another tab. Reload before replacing it.', 409);
        }
        const identical = db.prepare("SELECT * FROM study_revisions WHERE owner=? AND hash=? AND state IN ('source-ready','partial','insufficient') AND (?='' OR document=?) LIMIT 1").get(owner, hash, input.replaceId || '', input.replaceId || '') as Row | undefined;
        if (identical) {
          db.prepare('INSERT INTO study_upload_requests VALUES (?,?,?,?,?)').run(owner,input.requestId,identical.id,hash,input.replaceId || '');
          return { revision: revision(identical), reused: true };
        }
        if (db.prepare("SELECT 1 FROM study_revisions WHERE owner=? AND state='extracting'").get(owner)) throw new StoreError('Wait for or cancel your active source processing.', 409);
        const usage = db.prepare('SELECT COUNT(*) AS count, COALESCE(SUM(size),0) AS size FROM study_revisions WHERE owner=?').get(owner) as { count: number; size: number };
        if (usage.count >= STUDY_LIMITS.revisions || usage.size + input.bytes.length > STUDY_LIMITS.storedBytes) throw new StoreError('Storage limit reached (20 revisions or 100 MB). Delete a document before uploading.', 409);
        const used = db.prepare('SELECT count FROM study_attempts WHERE owner=? AND day=?').get(owner, day(now)) as { count: number } | undefined;
        if ((used?.count || 0) >= STUDY_LIMITS.dailyAttempts) throw new StoreError('Daily extraction attempt limit reached. Saved sources remain available. Resets at 00:00 UTC.', 429);
        const document = input.replaceId || randomUUID(), id = randomUUID();
        if (!input.replaceId) db.prepare('INSERT INTO study_documents VALUES (?,?,?,?)').run(document, owner, title, id);
        db.prepare('INSERT INTO study_revisions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id, owner, document, hash, input.requestId, input.filename, title, input.bytes.length, now, 'extracting', '', '[]', input.bytes);
        db.prepare('INSERT INTO study_upload_requests VALUES (?,?,?,?,?)').run(owner,input.requestId,id,hash,input.replaceId || '');
        db.prepare('INSERT INTO study_attempts VALUES (?,?,1) ON CONFLICT(owner,day) DO UPDATE SET count=count+1').run(owner, day(now));
        return { revision: revision(db.prepare('SELECT * FROM study_revisions WHERE id=?').get(id) as Row), reused: false };
      });
    },
    source(token: string, id: string) { return owned(token, id); },
    finish(token: string, id: string, pages: StudyPage[]) {
      return transaction(() => {
        const row = owned(token, id);
        if (row.state !== 'extracting') return;
        if (!pages.length || pages.length > STUDY_LIMITS.pages || pages.some((p,i) => p.number !== i+1 || typeof p.text !== 'string' || p.text.length > 100_000 || !['text','no-text','failed'].includes(p.quality))) throw new StoreError('Invalid extracted page map.', 400);
        const readable = pages.filter(p => p.quality === 'text').length;
        const state = !readable ? 'insufficient' : readable === pages.length ? 'source-ready' : 'partial';
        db.prepare('UPDATE study_revisions SET pages=?,state=? WHERE id=?').run(JSON.stringify(pages), state, id);
        db.prepare('UPDATE study_documents SET current=?,title=? WHERE id=?').run(id, row.title, row.document);
      });
    },
    fail(token: string, id: string, message: string) {
      const row = owned(token,id);
      db.prepare("UPDATE study_revisions SET state='failed',error=?,bytes=X'',size=0 WHERE id=? AND owner=? AND state='extracting'").run(message.slice(0,500),id,row.owner);
    },
    cancel(token: string, id: string) {
      const row = owned(token,id);
      db.prepare("UPDATE study_revisions SET state='cancelled',error='Processing cancelled. No later result will be saved.',bytes=X'',size=0 WHERE id=? AND owner=? AND state='extracting'").run(id,row.owner);
    },
    delete(token: string, id: string) {
      const owner = student(token).id;
      if (!db.prepare('DELETE FROM study_documents WHERE owner=? AND id=?').run(owner,id).changes) throw new StoreError('Study document not found.',404);
    },
  };
}
