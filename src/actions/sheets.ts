"use server";

import path from "node:path";
import { getDb } from "@/lib/db";
import { MAX_SHEET_BYTES, SHEET_EXTENSIONS, removeSheetFile, safeOriginalName, writeSheetFile } from "@/lib/files";
import { isId } from "@/lib/ids";
import { refreshApp } from "@/lib/refresh";
import { parseKey } from "@/lib/transpose";
import type { ActionResult, Sheet } from "@/lib/types";

export async function uploadSheet(formData: FormData): Promise<ActionResult<Sheet>> {
  const songId = String(formData.get("songId") ?? "");
  const label = String(formData.get("label") ?? "").trim() || "악보";
  const sheetKey = String(formData.get("sheetKey") ?? "").trim();
  const file = formData.get("file");

  if (!isId(songId)) return { ok: false, message: "곡을 찾지 못했습니다." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "악보 파일을 선택해 주세요." };
  if (file.size > MAX_SHEET_BYTES) return { ok: false, message: "악보는 20MB 이하만 올릴 수 있습니다." };
  if (label.length > 80) return { ok: false, message: "악보 이름은 80자 이하로 적어 주세요." };
  if (sheetKey && !parseKey(sheetKey)) return { ok: false, message: "악보 키를 확인해 주세요." };

  const extension = path.extname(file.name).toLowerCase();
  const mime = SHEET_EXTENSIONS[extension];
  if (!mime) return { ok: false, message: "PDF, PNG, JPG, WEBP 파일만 올릴 수 있습니다." };
  const song = getDb().prepare("SELECT id FROM songs WHERE id = ?").get(songId);
  if (!song) return { ok: false, message: "곡을 찾지 못했습니다." };

  const id = crypto.randomUUID();
  const storedName = `${id}${extension}`;
  const originalName = safeOriginalName(file.name);
  const createdAt = Date.now();
  const bytes = new Uint8Array(await file.arrayBuffer());
  await writeSheetFile(storedName, bytes);
  try {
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
  const nextLabel = label.trim() || "악보";
  const nextKey = sheetKey.trim();
  if (nextLabel.length > 80) return { ok: false, message: "악보 이름은 80자 이하로 적어 주세요." };
  if (nextKey && !parseKey(nextKey)) return { ok: false, message: "악보 키를 확인해 주세요." };
  const result = getDb()
    .prepare("UPDATE sheets SET label = ?, sheet_key = ? WHERE id = ?")
    .run(nextLabel, nextKey, sheetId);
  if (Number(result.changes) === 0) return { ok: false, message: "악보를 찾지 못했습니다." };
  refreshApp();
  return { ok: true, data: null };
}

export async function deleteSheet(sheetId: string): Promise<ActionResult> {
  if (!isId(sheetId)) return { ok: false, message: "악보를 찾지 못했습니다." };
  const row = getDb().prepare("SELECT stored_name AS storedName FROM sheets WHERE id = ?").get(sheetId) as
    | { storedName: string }
    | undefined;
  if (!row?.storedName) return { ok: false, message: "악보를 찾지 못했습니다." };
  getDb().prepare("DELETE FROM sheets WHERE id = ?").run(sheetId);
  removeSheetFile(row.storedName);
  refreshApp();
  return { ok: true, data: null };
}
