import type { DatabaseSync } from "node:sqlite";
import { getDb, withTransaction } from "@/lib/db";
import { isId } from "@/lib/ids";
import { notifySetlistChange } from "@/lib/setlist-events";
import { isInkStroke, type InkPoint, type InkStroke } from "@/lib/sheet-ink";

const headers = { "Cache-Control": "private, no-store" };
const maxBody = 48 * 1024;

function scopeFor(db: DatabaseSync, item: string, sheet: string) {
  return db.prepare(`
    SELECT i.setlist_id AS setlistId
    FROM setlist_items i JOIN sheets s ON s.song_id = i.song_id
    WHERE i.id = ? AND s.id = ? AND s.mime LIKE 'image/%'
  `).get(item, sheet)?.setlistId as string | undefined;
}

function readScope(request: Request) {
  const params = new URL(request.url).searchParams;
  const item = params.get("item") ?? "";
  const sheet = params.get("sheet") ?? "";
  return isId(item) && isId(sheet) ? { item, sheet } : null;
}

export function GET(request: Request) {
  const scope = readScope(request);
  if (!scope) return new Response(null, { status: 400, headers });
  const db = getDb();
  if (!scopeFor(db, scope.item, scope.sheet)) return new Response(null, { status: 404, headers });
  const rows = db.prepare(`
    SELECT id, tool, color, points FROM sheet_ink WHERE item_id = ? AND sheet_id = ? ORDER BY sequence
  `).all(scope.item, scope.sheet) as (Omit<InkStroke, "points"> & { points: string })[];
  return Response.json(rows.map((row) => ({ ...row, points: JSON.parse(row.points) as InkPoint[] })), { headers });
}

export async function POST(request: Request) {
  const scope = readScope(request);
  const contentType = request.headers.get("content-type")?.split(";")[0].trim();
  if (!scope || contentType !== "application/json") return new Response(null, { status: 400, headers });
  if (Number(request.headers.get("content-length")) > maxBody) return new Response(null, { status: 413, headers });
  const text = await request.text();
  if (text.length > maxBody) return new Response(null, { status: 413, headers });

  let operation: { stroke?: unknown; undo?: unknown; erase?: unknown } | null;
  try {
    operation = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400, headers });
  }
  const stroke = operation?.stroke;
  // Keep single-stroke undo working for already open clients.
  const erase = operation?.erase ?? (operation?.undo === undefined ? undefined : [operation.undo]);
  const validStroke = isInkStroke(stroke);
  if (!validStroke && (!Array.isArray(erase) || !erase.length || erase.length > 600
    || !erase.every((id) => typeof id === "string" && isId(id)))) {
    return new Response(null, { status: 400, headers });
  }

  const result = withTransaction((db) => {
    const setlistId = scopeFor(db, scope.item, scope.sheet);
    if (!setlistId) return { status: 404 };
    if (validStroke) {
      const existing = db.prepare("SELECT item_id, sheet_id FROM sheet_ink WHERE id = ?").get(stroke.id);
      if (existing) return { status: existing.item_id === scope.item && existing.sheet_id === scope.sheet ? 204 : 409 };
      const count = db.prepare("SELECT COUNT(*) AS total FROM sheet_ink WHERE item_id = ? AND sheet_id = ?").get(scope.item, scope.sheet);
      if (Number(count?.total) >= 600) return { status: 409 };
      db.prepare(`
        INSERT INTO sheet_ink (id, item_id, sheet_id, tool, color, points) VALUES (?, ?, ?, ?, ?, ?)
      `).run(stroke.id, scope.item, scope.sheet, stroke.tool, stroke.color, JSON.stringify(stroke.points));
    } else {
      const remove = db.prepare("DELETE FROM sheet_ink WHERE id = ? AND item_id = ? AND sheet_id = ?");
      for (const id of erase as string[]) remove.run(id, scope.item, scope.sheet);
    }
    return { status: 204, setlistId };
  });
  if (result.setlistId) notifySetlistChange(result.setlistId, "ink");
  return new Response(null, { status: result.status, headers });
}
