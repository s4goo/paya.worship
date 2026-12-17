import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { isId } from "./ids.ts";
import { MAX_SHEET_BYTES, SHEET_EXTENSIONS } from "./sheet-format.ts";
import { emptyCategories, normalizeCategories, serializeCategories } from "./song-categories.ts";
import { canonicalKey, compareKeys, parseKey } from "./transpose.ts";
import { youtubeHref } from "./youtube.ts";
import { MUSICXML_MIME } from "./sheet-selection.ts";
import { MAX_SCORE_BYTES, musicXmlError } from "./musicxml.ts";

export const FIXED_SONG_MESSAGE = "고정 곡은 sheets 폴더에서만 수정할 수 있습니다.";
export const DUPLICATE_TITLE_MESSAGE = "같은 제목의 곡이 이미 있습니다.";

export type CatalogSheet = {
  file: string;
  label: string;
  key: string;
  mime: string;
};

export type CatalogSong = {
  slug: string;
  id: string;
  title: string;
  artist: string;
  originalKey: string;
  youtubeUrl: string;
  memo: string;
  categories: Record<string, string>;
  sheets: CatalogSheet[];
  score: string;
  scoreName: string;
  scoreKey: string;
};

export type CatalogIssue = {
  slug: string;
  message: string;
};

export type CatalogLoad = {
  songs: CatalogSong[];
  issues: CatalogIssue[];
  folderSlugs: string[];
};

type SongRow = {
  id: string;
  title: string;
  artist: string;
  originalKey: string;
  youtubeUrl: string;
  memo: string;
  categories: string;
  catalogSlug: string | null;
  scoreFile: string;
};

type SheetRow = {
  id: string;
  catalogFile: string;
  label: string;
  sheetKey: string;
  mime: string;
  originalName: string;
};

export function sheetCatalogRoot() {
  return path.resolve(process.cwd(), "sheets");
}

export function sheetCatalogRevision(root = sheetCatalogRoot()) {
  // Read the live catalog without making the workspace a build dependency.
  if (!fs.existsSync(/* turbopackIgnore: true */ root)) return "";
  const stamps: string[] = [];
  for (const entry of fs.readdirSync(/* turbopackIgnore: true */ root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    const dir = path.join(/* turbopackIgnore: true */ root, entry.name);
    stamps.push(`${entry.name}:${fileStamps(dir).join(",")}`);
  }
  return stamps.sort().join("|");
}

export function catalogSheetAbsolutePath(root: string, slug: string, file: string) {
  if (!slug || slug !== path.basename(slug) || slug === "." || slug === "..") {
    throw new Error("잘못된 악보 경로입니다.");
  }
  const parts = file.split("/");
  if (parts.some((part) => !part || part === "." || part === ".." || /[\\:]/.test(part))) {
    throw new Error("잘못된 악보 경로입니다.");
  }
  const songDir = path.resolve(root, slug);
  const full = path.resolve(songDir, ...parts);
  if (!full.startsWith(songDir + path.sep)) throw new Error("잘못된 악보 경로입니다.");
  return full;
}

export function catalogScoreAbsolutePath(root: string, slug: string, file: string) {
  if (!slug || slug !== path.basename(slug) || slug === "." || slug === "..") {
    throw new Error("잘못된 악보 경로입니다.");
  }
  if (!file || file !== path.basename(file) || file === "." || file === "..") {
    throw new Error("잘못된 악보 경로입니다.");
  }
  const songDir = path.resolve(root, slug);
  const full = path.resolve(songDir, file);
  if (!full.startsWith(songDir + path.sep)) throw new Error("잘못된 악보 경로입니다.");
  return full;
}

export function loadCatalog(root: string): CatalogLoad {
  if (!fs.existsSync(root)) return { songs: [], issues: [], folderSlugs: [] };

  const songs: CatalogSong[] = [];
  const issues: CatalogIssue[] = [];
  const folderSlugs: string[] = [];

  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    if (entry.name !== path.basename(entry.name)) continue;
    folderSlugs.push(entry.name);
    const parsed = readSongFolder(root, entry.name);
    issues.push(...parsed.issues);
    if (parsed.song) songs.push(parsed.song);
  }

  const blocked = new Set<string>();
  const byId = new Map<string, CatalogSong[]>();
  const byTitle = new Map<string, CatalogSong[]>();
  for (const song of songs) {
    const idGroup = byId.get(song.id) ?? [];
    idGroup.push(song);
    byId.set(song.id, idGroup);
    const titleGroup = byTitle.get(song.title) ?? [];
    titleGroup.push(song);
    byTitle.set(song.title, titleGroup);
  }
  for (const group of byId.values()) {
    if (group.length < 2) continue;
    for (const song of group) {
      blocked.add(song.slug);
      issues.push({ slug: song.slug, message: "같은 id가 다른 고정 곡에도 있습니다." });
    }
  }
  for (const group of byTitle.values()) {
    if (group.length < 2) continue;
    for (const song of group) {
      blocked.add(song.slug);
      issues.push({ slug: song.slug, message: "같은 제목의 고정 곡이 있습니다." });
    }
  }

  return { songs: songs.filter((song) => !blocked.has(song.slug)), issues, folderSlugs };
}

