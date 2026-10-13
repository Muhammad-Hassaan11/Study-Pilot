export const WRITE_PROFILE = `INSERT INTO workspaces (owner, profile_json, last_verified_at) VALUES (?, ?, ?)
  ON CONFLICT(owner) DO UPDATE SET profile_json = excluded.profile_json,
    last_verified_at = excluded.last_verified_at`;

export const WRITE_BASE_ONLY = `INSERT INTO domain_documents
  (owner, domain, schema_version, base_json, base_revision, last_pulled_at, download_state)
  VALUES (?, ?, 1, ?, ?, ?, 'complete')
  ON CONFLICT(owner, domain) DO UPDATE SET base_json = excluded.base_json,
    base_revision = excluded.base_revision, last_pulled_at = excluded.last_pulled_at
  WHERE domain_documents.base_revision IS NULL OR excluded.base_revision >= domain_documents.base_revision`;

export const WRITE_SNAPSHOT = `INSERT INTO domain_documents
  (owner, domain, schema_version, base_json, base_revision, projected_json, last_pulled_at, download_state)
  VALUES (?, ?, 1, ?, ?, ?, ?, 'complete')
  ON CONFLICT(owner, domain) DO UPDATE SET base_json = excluded.base_json,
    base_revision = excluded.base_revision, projected_json = excluded.projected_json,
    last_pulled_at = excluded.last_pulled_at, download_state = 'complete'
  WHERE domain_documents.base_revision IS NULL OR excluded.base_revision >= domain_documents.base_revision`;
