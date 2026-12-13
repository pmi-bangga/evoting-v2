-- ============================================================================
-- Sistem E-Voting Youth Conference PMR v2.0
-- Database Schema untuk Cloudflare D1 (SQLite Serverless)
-- Dirancang dengan pemisahan ketat identitas pemilih dan kotak suara (Asas Rahasia)
-- ============================================================================

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS candidates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ballot_number INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  party_name TEXT NOT NULL DEFAULT '',
  school TEXT NOT NULL DEFAULT '',
  tagline TEXT NOT NULL DEFAULT '',
  vision TEXT NOT NULL DEFAULT '',
  mission TEXT NOT NULL DEFAULT '',
  photo_url TEXT NOT NULL DEFAULT '',
  accent_color TEXT NOT NULL DEFAULT '#DC2626',
  created_at TEXT DEFAULT (datetime('now'))
);

-- Tabel DPT & Presensi: TIDAK menyimpan kode token atau pilihan kandidat
CREATE TABLE IF NOT EXISTS voters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  school TEXT NOT NULL,
  phone_last4 TEXT NOT NULL,
  checked_in INTEGER NOT NULL DEFAULT 0,
  checked_in_at TEXT,
  token_issued INTEGER NOT NULL DEFAULT 0,
  token_mode TEXT, -- 'digital' | 'physical' | NULL
  token_issued_at TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_voters_school ON voters(school);
CREATE INDEX IF NOT EXISTS idx_voters_status ON voters(checked_in, token_issued);

-- Tabel Token Hak Suara: TIDAK menyimpan voter_id
CREATE TABLE IF NOT EXISTS tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'available', -- 'available' | 'issued' | 'used' | 'void'
  channel TEXT NOT NULL DEFAULT 'unassigned', -- 'unassigned' | 'digital' | 'physical'
  created_at TEXT DEFAULT (datetime('now')),
  issued_at TEXT,
  used_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_tokens_status ON tokens(status);
CREATE INDEX IF NOT EXISTS idx_tokens_code ON tokens(code);

-- Tabel Kotak Suara: TIDAK menyimpan token_id maupun voter_id
CREATE TABLE IF NOT EXISTS votes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  candidate_id INTEGER NOT NULL,
  cast_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (candidate_id) REFERENCES candidates(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_votes_candidate ON votes(candidate_id);

-- Log aktivitas operasional panitia (non-identitas pemilih)
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT DEFAULT (datetime('now'))
);
