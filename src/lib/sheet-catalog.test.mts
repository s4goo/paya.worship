import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, it } from "node:test";
import { defaultSheetKey } from "./sheet-keys.ts";
import {
  DUPLICATE_TITLE_MESSAGE,
  FIXED_SONG_MESSAGE,
  duplicateTitleMessage,
  fixedSongMessage,
  loadCatalog,
  scaffoldSheetSong,
  sheetCatalogRevision,
  syncSheetCatalog,
} from "./sheet-catalog.ts";

const SONG_ID = "6f0c9a2e-7b14-4d3a-8e21-9c5b0a1d2e3f";
const OTHER_ID = "8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const SETLIST_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const roots: string[] = [];

function tempRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "paya-sheets-"));
  roots.push(root);
  return root;
}

function writeSong(root: string, slug: string, song: unknown, sheets: Record<string, Buffer> = { "G/lead.png": PNG }) {
  const dir = path.join(root, slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "song.json"), JSON.stringify(song));
  for (const [name, bytes] of Object.entries(sheets)) {
    const full = path.join(dir, name);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, bytes);
  }
}

function baseSong(overrides: Record<string, unknown> = {}) {
  return {
    id: SONG_ID,
    title: "아침을 열며",
    artist: "팀",
    originalKey: "G",
    youtubeUrl: "",
    memo: "",
    sheets: { G: ["lead.png"] },
    ...overrides,
  };
}

function openDb() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(`
    CREATE TABLE songs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      artist TEXT NOT NULL DEFAULT '',
      original_key TEXT NOT NULL DEFAULT 'C',
      chart_key TEXT NOT NULL DEFAULT 'C',
      tempo INTEGER,
      time_signature TEXT NOT NULL DEFAULT '4/4',
      youtube_url TEXT NOT NULL DEFAULT '',
      memo TEXT NOT NULL DEFAULT '',
      flow TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      catalog_slug TEXT,
      categories TEXT NOT NULL DEFAULT '{}',
      score_file TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE sheets (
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
    CREATE TABLE setlists (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      service_date TEXT NOT NULL,
      service_label TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE setlist_items (
      id TEXT PRIMARY KEY,
      setlist_id TEXT NOT NULL REFERENCES setlists(id) ON DELETE CASCADE,
      song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE RESTRICT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      performance_key TEXT NOT NULL,
      flow TEXT,
      notes TEXT NOT NULL DEFAULT ''
    );
  `);
  return db;
}

function songRow(db: DatabaseSync, id = SONG_ID) {
  return db.prepare("SELECT title, artist, original_key AS originalKey, catalog_slug AS catalogSlug FROM songs WHERE id = ?").get(id) as
    | { title: string; artist: string; originalKey: string; catalogSlug: string | null }
    | undefined;
}

