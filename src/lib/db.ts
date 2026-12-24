import "server-only";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { ensureDataDirs, dataRoot } from "@/lib/files";
import { sheetCatalogRevision, syncSheetCatalog } from "@/lib/sheet-catalog";
import { seedIfNeeded } from "@/lib/seed";

const globalForDb = globalThis as unknown as {
  payaDb?: DatabaseSync;
  payaDbSchema?: string;
  payaSeeded?: boolean;
  payaSheetCatalogRevision?: string;
};

const DIRECTORY_SCHEMA = `
CREATE TABLE IF NOT EXISTS directory_names (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('member', 'artist', 'leader')),
  name TEXT NOT NULL COLLATE NOCASE,
  UNIQUE (kind, name)
);
`;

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
  updated_at INTEGER NOT NULL,
  catalog_slug TEXT,
  categories TEXT NOT NULL DEFAULT '{}',
  score_file TEXT NOT NULL DEFAULT ''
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
  created_at INTEGER NOT NULL,
  catalog_file TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS sheets_song_idx ON sheets(song_id);

CREATE TABLE IF NOT EXISTS setlists (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  service_date TEXT NOT NULL,
  service_label TEXT NOT NULL DEFAULT '주일예배',
  assignments TEXT NOT NULL DEFAULT '{}',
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
  selected_sheet_id TEXT,
  flow TEXT,
  notes TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS setlist_items_idx ON setlist_items(setlist_id, sort_order);

CREATE TABLE IF NOT EXISTS sheet_ink (
  sequence INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  item_id TEXT NOT NULL REFERENCES setlist_items(id) ON DELETE CASCADE,
  sheet_id TEXT NOT NULL REFERENCES sheets(id) ON DELETE CASCADE,
  tool TEXT NOT NULL,
  color TEXT NOT NULL,
  points TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS sheet_ink_scope_idx ON sheet_ink(item_id, sheet_id, sequence);

CREATE TABLE IF NOT EXISTS sheet_ink_revisions (
  item_id TEXT NOT NULL REFERENCES setlist_items(id) ON DELETE CASCADE,
  sheet_id TEXT NOT NULL REFERENCES sheets(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  PRIMARY KEY (item_id, sheet_id)
);

CREATE TABLE IF NOT EXISTS sheet_ink_removed (
  item_id TEXT NOT NULL REFERENCES setlist_items(id) ON DELETE CASCADE,
  sheet_id TEXT NOT NULL REFERENCES sheets(id) ON DELETE CASCADE,
  stroke_id TEXT NOT NULL,
  PRIMARY KEY (item_id, sheet_id, stroke_id)
);

CREATE TABLE IF NOT EXISTS sheet_ink_clears (
  item_id TEXT NOT NULL REFERENCES setlist_items(id) ON DELETE CASCADE,
  sheet_id TEXT NOT NULL REFERENCES sheets(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL,
  PRIMARY KEY (item_id, sheet_id, request_id)
);

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_login_attempts (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  window_end INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);

${DIRECTORY_SCHEMA}
`;

function migrateDirectory(db: DatabaseSync) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const schema = db.prepare("SELECT sql FROM sqlite_schema WHERE name = 'directory_names'").get()?.sql;
    if (typeof schema === "string" && !schema.includes("'leader'")) {
      db.exec(`
        ALTER TABLE directory_names RENAME TO directory_names_previous;
        ${DIRECTORY_SCHEMA}
        INSERT INTO directory_names (id, kind, name)
          SELECT id, kind, name FROM directory_names_previous;
        DELETE FROM sqlite_sequence WHERE name = 'directory_names';
        INSERT INTO sqlite_sequence (name, seq)
          SELECT 'directory_names', seq FROM sqlite_sequence WHERE name = 'directory_names_previous';
        DROP TABLE directory_names_previous;
      `);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function getDbConnection() {
  if (!globalForDb.payaDb) {
    ensureDataDirs();
    const db = new DatabaseSync(path.join(dataRoot(), "paya.db"));
    db.exec("PRAGMA foreign_keys = ON");
    db.exec("PRAGMA busy_timeout = 3000");
    globalForDb.payaDb = db;
  }
  if (globalForDb.payaDbSchema !== SCHEMA) {
    globalForDb.payaDb.exec(SCHEMA);
    migrateDirectory(globalForDb.payaDb);
    globalForDb.payaDbSchema = SCHEMA;
  }
  return globalForDb.payaDb;
}

export function isMaintenanceEnabled(db = getDbConnection()) {
  return db.prepare("SELECT value FROM meta WHERE key = 'maintenance'").get()?.value === "1";
}

export function getDb() {
  const db = getDbConnection();
  if (isMaintenanceEnabled(db)) throw new Error("서비스 점검 중입니다.");
  migrate(db);
  if (!globalForDb.payaSeeded) {
    seedIfNeeded(db);
    globalForDb.payaSeeded = true;
  }
  // Include the catalog format so hot reload also imports legacy XML as sheet rows.
  const revision = `named-sheets-v1:${sheetCatalogRevision()}`;
  // Re-read the catalog when a score file or song.json changes.
  if (globalForDb.payaSheetCatalogRevision !== revision) {
    syncSheetCatalog(db);
    globalForDb.payaSheetCatalogRevision = revision;
  }
  // Pin a concrete sheet once for older setlist items that predate sheet selection.
  db.exec(`
    UPDATE setlist_items SET selected_sheet_id = (
      SELECT s.id FROM sheets s JOIN setlist_items i ON i.song_id = s.song_id
      WHERE i.id = setlist_items.id
      ORDER BY (s.mime = 'application/vnd.recordare.musicxml+xml') DESC,
        (s.sheet_key = i.performance_key) DESC, s.created_at, s.rowid
      LIMIT 1
    ) WHERE selected_sheet_id IS NULL
  `);
  return db;
}

function columnNames(db: DatabaseSync, table: string) {
  return (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((column) => column.name);
}

function migrate(db: DatabaseSync) {
  const songs = columnNames(db, "songs");
  if (!songs.includes("youtube_url")) db.exec("ALTER TABLE songs ADD COLUMN youtube_url TEXT NOT NULL DEFAULT ''");
  if (!songs.includes("catalog_slug")) db.exec("ALTER TABLE songs ADD COLUMN catalog_slug TEXT");
  if (!songs.includes("categories")) db.exec("ALTER TABLE songs ADD COLUMN categories TEXT NOT NULL DEFAULT '{}'");
  if (!songs.includes("score_file")) db.exec("ALTER TABLE songs ADD COLUMN score_file TEXT NOT NULL DEFAULT ''");
  const sheets = columnNames(db, "sheets");
  if (!sheets.includes("catalog_file")) db.exec("ALTER TABLE sheets ADD COLUMN catalog_file TEXT NOT NULL DEFAULT ''");
  const setlists = columnNames(db, "setlists");
  if (!setlists.includes("assignments")) db.exec("ALTER TABLE setlists ADD COLUMN assignments TEXT NOT NULL DEFAULT '{}'");
  const items = columnNames(db, "setlist_items");
  if (!items.includes("selected_sheet_id")) db.exec("ALTER TABLE setlist_items ADD COLUMN selected_sheet_id TEXT");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS songs_catalog_slug_idx ON songs(catalog_slug) WHERE catalog_slug IS NOT NULL");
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
