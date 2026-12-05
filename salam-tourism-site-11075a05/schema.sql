






CREATE TABLE IF NOT EXISTS bookings (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  phone       TEXT    NOT NULL,
  date        TEXT,
  people      TEXT,
  service     TEXT,
  notes       TEXT,
  status      TEXT    NOT NULL DEFAULT 'new',   -- new | confirmed | done | cancelled
  created_at  TEXT    NOT NULL,
  updated_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_created ON bookings(created_at);


CREATE TABLE IF NOT EXISTS threads (
  id            TEXT PRIMARY KEY,              -- معرّف المحادثة
  token         TEXT NOT NULL,                 -- سر الزائر (بيخلي حد يشوف محادثة غيره)
  name          TEXT,
  phone         TEXT,
  created_at    TEXT NOT NULL,
  last_at       TEXT NOT NULL,
  unread_owner  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_threads_last ON threads(last_at);


CREATE TABLE IF NOT EXISTS messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_id   TEXT NOT NULL,
  sender      TEXT NOT NULL,                   -- guest | owner
  body        TEXT NOT NULL,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_thread ON messages(thread_id, id);


CREATE TABLE IF NOT EXISTS settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);


CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,
  created_at  TEXT NOT NULL,
  expires_at  TEXT NOT NULL,
  ua          TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_exp ON sessions(expires_at);


CREATE TABLE IF NOT EXISTS content (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  TEXT
);


CREATE TABLE IF NOT EXISTS attempts (
  key  TEXT NOT NULL,
  ts   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attempts_key ON attempts(key, ts);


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
