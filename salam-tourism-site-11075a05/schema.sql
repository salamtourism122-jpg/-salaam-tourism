-- ==========================================================================
-- سلام للسياحة مصر — قاعدة البيانات (Cloudflare D1)
-- الصق الملف ده كله في: Cloudflare → Workers & Pages → D1 → salam-db → Console
-- الملف آمن يتنفذ أكتر من مرة (IF NOT EXISTS).
-- ==========================================================================

-- الحجوزات الجاية من فورم الموقع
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

-- محادثات الزوار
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

-- رسايل المحادثات
CREATE TABLE IF NOT EXISTS messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_id   TEXT NOT NULL,
  sender      TEXT NOT NULL,                   -- guest | owner
  body        TEXT NOT NULL,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_thread ON messages(thread_id, id);

-- إعدادات المالك (باسورد مشفّر)
CREATE TABLE IF NOT EXISTS settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);

-- جلسات الدخول (بنخزن هاش التوكن مش التوكن نفسه)
CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,
  created_at  TEXT NOT NULL,
  expires_at  TEXT NOT NULL,
  ua          TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_exp ON sessions(expires_at);

-- تعديلات المحتوى اللي بيعملها المالك (أسعار/صور/كلام)
CREATE TABLE IF NOT EXISTS content (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  TEXT
);

-- عدّاد محاولات الدخول والرسايل (حماية من التخمين والسبام)
CREATE TABLE IF NOT EXISTS attempts (
  key  TEXT NOT NULL,
  ts   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attempts_key ON attempts(key, ts);
