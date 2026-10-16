// Owner-scoped native cache, projected documents and durable mutation queue.
export const SCHEMA_VERSION = 2;

export const CREATE_SCHEMA_V2 = `
ALTER TABLE outbox ADD COLUMN base_document_json TEXT;
CREATE TABLE sync_receipts (
  owner TEXT NOT NULL, operation_id TEXT NOT NULL, accepted_at INTEGER NOT NULL,
  PRIMARY KEY(owner,operation_id),
  FOREIGN KEY(owner) REFERENCES workspaces(owner) ON DELETE CASCADE
);
ALTER TABLE sync_conflicts RENAME TO sync_conflicts_v1;
CREATE TABLE sync_conflicts (
  owner TEXT NOT NULL, conflict_id TEXT NOT NULL, operation_id TEXT NOT NULL,
  domain TEXT NOT NULL, base_json TEXT, local_json TEXT NOT NULL, remote_json TEXT,
  reason TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'unresolved' CHECK(state IN ('unresolved','resolved')),
  PRIMARY KEY(owner,conflict_id),
  FOREIGN KEY(owner) REFERENCES workspaces(owner) ON DELETE CASCADE
);
INSERT INTO sync_conflicts SELECT * FROM sync_conflicts_v1;
DROP TABLE sync_conflicts_v1;
`;

export const CREATE_SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS workspaces (
  owner TEXT PRIMARY KEY NOT NULL,
  profile_json TEXT,
  last_verified_at INTEGER,
  download_state TEXT NOT NULL DEFAULT 'uninitialized'
    CHECK (download_state IN ('uninitialized', 'partial', 'complete'))
);
CREATE TABLE IF NOT EXISTS domain_documents (
  owner TEXT NOT NULL,
  domain TEXT NOT NULL,
  schema_version INTEGER NOT NULL,
  base_json TEXT,
  base_revision INTEGER,
  projected_json TEXT,
  last_pulled_at INTEGER,
  download_state TEXT NOT NULL DEFAULT 'uninitialized'
    CHECK (download_state IN ('uninitialized', 'complete')),
  PRIMARY KEY (owner, domain),
  FOREIGN KEY (owner) REFERENCES workspaces(owner) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS outbox (
  owner TEXT NOT NULL,
  operation_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  operation_kind TEXT NOT NULL,
  payload_version INTEGER NOT NULL,
  payload_json TEXT NOT NULL,
  base_revision INTEGER,
  local_sequence INTEGER NOT NULL,
  dependencies_json TEXT NOT NULL DEFAULT '[]',
  state TEXT NOT NULL DEFAULT 'pending'
    CHECK (state IN ('pending', 'sending', 'rejected', 'conflict')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_retry_at INTEGER,
  last_error TEXT,
  PRIMARY KEY (owner, operation_id),
  UNIQUE (owner, local_sequence),
  FOREIGN KEY (owner) REFERENCES workspaces(owner) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS outbox_ready_idx ON outbox(owner, state, next_retry_at, local_sequence);
CREATE TABLE IF NOT EXISTS sync_conflicts (
  owner TEXT NOT NULL,
  conflict_id TEXT NOT NULL,
  operation_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  base_json TEXT,
  local_json TEXT NOT NULL,
  remote_json TEXT,
  reason TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'unresolved'
    CHECK (state IN ('unresolved', 'resolved')),
  PRIMARY KEY (owner, conflict_id),
  FOREIGN KEY (owner, operation_id) REFERENCES outbox(owner, operation_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS legacy_imports (
  owner TEXT NOT NULL,
  source TEXT NOT NULL,
  source_version INTEGER NOT NULL,
  imported_at INTEGER NOT NULL,
  PRIMARY KEY (owner, source, source_version),
  FOREIGN KEY (owner) REFERENCES workspaces(owner) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS notification_bindings (
  owner TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  reminder_id TEXT NOT NULL,
  platform_notification_id TEXT NOT NULL,
  schedule_fingerprint TEXT NOT NULL,
  PRIMARY KEY (owner, entity_id, reminder_id),
  FOREIGN KEY (owner) REFERENCES workspaces(owner) ON DELETE CASCADE
);
`;
