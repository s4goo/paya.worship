import "server-only";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { ensureDataDirs, dataRoot } from "@/lib/files";
import { seedIfNeeded } from "@/lib/seed";

const globalForDb = globalThis as unknown as { payaDb?: DatabaseSync };

const SCHEMA = `
CREATE TABLE IF NOT EXISTS songs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist TEXT NOT NULL DEFAULT '',
  original_key TEXT NOT NULL DEFAULT 'C',
  chart_key TEXT NOT NULL DEFAULT 'C',
  tempo INTEGER,
  time_signature TEXT NOT NULL DEFAULT '4/4',
  memo TEXT NOT NULL DEFAULT '',
  flow TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sections (
  id TEXT PRIMARY KEY,
  song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  label TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS sections_song_idx ON sections(song_id, sort_order);

CREATE TABLE IF NOT EXISTS sheets (
  id TEXT PRIMARY KEY,
  song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  stored_name TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '악보',
  sheet_key TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS sheets_song_idx ON sheets(song_id);

CREATE TABLE IF NOT EXISTS setlists (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  service_date TEXT NOT NULL,
  service_label TEXT NOT NULL DEFAULT '주일예배',
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS setlists_date_idx ON setlists(service_date);

CREATE TABLE IF NOT EXISTS setlist_items (
  id TEXT PRIMARY KEY,
  setlist_id TEXT NOT NULL REFERENCES setlists(id) ON DELETE CASCADE,
  song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE RESTRICT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  performance_key TEXT NOT NULL,
  flow TEXT,
  notes TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS setlist_items_idx ON setlist_items(setlist_id, sort_order);

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

export function getDb() {
  if (!globalForDb.payaDb) {
    ensureDataDirs();
    const db = new DatabaseSync(path.join(dataRoot(), "paya.db"));
    db.exec("PRAGMA foreign_keys = ON");
    db.exec("PRAGMA busy_timeout = 3000");
    db.exec(SCHEMA);
    seedIfNeeded(db);
    globalForDb.payaDb = db;
  }
  const songColumns = globalForDb.payaDb.prepare("PRAGMA table_info(songs)").all() as { name: string }[];
  if (!songColumns.some((column) => column.name === "youtube_url")) {
    globalForDb.payaDb.exec("ALTER TABLE songs ADD COLUMN youtube_url TEXT NOT NULL DEFAULT ''");
  }
  return globalForDb.payaDb;
}

export function withTransaction<T>(fn: (db: DatabaseSync) => T) {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // The original error is the one the caller needs.
    }
    throw error;
  }
}
