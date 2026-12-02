import "server-only";
import { io } from "next/cache";
import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { getDb } from "@/lib/db";
import { emptyCategories, normalizeCategories } from "@/lib/song-categories";
import { formatISODate } from "@/lib/format";
import { readParts, type LegacySection } from "@/lib/parts";
import { readSetlistAssignments } from "@/lib/setlist-assignments";
import { defaultSheetId, sheetKind } from "@/lib/sheet-selection";
import type {
  HomeBoard,
  SetlistDetail,
  SetlistItem,
  SetlistSummary,
  Sheet,
  SongDetail,
  SongOption,
  SongSummary,
} from "@/lib/types";

type Row = Record<string, SQLOutputValue>;

function text(value: SQLOutputValue | undefined) {
  return typeof value === "string" ? value : "";
}

function integer(value: SQLOutputValue | undefined) {
  if (typeof value === "number") return value;
  if (typeof value === "bigint") return Number(value);
  return 0;
}

function categoriesOf(value: SQLOutputValue | undefined) {
  if (typeof value !== "string" || value.length === 0) return emptyCategories();
  try {
    return normalizeCategories(JSON.parse(value)).categories;
  } catch {
    return emptyCategories();
  }
}

function jsonValue(value: SQLOutputValue | undefined) {
  if (typeof value !== "string" || value.length === 0) return [];
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return [];
  }
}

function mapLegacy(row: Row): LegacySection {
  return { id: text(row.id), type: text(row.type), label: text(row.label) };
}

function mapSheet(row: Row): Sheet {
  return {
    id: text(row.id),
    songId: text(row.songId),
    originalName: text(row.originalName),
    mime: text(row.mime),
    label: text(row.label),
    sheetKey: text(row.sheetKey),
    createdAt: integer(row.createdAt),
  };
}

const sectionSql = `
  SELECT
    id,
    song_id AS songId,
    type,
    label,
    body,
    sort_order AS sortOrder
  FROM sections
`;

const sheetSql = `
  SELECT
    id,
    song_id AS songId,
    original_name AS originalName,
    mime,
    label,
    sheet_key AS sheetKey,
    created_at AS createdAt
  FROM sheets
`;

export async function todayISODate() {
  await io();
  return formatISODate(new Date());
}

export async function listSongs(): Promise<SongSummary[]> {
  await io();
  const rows = getDb()
    .prepare(
      `
      SELECT
        id,
        title,
        artist,
        original_key AS originalKey,
        flow,
        updated_at AS updatedAt,
        catalog_slug AS catalogSlug,
        categories
      FROM songs
      ORDER BY title COLLATE NOCASE, title
    `,
    )
    .all() as Row[];

  return rows.map((row) => ({
    id: text(row.id),
    title: text(row.title),
    artist: text(row.artist),
    originalKey: text(row.originalKey),
    partCount: readParts(jsonValue(row.flow)).length,
    updatedAt: integer(row.updatedAt),
    fixed: text(row.catalogSlug).length > 0,
    categories: categoriesOf(row.categories),
  }));
}

export async function listSongOptions(): Promise<SongOption[]> {
  await io();
  const rows = getDb()
    .prepare(
      `
      SELECT id, title, artist, original_key AS originalKey
      FROM songs
      ORDER BY title COLLATE NOCASE, title
    `,
    )
    .all() as Row[];

  return rows.map((row) => ({
    id: text(row.id),
    title: text(row.title),
    artist: text(row.artist),
    originalKey: text(row.originalKey),
  }));
}

export async function getSong(id: string): Promise<SongDetail | null> {
  await io();
  const db = getDb();
  const row = db
    .prepare(
      `
      SELECT
        id,
        title,
        artist,
        original_key AS originalKey,
        youtube_url AS youtubeUrl,
        memo,
        flow,
        created_at AS createdAt,
        updated_at AS updatedAt,
        catalog_slug AS catalogSlug,
        categories,
        score_file AS scoreFile
      FROM songs
      WHERE id = ?
    `,
    )
    .get(id) as Row | undefined;
  if (!row) return null;

  const sections = db
    .prepare(`${sectionSql} WHERE song_id = ? ORDER BY sort_order, rowid`)
    .all(id) as Row[];
  const sheets = db.prepare(`${sheetSql} WHERE song_id = ? ORDER BY created_at, rowid`).all(id) as Row[];

  return {
    id: text(row.id),
    title: text(row.title),
    artist: text(row.artist),
    originalKey: text(row.originalKey),
    youtubeUrl: text(row.youtubeUrl),
    memo: text(row.memo),
    flow: readParts(jsonValue(row.flow), sections.map(mapLegacy)),
    createdAt: integer(row.createdAt),
    updatedAt: integer(row.updatedAt),
    fixed: text(row.catalogSlug).length > 0,
    categories: categoriesOf(row.categories),
    hasScore: sheets.some((sheet) => sheetKind(text(sheet.mime)) === "interactive"),
    sheets: sheets.map(mapSheet),
  };
}

