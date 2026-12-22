"use server";

import type { SQLOutputValue } from "node:sqlite";
import { isDeepStrictEqual } from "node:util";
import { redirect } from "next/navigation";
import { getDb, withTransaction } from "@/lib/db";
import { isIsoDate } from "@/lib/format";
import { isId } from "@/lib/ids";
import { getSong, readSetlist } from "@/lib/queries";
import { refreshApp } from "@/lib/refresh";
import { invalidPartMessage, type Part } from "@/lib/parts";
import { isSetlistAssignment, SETLIST_ASSIGNMENT_NAME_LIMIT, type SetlistAssignment } from "@/lib/setlist-assignments";
import { parseKey } from "@/lib/transpose";
import type { ActionResult, SetlistItem, SetlistMetaField } from "@/lib/types";
import { defaultSheetId, IMAGE_SHEET_KEY_LOCKED, sheetKind } from "@/lib/sheet-selection";

type Row = Record<string, SQLOutputValue>;
const CONFLICT_MESSAGE = "다른 기기에서 먼저 수정했습니다. 최신 내용을 확인해 주세요.";

function text(value: SQLOutputValue | undefined) {
  return typeof value === "string" ? value : "";
}

function touch(db: ReturnType<typeof getDb>, setlistId: string) {
  db.prepare("UPDATE setlists SET updated_at = MAX(updated_at + 1, ?) WHERE id = ?").run(Date.now(), setlistId);
}

export async function createSetlist(formData: FormData) {
  const serviceDate = String(formData.get("serviceDate") ?? "");
  const serviceLabel = String(formData.get("serviceLabel") ?? "").trim() || "주일예배";
  let title = String(formData.get("title") ?? "").trim();
  if (!isIsoDate(serviceDate)) throw new Error("예배 날짜를 확인해 주세요.");
  if (serviceLabel.length > 40) throw new Error("예배 이름은 40자 이하로 적어 주세요.");
  if (!title) title = `${serviceDate} ${serviceLabel}`;
  if (title.length > 120) throw new Error("콘티 제목은 120자 이하로 적어 주세요.");

  const id = crypto.randomUUID();
  const now = Date.now();
  getDb()
    .prepare(
      `
      INSERT INTO setlists (id, title, service_date, service_label, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, '', ?, ?)
    `,
    )
    .run(id, title, serviceDate, serviceLabel, now, now);
  refreshApp(id);
  redirect(`/setlists/${id}`);
}

export async function updateSetlistMeta(id: string, field: SetlistMetaField, value: string, expected: string): Promise<ActionResult> {
  if (!isId(id) || typeof value !== "string" || typeof expected !== "string") {
    return { ok: false, message: "콘티 정보를 확인해 주세요." };
  }
  const next = value.trim();
  let column: string;
  switch (field) {
    case "title":
      if (!next || next.length > 120) return { ok: false, message: "콘티 제목을 1~120자로 입력해 주세요." };
      column = "title";
      break;
    case "serviceDate":
      if (!isIsoDate(next)) return { ok: false, message: "예배 날짜를 확인해 주세요." };
      column = "service_date";
      break;
    case "notes":
      if (next.length > 2000) return { ok: false, message: "메모는 2000자 이하로 적어 주세요." };
      column = "notes";
      break;
    default:
      return { ok: false, message: "콘티 정보를 확인해 주세요." };
  }

  const result = getDb()
    .prepare(`UPDATE setlists SET ${column} = ?, updated_at = MAX(updated_at + 1, ?) WHERE id = ? AND ${column} = ?`)
    .run(next, Date.now(), id, expected);
  if (Number(result.changes) === 0) return { ok: false, message: CONFLICT_MESSAGE };
  refreshApp(id);
  return { ok: true, data: null };
}

export async function setSetlistAssignment(setlistId: string, role: SetlistAssignment, value: string, expected: string): Promise<ActionResult> {
  if (!isId(setlistId)) return { ok: false, message: "콘티를 찾지 못했습니다." };
  if (!isSetlistAssignment(role) || typeof value !== "string" || typeof expected !== "string") {
    return { ok: false, message: "담당자를 확인해 주세요." };
  }
  const name = value.trim();
  if (name.length > SETLIST_ASSIGNMENT_NAME_LIMIT) {
    return { ok: false, message: `이름은 ${SETLIST_ASSIGNMENT_NAME_LIMIT}자 이하로 적어 주세요.` };
  }

  const result = getDb()
    .prepare(`UPDATE setlists SET assignments = json_patch(assignments, ?), updated_at = MAX(updated_at + 1, ?)
      WHERE id = ? AND COALESCE(json_extract(assignments, ?), '') = ?`)
    .run(JSON.stringify({ [role]: name || null }), Date.now(), setlistId, `$.${role}`, expected);
  if (Number(result.changes) === 0) return { ok: false, message: CONFLICT_MESSAGE };
  refreshApp(setlistId);
  return { ok: true, data: null };
}

