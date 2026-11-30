"use server";

import { redirect } from "next/navigation";
import { getDb, withTransaction } from "@/lib/db";
import { removeSheetFile } from "@/lib/files";
import { isId } from "@/lib/ids";
import { refreshApp } from "@/lib/refresh";
import { isSectionType } from "@/lib/sections";
import { parseKey } from "@/lib/transpose";
import type { ActionResult, SongDraft } from "@/lib/types";

const TIME_SIGNATURE = /^\d{1,2}\/\d{1,2}$/;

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
  if (!parseKey(draft.chartKey)) return "코드 기준 키를 확인해 주세요.";
  if (draft.tempo != null && (!Number.isInteger(draft.tempo) || draft.tempo < 1 || draft.tempo > 300)) {
    return "템포는 1부터 300 사이로 적어 주세요.";
  }
  if (!TIME_SIGNATURE.test(draft.timeSignature.trim())) return "박자는 4/4처럼 적어 주세요.";
  if (draft.memo.length > 2000) return "메모는 2000자 이하로 적어 주세요.";
  if (draft.sections.length > 80) return "섹션은 80개까지 넣을 수 있습니다.";
  if (draft.flow.length > 200) return "순서가 너무 깁니다.";

  const ids = new Set<string>();
  for (const section of draft.sections) {
    if (!isId(section.id) || ids.has(section.id)) return "섹션 정보를 다시 저장해 주세요.";
    ids.add(section.id);
    if (!isSectionType(section.type)) return "섹션 종류를 확인해 주세요.";
    if (section.label.trim().length > 80) return "섹션 이름은 80자 이하로 적어 주세요.";
    if (section.body.length > 20000) return "섹션 가사가 너무 깁니다.";
  }
  if (draft.flow.some((step) => !ids.has(step))) return "순서에 없는 섹션이 들어 있습니다.";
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

  const id = crypto.randomUUID();
  const now = Date.now();
  getDb()
    .prepare(
      `
      INSERT INTO songs (
        id, title, artist, original_key, chart_key, tempo, time_signature, memo, flow, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, NULL, '4/4', '', '[]', ?, ?)
    `,
    )
    .run(id, title, artist, originalKey, originalKey, now, now);
  refreshApp();
  redirect(`/songs/${id}`);
}

export async function saveSong(draft: SongDraft): Promise<ActionResult> {
  const message = validateDraft(draft);
  if (message) return { ok: false, message };

  const title = draft.title.trim();
  const saved = withTransaction((db) => {
    const existing = db.prepare("SELECT id FROM songs WHERE id = ?").get(draft.id);
    if (!existing) return false;
    db.prepare(
      `
      UPDATE songs
      SET title = ?, artist = ?, original_key = ?, chart_key = ?, tempo = ?, time_signature = ?, memo = ?, flow = ?, updated_at = ?
      WHERE id = ?
    `,
    ).run(
      title,
      draft.artist.trim(),
      draft.originalKey,
      draft.chartKey,
      draft.tempo,
      draft.timeSignature.trim(),
      draft.memo.trim(),
      JSON.stringify(draft.flow),
      Date.now(),
      draft.id,
    );
    db.prepare("DELETE FROM sections WHERE song_id = ?").run(draft.id);
    const insert = db.prepare(
      "INSERT INTO sections (id, song_id, type, label, body, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
    );
    draft.sections.forEach((section, index) => {
      insert.run(section.id, draft.id, section.type, section.label.trim() || section.type, section.body, index);
    });
    return true;
  });

  if (!saved) return { ok: false, message: "곡을 찾지 못했습니다." };
  refreshApp();
  return { ok: true, data: null };
}

export async function deleteSong(songId: string): Promise<ActionResult> {
  if (!isId(songId)) return { ok: false, message: "곡을 찾지 못했습니다." };
  const db = getDb();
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
