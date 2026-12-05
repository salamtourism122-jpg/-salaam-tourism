CREATE TABLE IF NOT EXISTS stories (
  id          TEXT PRIMARY KEY,
  caption     TEXT    NOT NULL DEFAULT '',
  link        TEXT    NOT NULL DEFAULT '',
  views       INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL,
  expires_at  TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_stories_exp ON stories(expires_at);
CREATE INDEX IF NOT EXISTS idx_stories_created ON stories(created_at);

CREATE TABLE IF NOT EXISTS story_items (
  id            TEXT PRIMARY KEY,
  story_id      TEXT,
  kind          TEXT    NOT NULL,
  content_type  TEXT    NOT NULL,
  size          INTEGER NOT NULL DEFAULT 0,
  duration      REAL    NOT NULL DEFAULT 0,
  position      INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT    NOT NULL,
  expires_at    TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_story_items_story ON story_items(story_id, position);
CREATE INDEX IF NOT EXISTS idx_story_items_exp ON story_items(expires_at);