export function scaffoldSheetSong(root: string, title: string) {
  const trimmed = title.trim();
  if (!trimmed) return { ok: false as const, message: "곡 제목을 입력해 주세요." };
  if (trimmed.length > 120) return { ok: false as const, message: "곡 제목은 120자 이하로 적어 주세요." };

  const loaded = loadCatalog(root);
  if (loaded.songs.some((song) => song.title === trimmed)) {
    return { ok: false as const, message: DUPLICATE_TITLE_MESSAGE };
  }

  const slug = sheetSlug(trimmed);
  if (!slug) return { ok: false as const, message: "폴더 이름으로 쓸 수 없는 제목입니다." };
  const dir = path.join(root, slug);
  if (fs.existsSync(dir)) return { ok: false as const, message: "같은 폴더가 이미 있습니다." };

  const id = crypto.randomUUID();
  const song = {
    id,
    title: trimmed,
    artist: "",
    originalKey: "G",
    youtubeUrl: "",
    memo: "",
    categories: emptyCategories(),
    sheets: [],
  };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "song.json"), `${JSON.stringify(song, null, 2)}\n`);
  return { ok: true as const, slug, id };
}

export function fixedSongMessage(db: DatabaseSync, songId: string) {
  const row = db.prepare("SELECT catalog_slug AS catalogSlug FROM songs WHERE id = ?").get(songId) as
    | { catalogSlug: string | null }
    | undefined;
  if (!row?.catalogSlug) return null;
  return FIXED_SONG_MESSAGE;
}

export function duplicateTitleMessage(db: DatabaseSync, title: string, exceptId?: string) {
  const trimmed = title.trim();
  const rows = db.prepare("SELECT id, title FROM songs").all() as { id: string; title: string }[];
  if (rows.some((row) => row.id !== exceptId && row.title.trim() === trimmed)) return DUPLICATE_TITLE_MESSAGE;
  return null;
}

