-- One row per sync code. The code itself is never stored, only its SHA-256 hash.
CREATE TABLE saves (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  version INTEGER NOT NULL,
  updated_at TEXT NOT NULL
) WITHOUT ROWID;
