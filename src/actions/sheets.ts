"use server";

import path from "node:path";
import { getDb } from "@/lib/db";
import { MAX_SHEET_BYTES, SHEET_EXTENSIONS, removeSheetFile, safeOriginalName, writeSheetFile } from "@/lib/files";
import { isId } from "@/lib/ids";
import { refreshApp } from "@/lib/refresh";
import { fixedSongMessage } from "@/lib/sheet-catalog";
import { parseKey } from "@/lib/transpose";
import type { ActionResult, Sheet } from "@/lib/types";
import { MUSICXML_MIME } from "@/lib/sheet-selection";
import { MAX_SCORE_BYTES, musicXmlError } from "@/lib/musicxml";

export async function uploadSheet(formData: FormData): Promise<ActionResult<Sheet>> {
  const songId = String(formData.get("songId") ?? "");
  const sheetKey = String(formData.get("sheetKey") ?? "").trim();
  const label = String(formData.get("label") ?? "").trim();
  const kind = String(formData.get("kind") ?? "");
  const file = formData.get("file");

  if (!isId(songId)) return { ok: false, message: "곡을 찾지 못했습니다." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "악보 파일을 선택해 주세요." };
  if (file.size > MAX_SHEET_BYTES) return { ok: false, message: "악보는 20MB 이하만 올릴 수 있습니다." };
  if (!parseKey(sheetKey)) return { ok: false, message: "악보 키를 지정해 주세요." };
  if (!label || label.length > 80) return { ok: false, message: "악보 이름을 1~80자로 적어 주세요." };
  if (kind !== "image" && kind !== "interactive") return { ok: false, message: "악보 종류를 선택해 주세요." };

  const extension = path.extname(file.name).toLowerCase();
  const mime = kind === "interactive" && [".xml", ".musicxml"].includes(extension)
    ? MUSICXML_MIME
    : kind === "image" ? SHEET_EXTENSIONS[extension] : undefined;
  if (!mime) return { ok: false, message: "선택한 악보 종류에 맞는 파일을 올려 주세요." };
  if (kind === "interactive") {
    if (file.size > MAX_SCORE_BYTES) return { ok: false, message: "MusicXML은 2MB 이하만 올릴 수 있습니다." };
    const error = musicXmlError(await file.text());
    if (error) return { ok: false, message: error };
  }
  const db = getDb();
  const song = db.prepare("SELECT id FROM songs WHERE id = ?").get(songId);
  if (!song) return { ok: false, message: "곡을 찾지 못했습니다." };
  const fixed = fixedSongMessage(db, songId);
  if (fixed) return { ok: false, message: fixed };

  const id = crypto.randomUUID();
  const storedName = `${id}${extension}`;
  const originalName = safeOriginalName(file.name);
  const createdAt = Date.now();
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    await writeSheetFile(storedName, bytes);
    // Recheck after file IO in case the song was removed or converted to a catalog song.
    const fixedNow = fixedSongMessage(getDb(), songId);
    if (fixedNow) {
      removeSheetFile(storedName);
      return { ok: false, message: fixedNow };
    }
    getDb()
      .prepare(
        `
        INSERT INTO sheets (id, song_id, stored_name, original_name, mime, label, sheet_key, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      )
      .run(id, songId, storedName, originalName, mime, label, sheetKey, createdAt);
  } catch (error) {
    removeSheetFile(storedName);
    throw error;
  }
  refreshApp();
  return {
    ok: true,
    data: { id, songId, originalName, mime, label, sheetKey, createdAt },
  };
}

export async function updateSheetMeta(sheetId: string, label: string, sheetKey: string): Promise<ActionResult> {
  if (!isId(sheetId)) return { ok: false, message: "악보를 찾지 못했습니다." };
  const nextLabel = label.trim();
  const nextKey = sheetKey.trim();
  if (!nextLabel || nextLabel.length > 80) return { ok: false, message: "악보 이름을 1~80자로 적어 주세요." };
  if (!parseKey(nextKey)) return { ok: false, message: "악보 키를 지정해 주세요." };
  const db = getDb();
  const song = db.prepare("SELECT song_id AS songId FROM sheets WHERE id = ?").get(sheetId) as { songId: string } | undefined;
  if (!song) return { ok: false, message: "악보를 찾지 못했습니다." };
  const fixed = fixedSongMessage(db, song.songId);
  if (fixed) return { ok: false, message: fixed };
  const result = db
    .prepare("UPDATE sheets SET label = ?, sheet_key = ? WHERE id = ?")
    .run(nextLabel, nextKey, sheetId);
  if (Number(result.changes) === 0) return { ok: false, message: "악보를 찾지 못했습니다." };
  refreshApp();
  return { ok: true, data: null };
}

export async function deleteSheet(sheetId: string): Promise<ActionResult> {
  if (!isId(sheetId)) return { ok: false, message: "악보를 찾지 못했습니다." };
  const db = getDb();
  const row = db.prepare("SELECT song_id AS songId, stored_name AS storedName FROM sheets WHERE id = ?").get(sheetId) as
    | { songId: string; storedName: string }
    | undefined;
  if (!row?.storedName) return { ok: false, message: "악보를 찾지 못했습니다." };
  const fixed = fixedSongMessage(db, row.songId);
  if (fixed) return { ok: false, message: fixed };
  const used = db.prepare("SELECT 1 FROM setlist_items WHERE selected_sheet_id = ? LIMIT 1").get(sheetId);
  if (used) return { ok: false, message: "콘티에서 선택한 악보입니다. 다른 악보를 선택한 뒤 삭제해 주세요." };
  db.prepare("DELETE FROM sheets WHERE id = ?").run(sheetId);
  removeSheetFile(row.storedName);
  refreshApp();
  return { ok: true, data: null };
}
