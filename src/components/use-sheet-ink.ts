"use client";

import { useEffect, useRef, useState } from "react";
import type { InkStroke } from "@/lib/sheet-ink";

export type SheetInkScope = { itemId: string; sheetId: string };
type Edit = { stroke: InkStroke } | { erase: string[] };
type PendingEdit = { id: number; url: string; edit: Edit; state: "saving" | "failed" | number };
type Snapshot = { revision: number; etag: string | null; strokes: InkStroke[] };

export function useSheetInk(scope: SheetInkScope | undefined, revision: number) {
  const url = scope ? `/api/setlists/ink?item=${scope.itemId}&sheet=${scope.sheetId}` : undefined;
  const [snapshots, setSnapshots] = useState<Record<string, Snapshot>>({});
  const saved = useRef(new Map<string, Snapshot>());
  const [pending, setPending] = useState<PendingEdit[]>([]);
  const [readError, setReadError] = useState<string>();
  const [refresh, setRefresh] = useState(0);
  const writeQueue = useRef(Promise.resolve());
  const sequence = useRef(0);
  const snapshot = url ? snapshots[url] : undefined;
  const savedRevision = snapshot?.revision ?? -1;
  const active = pending.filter((entry) => entry.url === url && (typeof entry.state !== "number" || entry.state > savedRevision));
  const visible = new Map(snapshot?.strokes.map((stroke) => [stroke.id, stroke]));
  for (const { edit } of active) {
    if ("stroke" in edit) visible.set(edit.stroke.id, edit.stroke);
    else for (const id of edit.erase) visible.delete(id);
  }
  const strokes = [...visible.values()];

  useEffect(() => {
    if (!url) return;
    let request: AbortController | undefined;
    function read() {
      if (!url || document.hidden || request) return;
      const controller = new AbortController();
      request = controller;
      const etag = saved.current.get(url)?.etag;
      void fetch(url, {
        cache: "no-store",
        signal: controller.signal,
        headers: etag ? { "If-None-Match": etag } : undefined,
      }).then(async (response) => {
        if (response.status === 304) {
          if (!controller.signal.aborted) setReadError(undefined);
          return;
        }
        if (!response.ok) throw new Error("Ink unavailable");
        const next: Snapshot = {
          revision: Number(response.headers.get("X-Paya-Ink-Revision")),
          etag: response.headers.get("ETag"),
          strokes: await response.json(),
        };
        if (controller.signal.aborted || next.revision < (saved.current.get(url)?.revision ?? -1)) return;
        saved.current.set(url, next);
        setSnapshots((current) => ({ ...current, [url]: next }));
        setReadError(undefined);
        setPending((current) => current.filter((entry) =>
          entry.url !== url || typeof entry.state !== "number" || entry.state > next.revision));
      }).catch(() => {
        if (!controller.signal.aborted) setReadError(url);
      }).finally(() => {
        if (request === controller) request = undefined;
      });
    }

    read();
    // SSE usually triggers the read first. Polling covers dropped or buffered notifications.
    const timer = window.setInterval(read, 4_000);
    window.addEventListener("online", read);
    window.addEventListener("pageshow", read);
    document.addEventListener("visibilitychange", read);
    return () => {
      request?.abort();
      window.clearInterval(timer);
      window.removeEventListener("online", read);
      window.removeEventListener("pageshow", read);
      document.removeEventListener("visibilitychange", read);
    };
  }, [url, revision, refresh]);

  function send(entry: PendingEdit) {
    writeQueue.current = writeQueue.current.then(async () => {
      try {
        const response = await fetch(entry.url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(entry.edit),
          keepalive: true,
        });
        if (!response.ok) throw new Error("Ink save failed");
        const acknowledged = Number(response.headers.get("X-Paya-Ink-Revision"));
        const known = saved.current.get(entry.url)?.revision ?? -1;
        const erased = "erase" in entry.edit ? new Set(entry.edit.erase) : undefined;
        setPending((current) => current.flatMap((candidate) => {
          if (candidate.id === entry.id) return acknowledged > known ? [{ ...candidate, state: acknowledged }] : [];
          if (erased && candidate.url === entry.url && "stroke" in candidate.edit && erased.has(candidate.edit.stroke.id)) return [];
          return [candidate];
        }));
        setRefresh((count) => count + 1);
      } catch {
        // Keep the intended edit visible locally until a retry can save it.
        setPending((current) => current.map((candidate) => candidate.id === entry.id ? { ...candidate, state: "failed" } : candidate));
      }
    });
  }

  function enqueue(edit: Edit) {
    if (!url) return;
    const entry = { id: ++sequence.current, url, edit, state: "saving" } as const;
    setPending((current) => [...current, entry]);
    send(entry);
  }

  function erase(ids: string[]) {
    const targets = [...new Set(ids)].filter((id) => visible.has(id));
    if (targets.length) enqueue({ erase: targets });
  }

  const last = strokes.at(-1);
  const failed = active.filter((entry) => entry.state === "failed");
  return {
    strokes,
    add: (stroke: InkStroke) => enqueue({ stroke }),
    canUndo: Boolean(last),
    undo: () => { if (last) erase([last.id]); },
    erase,
    saving: active.some(({ state }) => state !== "failed"),
    error: Boolean(failed.length || (url && readError === url)),
    retry: () => {
      setRefresh((count) => count + 1);
      if (!failed.length) return;
      const ids = new Set(failed.map(({ id }) => id));
      setPending((current) => current.map((entry) => ids.has(entry.id) ? { ...entry, state: "saving" } : entry));
      failed.forEach(send);
    },
  };
}