export async function deleteSetlist(setlistId: string): Promise<ActionResult> {
  if (!isId(setlistId)) return { ok: false, message: "콘티를 찾지 못했습니다." };
  const result = getDb().prepare("DELETE FROM setlists WHERE id = ?").run(setlistId);
  if (Number(result.changes) === 0) return { ok: false, message: "콘티를 찾지 못했습니다." };
  refreshApp(setlistId);
  return { ok: true, data: null };
}

export async function addSetlistItem(setlistId: string, songId: string): Promise<ActionResult<SetlistItem>> {
  if (!isId(setlistId) || !isId(songId)) return { ok: false, message: "곡을 콘티에 넣지 못했습니다." };
  const song = await getSong(songId);
  if (!song) return { ok: false, message: "곡을 찾지 못했습니다." };

  const itemId = crypto.randomUUID();
  const selectedSheetId = defaultSheetId(song.sheets, song.originalKey);
  const selectedSheet = song.sheets.find((sheet) => sheet.id === selectedSheetId);
  const performanceKey = selectedSheet && sheetKind(selectedSheet.mime) === "image" && parseKey(selectedSheet.sheetKey)
    ? selectedSheet.sheetKey : song.originalKey;
  const inserted = withTransaction((db) => {
    const setlist = db.prepare("SELECT id FROM setlists WHERE id = ?").get(setlistId);
    if (!setlist) return false;
    const order = db
      .prepare("SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM setlist_items WHERE setlist_id = ?")
      .get(setlistId) as Row;
    db.prepare(
      `
      INSERT INTO setlist_items (id, setlist_id, song_id, sort_order, performance_key, flow, notes, selected_sheet_id)
      VALUES (?, ?, ?, ?, ?, ?, '', ?)
    `,
    ).run(itemId, setlistId, songId, Number(order.maxOrder) + 1, performanceKey, "[]", selectedSheetId);
    touch(db, setlistId);
    return true;
  });
  if (!inserted) return { ok: false, message: "콘티를 찾지 못했습니다." };

  refreshApp(setlistId);
  const item: SetlistItem = {
    id: itemId,
    songId: song.id,
    sortOrder: 0,
    performanceKey,
    selectedSheetId,
    flow: [],
    notes: "",
    songTitle: song.title,
    artist: song.artist,
    originalKey: song.originalKey,
    youtubeUrl: song.youtubeUrl,
    songFlow: song.flow,
    hasScore: song.hasScore,
    sheets: song.sheets,
  };
  return { ok: true, data: item };
}

export async function removeSetlistItem(itemId: string): Promise<ActionResult> {
  if (!isId(itemId)) return { ok: false, message: "곡을 빼지 못했습니다." };
  const removed = withTransaction((db) => {
    const row = db.prepare("SELECT setlist_id AS setlistId FROM setlist_items WHERE id = ?").get(itemId) as
      | Row
      | undefined;
    if (!row) return false;
    const setlistId = text(row.setlistId);
    db.prepare("DELETE FROM setlist_items WHERE id = ?").run(itemId);
    const remaining = db
      .prepare("SELECT id FROM setlist_items WHERE setlist_id = ? ORDER BY sort_order, rowid")
      .all(setlistId) as Row[];
    const update = db.prepare("UPDATE setlist_items SET sort_order = ? WHERE id = ?");
    remaining.forEach((item, index) => update.run(index, text(item.id)));
    touch(db, setlistId);
    return setlistId;
  });
  if (!removed) return { ok: false, message: "콘티에서 곡을 찾지 못했습니다." };
  refreshApp(removed);
  return { ok: true, data: null };
}

export async function reorderSetlistItems(setlistId: string, orderedIds: string[], expectedIds: string[]): Promise<ActionResult> {
  if (!isId(setlistId) || !Array.isArray(orderedIds) || !Array.isArray(expectedIds)
    || orderedIds.some((id) => !isId(id)) || new Set(orderedIds).size !== orderedIds.length) {
    return { ok: false, message: "순서를 저장하지 못했습니다." };
  }
  const saved = withTransaction((db) => {
    const rows = db.prepare("SELECT id FROM setlist_items WHERE setlist_id = ? ORDER BY sort_order, rowid").all(setlistId) as Row[];
    const existing = new Set(rows.map((row) => text(row.id)));
    if (rows.length !== expectedIds.length || rows.some((row, index) => row.id !== expectedIds[index])
      || existing.size !== orderedIds.length || orderedIds.some((id) => !existing.has(id))) return false;
    const update = db.prepare("UPDATE setlist_items SET sort_order = ? WHERE id = ?");
    orderedIds.forEach((id, index) => update.run(index, id));
    touch(db, setlistId);
    return true;
  });
  if (!saved) return { ok: false, message: CONFLICT_MESSAGE };
  refreshApp(setlistId);
  return { ok: true, data: null };
}