afterEach(() => {
  for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

describe("loadCatalog", () => {
  it("syncs named image and interactive sheets with stable IDs after a rename", () => {
    const root = tempRoot();
    const sheets = [
      { type: "image", name: "건반용", key: "G", file: "G/lead.png" },
      { type: "interactive", name: "멜로디", key: "E", file: "melody.musicxml" },
    ];
    const files = { "G/lead.png": PNG, "melody.musicxml": Buffer.from("<score-partwise />") };
    writeSong(root, "named", baseSong({ sheets }), files);
    const loaded = loadCatalog(root);
    assert.deepEqual(loaded.issues, []);
    assert.deepEqual(loaded.songs[0].sheets.map((sheet) => [sheet.label, sheet.key]), [["건반용", "G"], ["멜로디", "E"]]);
    const db = openDb();
    syncSheetCatalog(db, root, () => {});
    const before = db.prepare("SELECT id FROM sheets ORDER BY catalog_file").all();
    sheets[0].name = "건반 편곡";
    writeSong(root, "named", baseSong({ sheets }), files);
    syncSheetCatalog(db, root, () => {});
    assert.deepEqual(db.prepare("SELECT id FROM sheets ORDER BY catalog_file").all(), before);
    assert.equal((db.prepare("SELECT label FROM sheets WHERE catalog_file = 'G/lead.png'").get() as { label: string }).label, "건반 편곡");
    db.close();
  });

  it("requires names, keys, supported types, safe paths, and valid XML in named sheets", () => {
    const root = tempRoot();
    const sheet = { type: "interactive", name: "멜로디", key: "G", file: "score.musicxml" };
    for (const override of [{ name: "" }, { key: "" }, { type: "pdf" }, { file: "../score.musicxml" }]) {
      writeSong(root, "invalid", baseSong({ sheets: [{ ...sheet, ...override }] }), { "score.musicxml": Buffer.from("<score-partwise />") });
      assert.equal(loadCatalog(root).songs.length, 0);
    }
    writeSong(root, "invalid", baseSong({ sheets: [sheet] }), { "score.musicxml": Buffer.from("<score-partwise><part></score-partwise>") });
    assert.equal(loadCatalog(root).songs.length, 0);
  });

  it("accepts legacy score configuration with an explicit name and source key", () => {
    const root = tempRoot();
    writeSong(root, "score", baseSong({ sheets: [], score: { name: "다른 편곡", key: "E", file: "score.musicxml" } }),
      { "score.musicxml": Buffer.from("<score-partwise />") });
    const db = openDb();
    syncSheetCatalog(db, root, () => {});
    const sheet = db.prepare("SELECT label, sheet_key AS sheetKey FROM sheets").get() as { label: string; sheetKey: string };
    assert.equal(sheet.label, "다른 편곡");
    assert.equal(sheet.sheetKey, "E");
    db.close();
  });

  it("keeps a tempo written in song.json and rejects an unknown one", () => {
    const root = tempRoot();
    writeSong(root, "slow", baseSong({ categories: { tempo: "느린곡" } }));
    const loaded = loadCatalog(root);
    assert.equal(loaded.issues.length, 0);
    assert.equal(loaded.songs[0]?.categories.tempo, "느린곡");

    writeSong(root, "slow", baseSong({ categories: { tempo: "아주빠름" } }));
    const invalid = loadCatalog(root);
    assert.equal(invalid.songs.length, 0);
    assert.match(invalid.issues[0]?.message ?? "", /빠르기/);
  });

  it("reads every key and keeps the same file name in each key", () => {
    const root = tempRoot();
    writeSong(
      root,
      "morning",
      baseSong({ originalKey: "Ab", sheets: { Ab: ["1.png", "2.png"], G: ["1.png"] } }),
      { "Ab/1.png": PNG, "Ab/2.png": PNG, "G/1.png": PNG },
    );
    const loaded = loadCatalog(root);
    assert.equal(loaded.issues.length, 0);
    assert.deepEqual(
      loaded.songs[0]?.sheets.map((sheet) => [sheet.key, sheet.file, sheet.label]),
      [
        ["G", "G/1.png", "1"],
        ["Ab", "Ab/1.png", "1"],
        ["Ab", "Ab/2.png", "2"],
      ],
    );
  });

  it("keeps a MusicXML file and rejects a missing or wrong one", () => {
    const root = tempRoot();
    const xml = Buffer.from("<score-partwise />");
    writeSong(root, "morning", baseSong({ score: "score.musicxml" }), { "G/lead.png": PNG, "score.musicxml": xml });
    const loaded = loadCatalog(root);
    assert.equal(loaded.issues.length, 0);
    assert.equal(loaded.songs[0]?.score, "score.musicxml");
    const db = openDb();
    syncSheetCatalog(db, root, () => {});
    const stored = db.prepare("SELECT score_file AS scoreFile FROM songs").get() as { scoreFile: string };
    assert.equal(stored.scoreFile, "score.musicxml");
    db.close();

    const scoreOnly = { ...baseSong({ id: OTHER_ID, title: "악보만", score: "score.musicxml" }) };
    delete scoreOnly.sheets;
    writeSong(root, "score-only", scoreOnly, { "score.musicxml": xml });
    const withoutImages = loadCatalog(root);
    assert.equal(withoutImages.issues.length, 0);
    assert.equal(withoutImages.songs.find((song) => song.slug === "score-only")?.score, "score.musicxml");

    writeSong(root, "morning", baseSong({ score: "missing.musicxml" }));
    const missing = loadCatalog(root);
    assert.equal(missing.songs.some((song) => song.slug === "morning"), false);
    assert.match(missing.issues[0]?.message ?? "", /MusicXML 파일이 없습니다/);

    writeSong(root, "morning", baseSong({ score: "score.txt" }), { "score.txt": xml });
    const wrong = loadCatalog(root);
    assert.equal(wrong.songs.some((song) => song.slug === "morning"), false);
    assert.match(wrong.issues.find((issue) => issue.slug === "morning")?.message ?? "", /MusicXML 파일 이름/);
  });

  it("rejects a key that is not written the way the app spells it", () => {
    const root = tempRoot();
    writeSong(root, "morning", baseSong({ sheets: { ab: ["lead.png"] } }), { "ab/lead.png": PNG });
    const loaded = loadCatalog(root);
    assert.equal(loaded.songs.length, 0);
    assert.match(loaded.issues[0]?.message ?? "", /악보 키/);
  });

  it("rejects two fixed songs with the same title", () => {
    const root = tempRoot();
    writeSong(root, "one", baseSong());
    writeSong(root, "two", baseSong({ id: OTHER_ID, title: "아침을 열며" }));
    const loaded = loadCatalog(root);
    assert.equal(loaded.songs.length, 0);
    assert.equal(loaded.issues.some((issue) => issue.message === "같은 제목의 고정 곡이 있습니다."), true);
  });
});

describe("defaultSheetKey", () => {
  it("opens the preferred key and falls back to the original key", () => {
    const sheets = [{ sheetKey: "Ab" }, { sheetKey: "G" }];
    assert.equal(defaultSheetKey(sheets, "G", "Ab"), "G");
    assert.equal(defaultSheetKey(sheets, "C", "Ab"), "Ab");
    assert.equal(defaultSheetKey(sheets, "C", "D"), "G");
    assert.equal(defaultSheetKey([], "G", "G"), "");
  });
});

describe("sheetCatalogRevision", () => {
  it("changes when a song file changes", () => {
    const root = tempRoot();
    writeSong(root, "slow", baseSong({ categories: { tempo: "느린곡" } }));
    const before = sheetCatalogRevision(root);
    writeSong(root, "slow", baseSong({ title: "아침을 열며 2", categories: { tempo: "빠른곡" } }));
    assert.notEqual(sheetCatalogRevision(root), before);
  });

  it("changes when a key image changes", () => {
    const root = tempRoot();
    writeSong(root, "slow", baseSong());
    const before = sheetCatalogRevision(root);
    writeSong(root, "slow", baseSong(), { "G/lead.png": Buffer.from("different") });
    assert.notEqual(sheetCatalogRevision(root), before);
  });
});

describe("scaffoldSheetSong", () => {
  it("does not create a second folder with the same title", () => {
    const root = tempRoot();
    const created = scaffoldSheetSong(root, "아침을 열며");
    assert.equal(created.ok, true);
    const again = scaffoldSheetSong(root, " 아침을 열며 ");
    assert.deepEqual(again, { ok: false, message: DUPLICATE_TITLE_MESSAGE });
    if (created.ok) {
      const song = JSON.parse(fs.readFileSync(path.join(root, created.slug, "song.json"), "utf8")) as { sheets: unknown };
      assert.deepEqual(song.sheets, []);
    }
  });
});

describe("syncSheetCatalog", () => {
  it("keeps the original-key sheet and adds another key beside it", () => {
    const root = tempRoot();
    const db = openDb();
    writeSong(root, "morning", baseSong());
    const logs: string[] = [];
    syncSheetCatalog(db, root, (message) => logs.push(message));
    const song = songRow(db);
    assert.equal(song?.title, "아침을 열며");
    assert.equal(song?.catalogSlug, "morning");
    const firstSheets = db.prepare("SELECT id, catalog_file AS catalogFile, sheet_key AS sheetKey, label FROM sheets").all() as {
      id: string;
      catalogFile: string;
      sheetKey: string;
      label: string;
    }[];
    assert.equal(firstSheets.length, 1);
    assert.equal(firstSheets[0]?.catalogFile, "G/lead.png");
    assert.equal(firstSheets[0]?.sheetKey, "G");
    assert.equal(firstSheets[0]?.label, "lead");
    assert.equal(fixedSongMessage(db, SONG_ID), FIXED_SONG_MESSAGE);
    const storedScore = db.prepare("SELECT score_file AS scoreFile FROM songs WHERE id = ?").get(SONG_ID) as { scoreFile: string };
    assert.equal(storedScore.scoreFile, "");

    writeSong(
      root,
      "morning",
      baseSong({ title: "아침을 엽니다", artist: "인도", sheets: { G: ["lead.png"], Ab: ["other.png"] } }),
      { "G/lead.png": PNG, "Ab/other.png": PNG },
    );
    syncSheetCatalog(db, root, (message) => logs.push(message));
    assert.equal(songRow(db)?.title, "아침을 엽니다");
    const secondSheets = db.prepare("SELECT id, catalog_file AS catalogFile, sheet_key AS sheetKey FROM sheets").all() as {
      id: string;
      catalogFile: string;
      sheetKey: string;
    }[];
    assert.equal(secondSheets.length, 2);
    assert.equal(secondSheets.find((sheet) => sheet.catalogFile === "G/lead.png")?.id, firstSheets[0]?.id);
    assert.equal(secondSheets.some((sheet) => sheet.sheetKey === "Ab" && sheet.catalogFile === "Ab/other.png"), true);
    assert.deepEqual(logs, []);
    db.close();
  });

  it("skips a fixed song whose title belongs to another song", () => {
    const root = tempRoot();
    const db = openDb();
    const now = Date.now();
    db.prepare(
      `
      INSERT INTO songs (
        id, title, artist, original_key, chart_key, youtube_url, memo, flow, created_at, updated_at
      ) VALUES (?, '아침을 열며', '', 'C', 'C', '', '', '[]', ?, ?)
    `,
    ).run(OTHER_ID, now, now);
    writeSong(root, "morning", baseSong());
    const logs: string[] = [];
    syncSheetCatalog(db, root, (message) => logs.push(message));
    assert.equal(songRow(db), undefined);
    assert.equal(songRow(db, OTHER_ID)?.title, "아침을 열며");
    assert.equal(logs.length, 1);
    assert.match(logs[0] ?? "", /같은 제목의 곡이 이미 있습니다/);
    assert.equal(duplicateTitleMessage(db, "아침을 열며"), DUPLICATE_TITLE_MESSAGE);
    assert.equal(duplicateTitleMessage(db, "다른 곡"), null);
    db.close();
  });

  it("removes an unused fixed song when its folder is gone and keeps one that is on a setlist", () => {
    const root = tempRoot();
    const db = openDb();
    writeSong(root, "morning", baseSong());
    writeSong(root, "walk", baseSong({ id: OTHER_ID, title: "함께 걷는 길" }));
    syncSheetCatalog(db, root, () => {});
    const now = Date.now();
    db.prepare(
      `
      INSERT INTO setlists (id, title, service_date, service_label, notes, created_at, updated_at)
      VALUES (?, '주일', '2026-12-06', '주일 1부', '', ?, ?)
    `,
    ).run(SETLIST_ID, now, now);
    db.prepare(
      `
      INSERT INTO setlist_items (id, setlist_id, song_id, sort_order, performance_key, notes)
      VALUES (?, ?, ?, 0, 'G', '')
    `,
    ).run("bbbbbbbb-cccc-4ddd-8eee-ffffffffffff", SETLIST_ID, SONG_ID);

    fs.rmSync(path.join(root, "morning"), { recursive: true, force: true });
    fs.rmSync(path.join(root, "walk"), { recursive: true, force: true });
    const logs: string[] = [];
    syncSheetCatalog(db, root, (message) => logs.push(message));
    assert.equal(songRow(db)?.catalogSlug, "morning");
    assert.equal(songRow(db, OTHER_ID), undefined);
    assert.equal(logs.some((message) => message.includes("콘티에 들어 있어서")), true);
    db.close();
  });
});
