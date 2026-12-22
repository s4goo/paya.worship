import type { DatabaseSync } from "node:sqlite";
import { getDb, withTransaction } from "@/lib/db";
import { isId } from "@/lib/ids";
import { notifySetlistChange } from "@/lib/setlist-events";
import { isInkStroke, type InkStroke } from "@/lib/sheet-ink";
import { MUSICXML_MIME } from "@/lib/sheet-selection";

const headers = { "Cache-Control": "private, no-store" };
const maxBody = 48 * 1024;

function scopeFor(db: DatabaseSync, item: string, sheet: string) {
  return db.prepare(`
    SELECT i.setlist_id AS setlistId, s.mime
    FROM setlist_items i JOIN sheets s ON s.song_id = i.song_id
    WHERE i.id = ? AND s.id = ? AND (s.mime LIKE 'image/%' OR s.mime = ?)
  `).get(item, sheet, MUSICXML_MIME) as { setlistId: string; mime: string } | undefined;
}

function readScope(request: Request) {
  const params = new URL(request.url).searchParams;
  const item = params.get("item") ?? "";
  const sheet = params.get("sheet") ?? "";
  return isId(item) && isId(sheet) ? { item, sheet } : null;
}

function readRevision(db: DatabaseSync, item: string, sheet: string) {
  return Number(db.prepare("SELECT revision FROM sheet_ink_revisions WHERE item_id = ? AND sheet_id = ?").get(item, sheet)?.revision ?? 0);
}

export function GET(request: Request) {
  const scope = readScope(request);
  if (!scope) return new Response(null, { status: 400, headers });
  const db = getDb();
  db.exec("BEGIN");
  try {
    if (!scopeFor(db, scope.item, scope.sheet)) return new Response(null, { status: 404, headers });
    const revision = readRevision(db, scope.item, scope.sheet);
    const etag = `"ink-${scope.item}-${scope.sheet}-${revision}"`;
    const snapshotHeaders = { ...headers, ETag: etag, "X-Paya-Ink-Revision": String(revision) };
    if (request.headers.get("If-None-Match") === etag) return new Response(null, { status: 304, headers: snapshotHeaders });
    const rows = db.prepare(`
      SELECT id, tool, color, points FROM sheet_ink WHERE item_id = ? AND sheet_id = ? ORDER BY sequence
    `).all(scope.item, scope.sheet) as (Omit<InkStroke, "points"> & { points: string })[];
    return Response.json(rows.map((row) => ({ ...row, points: JSON.parse(row.points) as InkStroke["points"] })), { headers: snapshotHeaders });
  } finally {
    db.exec("COMMIT");
  }
}

export async function POST(request: Request) {
  const scope = readScope(request);
  const contentType = request.headers.get("content-type")?.split(";")[0].trim();
  if (!scope || contentType !== "application/json") return new Response(null, { status: 400, headers });
  if (Number(request.headers.get("content-length")) > maxBody) return new Response(null, { status: 413, headers });
  const text = await request.text();
  if (text.length > maxBody) return new Response(null, { status: 413, headers });

  let operation: { stroke?: unknown; undo?: unknown; erase?: unknown; clear?: unknown } | null;
  try {
    operation = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400, headers });
  }
  const stroke = operation?.stroke;
  // Keep single-stroke undo working for already open clients.
  const erase = operation?.erase ?? (operation?.undo === undefined ? undefined : [operation.undo]);
  const validStroke = isInkStroke(stroke);
  const clear = typeof operation?.clear === "string" && isId(operation.clear) ? operation.clear : undefined;
  if (!validStroke && !clear && (!Array.isArray(erase) || !erase.length || erase.length > 600
    || !erase.every((id) => typeof id === "string" && isId(id)))) {
    return new Response(null, { status: 400, headers });
  }

  const result = withTransaction((db) => {
    const target = scopeFor(db, scope.item, scope.sheet);
    if (!target) return { status: 404 };
    const { setlistId, mime } = target;
    const revision = readRevision(db, scope.item, scope.sheet);
    let changed = false;
    if (validStroke) {
      if (Array.isArray(stroke.points) !== mime.startsWith("image/")) return { status: 400 };
      // A retried save must not bring back a stroke that another screen erased.
      if (db.prepare("SELECT 1 FROM sheet_ink_removed WHERE item_id = ? AND sheet_id = ? AND stroke_id = ?")
        .get(scope.item, scope.sheet, stroke.id)) return { status: 204, revision };
      const existing = db.prepare("SELECT item_id, sheet_id FROM sheet_ink WHERE id = ?").get(stroke.id);
      if (existing) return { status: existing.item_id === scope.item && existing.sheet_id === scope.sheet ? 204 : 409, revision };
      const count = db.prepare("SELECT COUNT(*) AS total FROM sheet_ink WHERE item_id = ? AND sheet_id = ?").get(scope.item, scope.sheet);
      if (Number(count?.total) >= 600) return { status: 409 };
      db.prepare(`
        INSERT INTO sheet_ink (id, item_id, sheet_id, tool, color, points) VALUES (?, ?, ?, ?, ?, ?)
      `).run(stroke.id, scope.item, scope.sheet, stroke.tool, stroke.color, JSON.stringify(stroke.points));
      changed = true;
    } else if (clear) {
      const first = db.prepare("INSERT OR IGNORE INTO sheet_ink_clears (item_id, sheet_id, request_id) VALUES (?, ?, ?)")
        .run(scope.item, scope.sheet, clear).changes;
      if (!first) return { status: 204, revision };
      db.prepare(`
        INSERT OR IGNORE INTO sheet_ink_removed (item_id, sheet_id, stroke_id)
        SELECT item_id, sheet_id, id FROM sheet_ink WHERE item_id = ? AND sheet_id = ?
      `).run(scope.item, scope.sheet);
      changed = Boolean(db.prepare("DELETE FROM sheet_ink WHERE item_id = ? AND sheet_id = ?")
        .run(scope.item, scope.sheet).changes);
    } else {
      const remove = db.prepare("DELETE FROM sheet_ink WHERE id = ? AND item_id = ? AND sheet_id = ?");
      const remember = db.prepare("INSERT OR IGNORE INTO sheet_ink_removed (item_id, sheet_id, stroke_id) VALUES (?, ?, ?)");
      for (const id of erase as string[]) {
        if (remove.run(id, scope.item, scope.sheet).changes) {
          changed = true;
          remember.run(scope.item, scope.sheet, id);
        }
      }
    }
    if (!changed) return { status: 204, revision };
    const nextRevision = revision + 1;
    db.prepare(`
      INSERT INTO sheet_ink_revisions (item_id, sheet_id, revision) VALUES (?, ?, ?)
      ON CONFLICT(item_id, sheet_id) DO UPDATE SET revision = excluded.revision
    `).run(scope.item, scope.sheet, nextRevision);
    return { status: 204, setlistId, revision: nextRevision };
  });
  if (result.setlistId) notifySetlistChange(result.setlistId, "ink");
  return new Response(null, {
    status: result.status,
    headers: result.revision === undefined ? headers : { ...headers, "X-Paya-Ink-Revision": String(result.revision) },
  });
}
