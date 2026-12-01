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

-- Public reads fetch only dictionary chunks changed since their last request.
-- Keep the index in D1 so a cold Worker can also read the catalog in at most 64 rows.
CREATE TABLE IF NOT EXISTS translation_catalog_chunks (
  bucket INTEGER PRIMARY KEY,
  revision INTEGER NOT NULL,
  entries TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS translation_catalog_revision ON translation_catalog_chunks(revision);

CREATE VIEW IF NOT EXISTS translation_catalog_entries AS
  SELECT source, english, updated_by IS NOT NULL AS edited FROM translations
  WHERE status='ready' AND english<>'';

-- The view's write trigger handles both upserts and removals (NULL English).
-- JSON object keys support source text containing quotes, dots and newlines.
CREATE TRIGGER IF NOT EXISTS translation_catalog_apply
INSTEAD OF INSERT ON translation_catalog_entries BEGIN
  INSERT INTO translation_catalog_chunks(bucket, revision, entries)
  VALUES (
    (length(NEW.source) + coalesce(unicode(NEW.source), 0)) % 64,
    (SELECT coalesce(max(revision), 0) + 1 FROM translation_catalog_chunks),
    json_object(NEW.source, CASE WHEN NEW.english IS NOT NULL THEN json_array(NEW.english, NEW.edited) END)
  )
  ON CONFLICT(bucket) DO UPDATE SET revision=excluded.revision,
    entries=json_patch(translation_catalog_chunks.entries, excluded.entries);
END;

CREATE TRIGGER IF NOT EXISTS translation_catalog_insert
AFTER INSERT ON translations WHEN NEW.status='ready' AND NEW.english<>'' BEGIN
  INSERT INTO translation_catalog_entries(source, english, edited)
  VALUES (NEW.source, NEW.english, NEW.updated_by IS NOT NULL);
END;

CREATE TRIGGER IF NOT EXISTS translation_catalog_update
AFTER UPDATE OF source, english, status, updated_by ON translations
WHEN OLD.source IS NOT NEW.source OR OLD.english IS NOT NEW.english OR
     OLD.status IS NOT NEW.status OR (OLD.updated_by IS NULL) <> (NEW.updated_by IS NULL) BEGIN
  INSERT INTO translation_catalog_entries(source, english, edited)
  SELECT OLD.source, NULL, 0 WHERE OLD.status='ready' AND OLD.english<>'' AND
    (OLD.source<>NEW.source OR NEW.status<>'ready' OR NEW.english='');
  INSERT INTO translation_catalog_entries(source, english, edited)
  SELECT NEW.source, NEW.english, NEW.updated_by IS NOT NULL WHERE NEW.status='ready' AND NEW.english<>'';
END;

CREATE TRIGGER IF NOT EXISTS translation_catalog_delete
AFTER DELETE ON translations WHEN OLD.status='ready' AND OLD.english<>'' BEGIN
  INSERT INTO translation_catalog_entries(source, english, edited) VALUES (OLD.source, NULL, 0);
END;

-- One-time backfill. Subsequent schema runs leave existing revisions intact.
INSERT INTO translation_catalog_chunks(bucket, revision, entries)
SELECT (length(source) + coalesce(unicode(source), 0)) % 64 AS bucket,
       (length(source) + coalesce(unicode(source), 0)) % 64 + 1,
       json_group_object(source, json_array(english, edited))
FROM translation_catalog_entries
WHERE NOT EXISTS (SELECT 1 FROM translation_catalog_chunks)
GROUP BY bucket;