export function syncSheetCatalog(db: DatabaseSync, root = sheetCatalogRoot(), warn: (message: string) => void = console.warn) {
  const loaded = loadCatalog(root);
  for (const issue of loaded.issues) warn(`고정 곡 ${issue.slug}: ${issue.message}`);

  const existing = db
    .prepare(
      `
      SELECT id, title, catalog_slug AS catalogSlug
      FROM songs
    `,
    )
    .all() as { id: string; title: string; catalogSlug: string | null }[];
  const updatingIds = new Set(loaded.songs.map((song) => song.id));
  const taken = new Map<string, string>();
  for (const row of existing) {
    if (updatingIds.has(row.id)) continue;
    const title = row.title.trim();
    if (!taken.has(title)) taken.set(title, row.id);
  }

  const applicable: CatalogSong[] = [];
  for (const song of loaded.songs) {
    const owner = taken.get(song.title);
    if (owner && owner !== song.id) {
      warn(`고정 곡 ${song.slug}: ${DUPLICATE_TITLE_MESSAGE}`);
      continue;
    }
    taken.set(song.title, song.id);
    applicable.push(song);
  }

  db.exec("BEGIN IMMEDIATE");
  try {
    for (const song of applicable) upsertSong(db, song);
    const slugs = new Set(loaded.folderSlugs);
    const catalogRows = db
      .prepare("SELECT id, title, catalog_slug AS catalogSlug FROM songs WHERE catalog_slug IS NOT NULL")
      .all() as { id: string; title: string; catalogSlug: string }[];
    for (const row of catalogRows) {
      if (slugs.has(row.catalogSlug)) continue;
      const used = db.prepare("SELECT COUNT(*) AS count FROM setlist_items WHERE song_id = ?").get(row.id) as
        | { count: number | bigint }
        | undefined;
      if (Number(used?.count ?? 0) > 0) {
        warn(`고정 곡 ${row.catalogSlug}: 콘티에 들어 있어서 폴더가 없어도 남겨 두었습니다.`);
        continue;
      }
      db.prepare("DELETE FROM songs WHERE id = ?").run(row.id);
    }
    db.exec("COMMIT");
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // The original error is the one the caller needs.
    }
    throw error;
  }
}

function sheetSlug(title: string) {
  return title
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/^\.+$/, "")
    .slice(0, 80);
}

function fileStamps(dir: string, prefix = ""): string[] {
  if (!fs.existsSync(dir)) return [];
  const names = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith("."))
    .sort((left, right) => left.name.localeCompare(right.name));
  const stamps: string[] = [];
  for (const entry of names) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      stamps.push(...fileStamps(full, rel));
      continue;
    }
    if (!entry.isFile()) continue;
    const stat = fs.statSync(full);
    stamps.push(`${rel}:${stat.mtimeMs}:${stat.size}`);
  }
  return stamps;
}

function upsertSong(db: DatabaseSync, song: CatalogSong) {
  const now = Date.now();
  const current = db
    .prepare(
      `
      SELECT
        title,
        artist,
        original_key AS originalKey,
        youtube_url AS youtubeUrl,
        memo,
        categories,
        catalog_slug AS catalogSlug,
        score_file AS scoreFile
      FROM songs
      WHERE id = ?
    `,
    )
    .get(song.id) as SongRow | undefined;

  if (!current) {
    db.prepare(
      `
      INSERT INTO songs (
        id, title, artist, original_key, chart_key, tempo, time_signature, youtube_url, memo, categories, flow, created_at, updated_at, catalog_slug, score_file
      ) VALUES (?, ?, ?, ?, ?, NULL, '4/4', ?, ?, ?, '[]', ?, ?, ?, ?)
    `,
    ).run(
      song.id,
      song.title,
      song.artist,
      song.originalKey,
      song.originalKey,
      song.youtubeUrl,
      song.memo,
      serializeCategories(song.categories),
      now,
      now,
      song.slug,
      song.score,
    );
  } else if (
    current.title !== song.title ||
    current.artist !== song.artist ||
    current.originalKey !== song.originalKey ||
    current.youtubeUrl !== song.youtubeUrl ||
    current.memo !== song.memo ||
    current.categories !== serializeCategories(song.categories) ||
    current.catalogSlug !== song.slug ||
    current.scoreFile !== song.score
  ) {
    db.prepare(
      `
      UPDATE songs
      SET title = ?, artist = ?, original_key = ?, chart_key = ?, youtube_url = ?, memo = ?, categories = ?, catalog_slug = ?, score_file = ?, updated_at = ?
      WHERE id = ?
    `,
    ).run(
      song.title,
      song.artist,
      song.originalKey,
      song.originalKey,
      song.youtubeUrl,
      song.memo,
      serializeCategories(song.categories),
      song.slug,
      song.score,
      now,
      song.id,
    );
  }

  syncSheets(db, song, now);
}