async function listSetlistSummaries(): Promise<SetlistSummary[]> {
  await io();
  const db = getDb();
  const setlists = db
    .prepare(
      `
      SELECT
        id,
        title,
        service_date AS serviceDate,
        service_label AS serviceLabel,
        notes,
        updated_at AS updatedAt
      FROM setlists
    `,
    )
    .all() as Row[];
  const previews = db
    .prepare(
      `
      SELECT
        setlist_items.setlist_id AS setlistId,
        setlist_items.sort_order AS sortOrder,
        setlist_items.performance_key AS performanceKey,
        songs.title AS title
      FROM setlist_items
      JOIN songs ON songs.id = setlist_items.song_id
      ORDER BY setlist_items.sort_order, setlist_items.rowid
    `,
    )
    .all() as Row[];
  const itemsBySetlist = new Map<string, SetlistSummary["items"]>();
  for (const preview of previews) {
    const setlistId = text(preview.setlistId);
    const items = itemsBySetlist.get(setlistId) ?? [];
    items.push({ title: text(preview.title), performanceKey: text(preview.performanceKey) });
    itemsBySetlist.set(setlistId, items);
  }

  return setlists
    .map((row) => ({
      id: text(row.id),
      title: text(row.title),
      serviceDate: text(row.serviceDate),
      serviceLabel: text(row.serviceLabel),
      notes: text(row.notes),
      updatedAt: integer(row.updatedAt),
      items: itemsBySetlist.get(text(row.id)) ?? [],
    }))
    .sort((a, b) => b.serviceDate.localeCompare(a.serviceDate) || b.updatedAt - a.updatedAt);
}

export async function getHomeBoard(): Promise<HomeBoard> {
  await io();
  const today = formatISODate(new Date());
  const songCount = integer(
    (getDb().prepare("SELECT COUNT(*) AS count FROM songs").get() as Row | undefined)?.count,
  );
  const summaries = await listSetlistSummaries();
  const todaySetlists = summaries
    .filter((setlist) => setlist.serviceDate === today)
    .sort((a, b) => a.title.localeCompare(b.title, "ko"));
  const future = summaries
    .filter((setlist) => setlist.serviceDate > today)
    .sort((a, b) => a.serviceDate.localeCompare(b.serviceDate) || a.title.localeCompare(b.title, "ko"));
  const nextDate = future[0]?.serviceDate;
  const nextSetlists = nextDate ? future.filter((setlist) => setlist.serviceDate === nextDate) : [];
  const recentSetlists = summaries.filter((setlist) => setlist.serviceDate < today).slice(0, 3);

  return {
    today,
    songCount,
    setlistCount: summaries.length,
    todaySetlists,
    nextSetlists,
    recentSetlists,
  };
}

export async function listSetlists() {
  return listSetlistSummaries();
}

export async function getSetlist(id: string): Promise<SetlistDetail | null> {
  await io();
  return readSetlist(getDb(), id);
}

