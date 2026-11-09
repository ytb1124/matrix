CREATE TABLE IF NOT EXISTS translations (
  source TEXT PRIMARY KEY,
  english TEXT NOT NULL DEFAULT '',
  mode TEXT NOT NULL DEFAULT 'auto' CHECK(mode IN ('auto', 'manual')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'ready', 'error')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by TEXT,
  attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS translation_usage (
  day TEXT PRIMARY KEY,
  characters INTEGER NOT NULL DEFAULT 0
);
