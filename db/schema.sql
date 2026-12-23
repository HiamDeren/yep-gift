-- Neon Serverless Postgres Schema for YEP Gift

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  row_number INTEGER NOT NULL,
  name TEXT NOT NULL,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  admin_role TEXT,
  admin_pin TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gifts (
  id TEXT PRIMARY KEY,
  gift_number INTEGER UNIQUE NOT NULL,
  recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  giver_type TEXT NOT NULL CHECK (giver_type IN ('free', 'assigned')),
  giver_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  giver_name TEXT NOT NULL,
  giver_number INTEGER,
  note TEXT,
  drawn BOOLEAN NOT NULL DEFAULT FALSE,
  drawn_at TIMESTAMPTZ,
  actual_giver_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS draw_history (
  id TEXT PRIMARY KEY,
  gift_id TEXT NOT NULL REFERENCES gifts(id) ON DELETE CASCADE,
  gift_number INTEGER NOT NULL,
  recipient_id TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  giver_type TEXT NOT NULL,
  giver_name TEXT NOT NULL,
  giver_number INTEGER,
  drawn_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
