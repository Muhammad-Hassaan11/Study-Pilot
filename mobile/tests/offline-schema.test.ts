import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

import { CREATE_SCHEMA_V1 } from '../src/lib/offline/schema.ts';
import { WRITE_BASE_ONLY, WRITE_PROFILE, WRITE_SNAPSHOT } from '../src/lib/offline/cache-sql.ts';

test('schema survives reopening and rolls back a failed document/outbox save', () => {
  const file = join(tmpdir(), `studypilot-offline-schema-${randomUUID()}.db`);
  let db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA foreign_keys = ON');
    db.exec(CREATE_SCHEMA_V1);
    db.prepare('INSERT INTO workspaces (owner) VALUES (?)').run('owner-a');
    db.exec('BEGIN');
    try {
      db.prepare('INSERT INTO domain_documents (owner, domain, schema_version, projected_json) VALUES (?, ?, ?, ?)')
        .run('owner-a', 'planner', 1, '{"tasks":[]}');
      db.prepare('INSERT INTO outbox (owner, operation_id, domain, entity_id, operation_kind, payload_version, payload_json, local_sequence) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run('owner-b', 'op-1', 'planner', 'task-1', 'create', 1, '{}', 1);
      assert.fail('Cross-owner outbox write must fail');
    } catch (error) {
      assert.match(String(error), /FOREIGN KEY|Cross-owner/);
      db.exec('ROLLBACK');
    }
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM domain_documents').get()?.count, 0);
    db.prepare('INSERT INTO domain_documents (owner, domain, schema_version, projected_json) VALUES (?, ?, ?, ?)')
      .run('owner-a', 'planner', 1, '{"tasks":[]}');
    db.close();
    db = new DatabaseSync(file);
    assert.equal(db.prepare('SELECT projected_json FROM domain_documents WHERE owner = ? AND domain = ?').get('owner-a', 'planner')?.projected_json, '{"tasks":[]}');
    db.exec(CREATE_SCHEMA_V1);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM domain_documents').get()?.count, 1);
  } finally {
    db.close();
    unlinkSync(file);
  }
});

test('owner cache keeps newer snapshots and pending local projection', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('PRAGMA foreign_keys = ON');
    db.exec(CREATE_SCHEMA_V1);
    db.prepare(WRITE_PROFILE).run('owner-a', '{"id":"owner-a"}', 1);
    db.prepare(WRITE_PROFILE).run('owner-b', '{"id":"owner-b"}', 1);
    db.prepare(WRITE_SNAPSHOT).run('owner-a', 'planner', '{"revision":2}', 2, '{"revision":2}', 2);
    db.prepare(WRITE_SNAPSHOT).run('owner-a', 'planner', '{"revision":1}', 1, '{"revision":1}', 1);
    assert.equal(db.prepare('SELECT projected_json FROM domain_documents WHERE owner=? AND domain=?').get('owner-a','planner')?.projected_json, '{"revision":2}');
    db.prepare('INSERT INTO outbox (owner, operation_id, domain, entity_id, operation_kind, payload_version, payload_json, local_sequence) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run('owner-a','op-1','planner','task-1','edit',1,'{}',1);
    db.prepare(WRITE_BASE_ONLY).run('owner-a','planner','{"revision":3}',3,3);
    const row=db.prepare('SELECT base_json, projected_json FROM domain_documents WHERE owner=? AND domain=?').get('owner-a','planner');
    assert.equal(row?.base_json,'{"revision":3}');
    assert.equal(row?.projected_json,'{"revision":2}');
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM domain_documents WHERE owner=?').get('owner-b')?.count,0);
  } finally { db.close(); }
});