export function readSetlist(db: DatabaseSync, id: string): SetlistDetail | null {
  const row = db
    .prepare(
      `
      SELECT
        id,
        title,
        service_date AS serviceDate,
        service_label AS serviceLabel,
        assignments,
        notes,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM setlists
      WHERE id = ?
    `,
    )
    .get(id) as Row | undefined;
  if (!row) return null;

  const itemRows = db
    .prepare(
      `
      SELECT
        setlist_items.id AS id,
        setlist_items.song_id AS songId,
        setlist_items.sort_order AS sortOrder,
        setlist_items.performance_key AS performanceKey,
        setlist_items.selected_sheet_id AS selectedSheetId,
        setlist_items.flow AS itemFlow,
        setlist_items.notes AS notes,
        songs.title AS songTitle,
        songs.artist AS artist,
        songs.original_key AS originalKey,
        songs.youtube_url AS youtubeUrl,
        songs.flow AS songFlow,
        songs.score_file AS scoreFile
      FROM setlist_items
      JOIN songs ON songs.id = setlist_items.song_id
      WHERE setlist_items.setlist_id = ?
      ORDER BY setlist_items.sort_order, setlist_items.rowid
    `,
    )
    .all(id) as Row[];

  const songIds = [...new Set(itemRows.map((item) => text(item.songId)))];
  const legacyBySong = new Map<string, LegacySection[]>();
  const sheetsBySong = new Map<string, Sheet[]>();
  if (songIds.length > 0) {
    const marks = songIds.map(() => "?").join(", ");
    const sections = db
      .prepare(`${sectionSql} WHERE song_id IN (${marks}) ORDER BY sort_order, rowid`)
      .all(...songIds) as Row[];
    const sheets = db
      .prepare(`${sheetSql} WHERE song_id IN (${marks}) ORDER BY created_at, rowid`)
      .all(...songIds) as Row[];
    for (const section of sections) {
      const legacy = mapLegacy(section);
      const songId = text(section.songId);
      const list = legacyBySong.get(songId) ?? [];
      list.push(legacy);
      legacyBySong.set(songId, list);
    }
    for (const sheet of sheets.map(mapSheet)) {
      const list = sheetsBySong.get(sheet.songId) ?? [];
      list.push(sheet);
      sheetsBySong.set(sheet.songId, list);
    }
  }

  const items: SetlistItem[] = itemRows.map((item) => {
    const legacy = legacyBySong.get(text(item.songId)) ?? [];
    const songFlow = readParts(jsonValue(item.songFlow), legacy);
    return {
      id: text(item.id),
      songId: text(item.songId),
      sortOrder: integer(item.sortOrder),
      performanceKey: text(item.performanceKey),
      selectedSheetId: item.selectedSheetId == null
        ? defaultSheetId(sheetsBySong.get(text(item.songId)) ?? [], text(item.performanceKey))
        : text(item.selectedSheetId),
      flow: item.itemFlow == null ? songFlow : readParts(jsonValue(item.itemFlow), legacy),
      notes: text(item.notes),
      songTitle: text(item.songTitle),
      artist: text(item.artist),
      originalKey: text(item.originalKey),
      youtubeUrl: text(item.youtubeUrl),
      songFlow,
      hasScore: (sheetsBySong.get(text(item.songId)) ?? []).some((sheet) => sheetKind(sheet.mime) === "interactive"),
      sheets: sheetsBySong.get(text(item.songId)) ?? [],
    };
  });

  return {
    id: text(row.id),
    title: text(row.title),
    serviceDate: text(row.serviceDate),
    serviceLabel: text(row.serviceLabel),
    assignments: readSetlistAssignments(jsonValue(row.assignments)),
    notes: text(row.notes),
    createdAt: integer(row.createdAt),
    updatedAt: integer(row.updatedAt),
    items,
  };
}

export async function getScoreFile(id: string) {
  await io();
  const row = getDb()
    .prepare(
      `
      SELECT catalog_slug AS catalogSlug, score_file AS scoreFile
      FROM songs
      WHERE id = ?
    `,
    )
    .get(id) as Row | undefined;
  if (!row) return null;
  const catalogSlug = text(row.catalogSlug);
  const scoreFile = text(row.scoreFile);
  if (!catalogSlug || !scoreFile) return null;
  return { catalogSlug, scoreFile };
}

export async function getSheetFile(id: string) {
  await io();
  const row = getDb()
    .prepare(
      `
      SELECT
        sheets.stored_name AS storedName,
        sheets.original_name AS originalName,
        sheets.mime AS mime,
        sheets.catalog_file AS catalogFile,
        songs.catalog_slug AS catalogSlug
      FROM sheets
      JOIN songs ON songs.id = sheets.song_id
      WHERE sheets.id = ?
    `,
    )
    .get(id) as Row | undefined;
  if (!row) return null;
  return {
    storedName: text(row.storedName),
    originalName: text(row.originalName),
    mime: text(row.mime),
    catalogFile: text(row.catalogFile),
    catalogSlug: text(row.catalogSlug),
  };
}
