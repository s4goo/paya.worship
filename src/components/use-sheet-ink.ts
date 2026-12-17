"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { InkStroke } from "@/lib/sheet-ink";

export type SheetInkScope = { itemId: string; sheetId: string };
type LocalStroke = { stroke: InkStroke; status: "saving" | "saved" | "failed"; observed?: boolean };
type Snapshot = { url: string; strokes: InkStroke[]; error?: boolean };

export function useSheetInk(scope: SheetInkScope | undefined, revision: number) {
  const url = scope ? `/api/setlists/ink?item=${scope.itemId}&sheet=${scope.sheetId}` : undefined;
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [local, setLocal] = useState<Record<string, LocalStroke[]>>({});
  const [undoing, setUndoing] = useState<string>();
  const [undoError, setUndoError] = useState<string>();
  const request = useRef<AbortController | undefined>(undefined);
  const writes = useRef(Promise.resolve());
  const pending = url ? local[url] ?? [] : [];
  const saved = snapshot?.url === url ? snapshot?.strokes ?? [] : [];
  const readError = snapshot?.url === url && Boolean(snapshot?.error);
  const savedIds = new Set(saved.map(({ id }) => id));
  const strokes = [...saved, ...pending.filter(({ stroke, observed }) => !observed && !savedIds.has(stroke.id)).map(({ stroke }) => stroke)];

  const reload = useCallback(() => {
    if (!url) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    void fetch(url, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Ink unavailable");
        const strokes: InkStroke[] = await response.json();
        if (controller.signal.aborted) return;
        const ids = new Set(strokes.map(({ id }) => id));
        setSnapshot({ url, strokes });
        setLocal((current) => {
          const entries = current[url];
          if (!entries?.some((entry) => !entry.observed && ids.has(entry.stroke.id))) return current;
          return { ...current, [url]: entries.map((entry) => ids.has(entry.stroke.id) ? { ...entry, observed: true } : entry) };
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSnapshot((current) => ({ url, strokes: current?.url === url ? current.strokes : [], error: true }));
        }
      });
  }, [url]);

  useEffect(() => {
    void reload();
    return () => request.current?.abort();
  }, [reload, revision]);

  async function mutate(path: string, operation: { stroke: InkStroke } | { undo: string }) {
    const response = await fetch(path, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(operation),
    });
    if (!response.ok) throw new Error("Ink save failed");
  }

  function queueStroke(stroke: InkStroke) {
    if (!url) return;
    setLocal((current) => {
      const strokes = current[url] ?? [];
      const saving = { stroke, status: "saving" } as const;
      return { ...current, [url]: strokes.some(({ stroke: entry }) => entry.id === stroke.id)
        ? strokes.map((entry) => entry.stroke.id === stroke.id ? saving : entry)
        : [...strokes, saving] };
    });
    writes.current = writes.current.then(async () => {
      let status: LocalStroke["status"];
      try {
        await mutate(url, { stroke });
        status = "saved";
      } catch {
        status = "failed";
      }
      setLocal((current) => ({
        ...current,
        [url]: (current[url] ?? []).map((entry) => entry.stroke.id === stroke.id ? { ...entry, status } : entry),
      }));
    });
  }

  const last = pending.at(-1);
  const canUndo = Boolean(last && last.status !== "saving" && undoing !== url);

  async function undo() {
    if (!url || !last || !canUndo) return;
    const id = last.stroke.id;
    setUndoError(undefined);
    setUndoing(url);
    try {
      // A network failure can happen after the server saved the stroke.
      await mutate(url, { undo: id });
      setSnapshot((current) => current?.url === url
        ? { ...current, strokes: current.strokes.filter((stroke) => stroke.id !== id) }
        : current);
      setLocal((current) => ({ ...current, [url]: (current[url] ?? []).filter(({ stroke }) => stroke.id !== id) }));
    } catch {
      setUndoError(url);
    } finally {
      setUndoing(undefined);
    }
  }

  const failed = pending.filter(({ status }) => status === "failed");
  return {
    strokes,
    add: queueStroke,
    canUndo,
    undo,
    saving: pending.some(({ status }) => status === "saving") || Boolean(url && undoing === url),
    error: Boolean(failed.length || readError || (url && undoError === url)),
    retry: () => {
      if (readError) void reload();
      failed.forEach(({ stroke }) => queueStroke(stroke));
      if (url && undoError === url) void undo();
    },
  };
}
