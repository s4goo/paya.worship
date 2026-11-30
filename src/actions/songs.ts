"use server";

import { redirect } from "next/navigation";
import { getDb, withTransaction } from "@/lib/db";
import { removeSheetFile } from "@/lib/files";
import { isId } from "@/lib/ids";
import { refreshApp } from "@/lib/refresh";
import { DUPLICATE_TITLE_MESSAGE, duplicateTitleMessage, fixedSongMessage } from "@/lib/sheet-catalog";
import { normalizeCategories, serializeCategories } from "@/lib/song-categories";
import { parseKey } from "@/lib/transpose";
import { youtubeHref } from "@/lib/youtube";
import type { ActionResult, SongDraft } from "@/lib/types";

function formCategoryEntries(formData: FormData) {
  return [...formData.entries()].flatMap(([key, value]) => {
    if (!key.startsWith("category.")) return [];
    return [[key.slice("category.".length), String(value)]];
  });
}

function changes(result: { changes: number | bigint }) {
  return Number(result.changes);
}

function validateDraft(draft: SongDraft) {
  if (!isId(draft.id)) return "곡을 찾지 못했습니다.";
  const title = draft.title.trim();
  if (!title) return "곡 제목을 입력해 주세요.";
  if (title.length > 120) return "곡 제목은 120자 이하로 적어 주세요.";
  if (draft.artist.trim().length > 120) return "아티스트 이름은 120자 이하로 적어 주세요.";
  if (!parseKey(draft.originalKey)) return "원곡 키를 확인해 주세요.";
  if (draft.youtubeUrl.trim() && !youtubeHref(draft.youtubeUrl)) return "유튜브 주소를 확인해 주세요.";
  if (draft.memo.length > 2000) return "메모는 2000자 이하로 적어 주세요.";
  const categories = normalizeCategories(draft.categories);
  if (categories.message) return categories.message;
  return null;
}

export async function createSong(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const artist = String(formData.get("artist") ?? "").trim();
  const originalKey = String(formData.get("originalKey") ?? "G");
  if (!title) throw new Error("곡 제목을 입력해 주세요.");
  if (title.length > 120) throw new Error("곡 제목은 120자 이하로 적어 주세요.");
  if (artist.length > 120) throw new Error("아티스트 이름은 120자 이하로 적어 주세요.");
  if (!parseKey(originalKey)) throw new Error("키를 확인해 주세요.");
  const duplicate = duplicateTitleMessage(getDb(), title);
  if (duplicate) throw new Error(duplicate);
  const categories = normalizeCategories(Object.fromEntries(formCategoryEntries(formData)));
  if (categories.message) throw new Error(categories.message);

  const id = crypto.randomUUID();
  const now = Date.now();
  getDb()
    .prepare(
      `
      INSERT INTO songs (
        id, title, artist, original_key, chart_key, tempo, time_signature, youtube_url, memo, categories, flow, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, NULL, '4/4', '', '', ?, '[]', ?, ?)
    `,
    )
    .run(id, title, artist, originalKey, originalKey, serializeCategories(categories.categories), now, now);
  refreshApp();
  redirect(`/songs/${id}`);
}

export async function saveSong(draft: SongDraft): Promise<ActionResult> {
  const message = validateDraft(draft);
  if (message) return { ok: false, message };
  const fixed = fixedSongMessage(getDb(), draft.id);
  if (fixed) return { ok: false, message: fixed };

  const title = draft.title.trim();
  const saved = withTransaction((db) => {
    const existing = db.prepare("SELECT id FROM songs WHERE id = ?").get(draft.id);
    if (!existing) return false;
    const duplicate = duplicateTitleMessage(db, title, draft.id);
    if (duplicate) return duplicate;
    db.prepare(
      `
      UPDATE songs
      SET title = ?, artist = ?, original_key = ?, chart_key = ?, youtube_url = ?, memo = ?, categories = ?, updated_at = ?
      WHERE id = ?
    `,
    ).run(
      title,
      draft.artist.trim(),
      draft.originalKey,
      draft.originalKey,
      youtubeHref(draft.youtubeUrl) ?? "",
      draft.memo.trim(),
      serializeCategories(normalizeCategories(draft.categories).categories),
      Date.now(),
      draft.id,
    );
    return true;
  });

  if (saved === DUPLICATE_TITLE_MESSAGE) return { ok: false, message: saved };
  if (!saved) return { ok: false, message: "곡을 찾지 못했습니다." };
  refreshApp();
  return { ok: true, data: null };
}

export async function deleteSong(songId: string): Promise<ActionResult> {
  if (!isId(songId)) return { ok: false, message: "곡을 찾지 못했습니다." };
  const db = getDb();
  const fixed = fixedSongMessage(db, songId);
  if (fixed) return { ok: false, message: fixed };
  const used = db.prepare("SELECT COUNT(*) AS count FROM setlist_items WHERE song_id = ?").get(songId) as
    | { count: number | bigint }
    | undefined;
  if (Number(used?.count ?? 0) > 0) {
    return {
      ok: false,
      message: "이 곡이 콘티에 들어 있어서 지울 수 없습니다. 콘티에서 뺀 뒤에 삭제해 주세요.",
    };
  }

  const files = db.prepare("SELECT stored_name AS storedName FROM sheets WHERE song_id = ?").all(songId) as {
    storedName: string;
  }[];
  const result = db.prepare("DELETE FROM songs WHERE id = ?").run(songId);
  if (changes(result) === 0) return { ok: false, message: "곡을 찾지 못했습니다." };
  for (const file of files) {
    if (file.storedName) removeSheetFile(file.storedName);
  }
  refreshApp();
  return { ok: true, data: null };
}