function syncSheets(db: DatabaseSync, song: CatalogSong, now: number) {
  const rows = db
    .prepare(
      `
      SELECT
        id,
        catalog_file AS catalogFile,
        label,
        sheet_key AS sheetKey,
        mime,
        original_name AS originalName
      FROM sheets
      WHERE song_id = ?
    `,
    )
    .all(song.id) as SheetRow[];
  const byFile = new Map(rows.filter((row) => row.catalogFile).map((row) => [row.catalogFile, row]));
  const keep = new Set<string>();

  const sheets = [...song.sheets];
  if (song.score) sheets.push({ file: song.score, label: song.scoreName, key: song.scoreKey, mime: MUSICXML_MIME });
  for (const sheet of sheets) {
    keep.add(sheet.file);
    const found = byFile.get(sheet.file);
    if (!found) {
      db.prepare(
        `
        INSERT INTO sheets (
          id, song_id, stored_name, original_name, mime, label, sheet_key, created_at, catalog_file
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      ).run(crypto.randomUUID(), song.id, sheet.file, sheet.file.split("/").at(-1) ?? sheet.file, sheet.mime, sheet.label, sheet.key, now, sheet.file);
      continue;
    }
    const originalName = sheet.file.split("/").at(-1) ?? sheet.file;
    if (
      found.label === sheet.label &&
      found.sheetKey === sheet.key &&
      found.mime === sheet.mime &&
      found.originalName === originalName
    ) {
      continue;
    }
    db.prepare("UPDATE sheets SET original_name = ?, mime = ?, label = ?, sheet_key = ? WHERE id = ?").run(
      originalName,
      sheet.mime,
      sheet.label,
      sheet.key,
      found.id,
    );
  }

  for (const row of rows) {
    if (!row.catalogFile || keep.has(row.catalogFile)) continue;
    db.prepare("DELETE FROM sheets WHERE id = ?").run(row.id);
  }
}

function readSongFolder(root: string, slug: string) {
  const issues: CatalogIssue[] = [];
  const songPath = path.join(root, slug, "song.json");
  if (!fs.existsSync(songPath)) {
    return { song: null, issues: [{ slug, message: "song.json이 없습니다." }] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(songPath, "utf8")) as unknown;
  } catch {
    return { song: null, issues: [{ slug, message: "song.json을 읽지 못했습니다." }] };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { song: null, issues: [{ slug, message: "song.json을 읽지 못했습니다." }] };
  }

  const record = parsed as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id : "";
  const title = typeof record.title === "string" ? record.title.trim() : "";
  const artist = typeof record.artist === "string" ? record.artist.trim() : "";
  const originalKey = typeof record.originalKey === "string" ? record.originalKey.trim() : "";
  const youtubeRaw = typeof record.youtubeUrl === "string" ? record.youtubeUrl.trim() : "";
  const memo = typeof record.memo === "string" ? record.memo.trim() : "";
  const parsedCategories = normalizeCategories(record.categories);
  if (parsedCategories.message) issues.push({ slug, message: parsedCategories.message });
  const categories = parsedCategories.categories;

  if (!isId(id)) issues.push({ slug, message: "곡 id를 확인해 주세요." });
  if (!title) issues.push({ slug, message: "곡 제목을 입력해 주세요." });
  if (title.length > 120) issues.push({ slug, message: "곡 제목은 120자 이하로 적어 주세요." });
  if (artist.length > 120) issues.push({ slug, message: "아티스트 이름은 120자 이하로 적어 주세요." });
  if (!parseKey(originalKey)) issues.push({ slug, message: "원곡 키를 확인해 주세요." });
  if (memo.length > 2000) issues.push({ slug, message: "메모는 2000자 이하로 적어 주세요." });

  let youtubeUrl = "";
  if (youtubeRaw) {
    const href = youtubeHref(youtubeRaw);
    if (!href) issues.push({ slug, message: "유튜브 주소를 확인해 주세요." });
    else youtubeUrl = href;
  }

  const parsedSheets = readSheetMap(root, slug, record.sheets);
  issues.push(...parsedSheets.issues.map((message) => ({ slug, message })));
  const parsedScore = readScore(root, slug, record.score);
  if (parsedScore.issue) issues.push({ slug, message: parsedScore.issue });
  const scoreConfig = record.score && typeof record.score === "object" ? record.score as Record<string, unknown> : null;
  const scoreName = scoreConfig ? String(scoreConfig.name ?? "").trim() : `${title} 악보`;
  const scoreKey = scoreConfig ? String(scoreConfig.key ?? "").trim() : originalKey;
  if (parsedScore.score && (!scoreName || scoreName.length > 80 || !parseKey(scoreKey))) {
    issues.push({ slug, message: "인터랙티브 악보의 name과 key를 확인해 주세요." });
  }
  if (parsedScore.score && parsedSheets.sheets.some((sheet) => sheet.file === parsedScore.score)) {
    issues.push({ slug, message: "같은 악보 파일이 두 번 적혀 있습니다." });
  }

  if (issues.length > 0) return { song: null, issues };
  return {
    song: {
      slug,
      id,
      title,
      artist,
      originalKey,
      youtubeUrl,
      memo,
      categories,
      sheets: parsedSheets.sheets,
      score: parsedScore.score,
      scoreName,
      scoreKey,
    },
    issues,
  };
}

function readScore(root: string, slug: string, value: unknown) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    value = (value as Record<string, unknown>).file;
    if (typeof value !== "string" || !value.trim()) return { score: "", issue: "MusicXML 파일 이름을 적어 주세요." };
  }
  if (value == null || value === "") return { score: "", issue: null };
  if (typeof value !== "string") return { score: "", issue: "MusicXML 파일 이름을 적어 주세요." };
  const file = value.trim();
  const extension = path.extname(file).toLowerCase();
  if (!file || file !== path.basename(file) || (extension !== ".musicxml" && extension !== ".xml")) {
    return { score: "", issue: "MusicXML 파일 이름을 적어 주세요." };
  }
  let full: string;
  try {
    full = catalogScoreAbsolutePath(root, slug, file);
  } catch {
    return { score: "", issue: "MusicXML 파일 이름을 적어 주세요." };
  }
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return { score: "", issue: "MusicXML 파일이 없습니다." };
  if (fs.statSync(full).size > MAX_SCORE_BYTES) return { score: "", issue: "MusicXML은 2MB 이하만 둘 수 있습니다." };
  const error = musicXmlError(fs.readFileSync(full, "utf8"));
  if (error) return { score: "", issue: error };
  return { score: file, issue: null };
}

function readNamedSheets(root: string, slug: string, entries: unknown[]) {
  const sheets: CatalogSheet[] = [];
  const issues: string[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      issues.push("악보 설정에 type, name, key, file을 적어 주세요.");
      continue;
    }
    const config = entry as Record<string, unknown>;
    const name = typeof config.name === "string" ? config.name.trim() : "";
    const key = typeof config.key === "string" ? config.key.trim() : "";
    const file = typeof config.file === "string" ? config.file.trim() : "";
    if (!name || name.length > 80 || !parseKey(key) || !file) {
      issues.push("악보 이름(name), 키(key), 파일(file)을 확인해 주세요.");
      continue;
    }
    if (seen.has(file)) {
      issues.push("같은 악보 파일이 두 번 적혀 있습니다.");
      continue;
    }
    seen.add(file);
    if (config.type === "interactive") {
      const parsed = readScore(root, slug, file);
      if (parsed.issue) issues.push(parsed.issue);
      else sheets.push({ file, label: name, key, mime: MUSICXML_MIME });
      continue;
    }
    if (config.type !== "image") {
      issues.push("악보 type은 image 또는 interactive여야 합니다.");
      continue;
    }
    const mime = SHEET_EXTENSIONS[path.extname(file).toLowerCase()];
    if (!mime) {
      issues.push("이미지 악보는 PNG, JPG, WEBP, GIF 파일이어야 합니다.");
      continue;
    }
    try {
      const full = catalogSheetAbsolutePath(root, slug, file);
      if (!fs.statSync(full).isFile()) throw new Error();
      if (fs.statSync(full).size > MAX_SHEET_BYTES) {
        issues.push("악보는 20MB 이하만 올릴 수 있습니다.");
        continue;
      }
      sheets.push({ file, label: name, key, mime });
    } catch {
      issues.push("악보 파일 경로를 확인해 주세요.");
    }
  }
  return { sheets, issues };
}

function readSheetMap(root: string, slug: string, value: unknown) {
  // A song can have only a MusicXML score, with no key-folder images.
  if (value == null) return { sheets: [] as CatalogSheet[], issues: [] as string[] };
  if (Array.isArray(value)) {
    return readNamedSheets(root, slug, value);
  }
  if (!value || typeof value !== "object") {
    return { sheets: [] as CatalogSheet[], issues: ["악보 목록을 확인해 주세요."] };
  }

  const sheets: CatalogSheet[] = [];
  const issues: string[] = [];
  const seen = new Set<string>();
  const entries = Object.entries(value).sort(([left], [right]) => compareKeys(left, right));
  for (const [rawKey, files] of entries) {
    const key = canonicalKey(rawKey);
    if (!key || key !== rawKey) {
      issues.push("악보 키를 확인해 주세요.");
      continue;
    }
    if (!Array.isArray(files) || files.length === 0) {
      issues.push(`${key} 악보 파일을 적어 주세요.`);
      continue;
    }
    for (const entry of files) {
      const sheet = readSheetFile(root, slug, key, entry, seen);
      if (sheet.issue) issues.push(sheet.issue);
      if (sheet.sheet) sheets.push(sheet.sheet);
    }
  }
  return { sheets, issues };
}

function readSheetFile(root: string, slug: string, key: string, entry: unknown, seen: Set<string>) {
  if (typeof entry !== "string") return { sheet: null, issue: `${key} 악보 파일을 확인해 주세요.` };
  const file = entry;
  if (!file || file !== path.basename(file)) return { sheet: null, issue: "악보 파일 이름이 올바르지 않습니다." };
  const relative = `${key}/${file}`;
  if (seen.has(relative)) return { sheet: null, issue: "같은 악보 파일이 두 번 적혀 있습니다." };
  seen.add(relative);

  const extension = path.extname(file).toLowerCase();
  const mime = SHEET_EXTENSIONS[extension];
  if (!mime) return { sheet: null, issue: "PNG, JPG, WEBP, GIF 이미지만 올릴 수 있습니다." };

  let full: string;
  try {
    full = catalogSheetAbsolutePath(root, slug, relative);
  } catch {
    return { sheet: null, issue: "악보 파일 이름이 올바르지 않습니다." };
  }
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return { sheet: null, issue: "악보 파일이 없습니다." };
  if (fs.statSync(full).size > MAX_SHEET_BYTES) return { sheet: null, issue: "악보는 20MB 이하만 올릴 수 있습니다." };

  const label = path.basename(file, path.extname(file)) || "악보";
  if (label.length > 80) return { sheet: null, issue: "악보 이름은 80자 이하로 적어 주세요." };
  return { sheet: { file: relative, label, key, mime }, issue: null };
}