export async function setItemSheet(itemId: string, sheetId: string): Promise<ActionResult<{ selectedSheetId: string; performanceKey: string }>> {
  if (!isId(itemId) || !isId(sheetId)) return { ok: false, message: "악보를 확인해 주세요." };
  const saved = withTransaction((db) => {
    const row = db.prepare(`
      SELECT i.setlist_id AS setlistId, i.performance_key AS performanceKey, s.mime, s.sheet_key AS sheetKey
      FROM setlist_items i JOIN sheets s ON s.song_id = i.song_id
      WHERE i.id = ? AND s.id = ?
    `).get(itemId, sheetId) as Row | undefined;
    if (!row) return null;
    const performanceKey = sheetKind(text(row.mime)) === "image" && parseKey(text(row.sheetKey))
      ? text(row.sheetKey) : text(row.performanceKey);
    db.prepare("UPDATE setlist_items SET selected_sheet_id = ?, performance_key = ? WHERE id = ?")
      .run(sheetId, performanceKey, itemId);
    touch(db, text(row.setlistId));
    return { setlistId: text(row.setlistId), selectedSheetId: sheetId, performanceKey };
  });
  if (!saved) return { ok: false, message: "이 곡의 악보를 찾지 못했습니다." };
  refreshApp(saved.setlistId);
  return { ok: true, data: { selectedSheetId: saved.selectedSheetId, performanceKey: saved.performanceKey } };
}

export async function setItemKey(itemId: string, key: string): Promise<ActionResult> {
  if (!isId(itemId) || !parseKey(key)) return { ok: false, message: "키를 확인해 주세요." };
  const result = withTransaction((db) => {
    const row = db.prepare(`
      SELECT i.setlist_id AS setlistId, s.mime
      FROM setlist_items i
      LEFT JOIN sheets s ON s.id = i.selected_sheet_id AND s.song_id = i.song_id
      WHERE i.id = ?
    `).get(itemId) as Row | undefined;
    if (!row) return { error: "콘티에서 곡을 찾지 못했습니다." };
    if (typeof row.mime === "string" && sheetKind(row.mime) === "image") return { error: IMAGE_SHEET_KEY_LOCKED };
    db.prepare("UPDATE setlist_items SET performance_key = ? WHERE id = ?").run(key, itemId);
    touch(db, text(row.setlistId));
    return { setlistId: text(row.setlistId) };
  });
  if (result.error !== undefined) return { ok: false, message: result.error };
  refreshApp(result.setlistId);
  return { ok: true, data: null };
}

export async function setItemFlow(itemId: string, flow: Part[], expected: Part[]): Promise<ActionResult> {
  const invalid = invalidPartMessage(flow);
  if (!isId(itemId) || invalid) return { ok: false, message: invalid ?? "순서를 저장하지 못했습니다." };
  const saved = withTransaction((db) => {
    const row = db.prepare("SELECT setlist_id AS setlistId FROM setlist_items WHERE id = ?").get(itemId) as
      | Row
      | undefined;
    if (!row) return { error: "콘티에서 곡을 찾지 못했습니다." };
    const setlistId = text(row.setlistId);
    const current = readSetlist(db, setlistId)?.items.find((item) => item.id === itemId);
    if (!isDeepStrictEqual(current?.flow, expected)) return { error: CONFLICT_MESSAGE };
    db.prepare("UPDATE setlist_items SET flow = ? WHERE id = ?").run(JSON.stringify(flow), itemId);
    touch(db, setlistId);
    return { setlistId };
  });
  if (saved.error !== undefined) return { ok: false, message: saved.error };
  refreshApp(saved.setlistId);
  return { ok: true, data: null };
}

export async function setItemNotes(itemId: string, notes: string, expected: string): Promise<ActionResult> {
  if (!isId(itemId) || typeof notes !== "string" || typeof expected !== "string") {
    return { ok: false, message: "메모를 저장하지 못했습니다." };
  }
  if (notes.length > 500) return { ok: false, message: "곡 메모는 500자 이하로 적어 주세요." };
  const saved = withTransaction((db) => {
    const row = db.prepare("SELECT setlist_id AS setlistId, notes FROM setlist_items WHERE id = ?").get(itemId) as
      | Row
      | undefined;
    if (!row) return { error: "콘티에서 곡을 찾지 못했습니다." };
    if (row.notes !== expected) return { error: CONFLICT_MESSAGE };
    db.prepare("UPDATE setlist_items SET notes = ? WHERE id = ?").run(notes.trim(), itemId);
    touch(db, text(row.setlistId));
    return { setlistId: text(row.setlistId) };
  });
  if (saved.error !== undefined) return { ok: false, message: saved.error };
  refreshApp(saved.setlistId);
  return { ok: true, data: null };
}
