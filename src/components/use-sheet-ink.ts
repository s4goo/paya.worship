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
  const [removals, setRemovals] = useState<Record<string, Record<string, "saving" | "saved" | "failed">>>({});
  const request = useRef<AbortController | undefined>(undefined);
  const writes = useRef(Promise.resolve());
  const pending = url ? local[url] ?? [] : [];
  const saved = snapshot?.url === url ? snapshot?.strokes ?? [] : [];
  const readError = snapshot?.url === url && Boolean(snapshot?.error);
  const savedIds = new Set(saved.map(({ id }) => id));
  const removedHere = url ? removals[url] ?? {} : {};
  const strokes = [...saved, ...pending.filter(({ stroke, observed }) => !observed && !savedIds.has(stroke.id)).map(({ stroke }) => stroke)]
    .filter(({ id }) => removedHere[id] !== "saving" && removedHere[id] !== "saved");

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

  async function mutate(path: string, operation: { stroke: InkStroke } | { erase: string[] }) {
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

  function erase(ids: string[]) {
    if (!url) return;
    const targets = [...new Set(ids)].filter((id) => removedHere[id] !== "saving" && removedHere[id] !== "saved");
    if (!targets.length) return;
    const mark = (status: "saving" | "saved" | "failed") => setRemovals((current) => {
      const next = { ...current[url] };
      for (const id of targets) next[id] = status;
      return { ...current, [url]: next };
    });
    mark("saving");
    writes.current = writes.current.then(async () => {
      try {
        await mutate(url, { erase: targets });
        mark("saved");
        const deleted = new Set(targets);
        setLocal((current) => ({ ...current, [url]: (current[url] ?? []).filter(({ stroke }) => !deleted.has(stroke.id)) }));
      } catch {
        mark("failed");
      }
    });
  }

  const last = strokes.at(-1);
  const failed = pending.filter(({ stroke, status }) => status === "failed" && !removedHere[stroke.id]);
  const failedRemovals = Object.keys(removedHere).filter((id) => removedHere[id] === "failed");
  return {
    strokes,
    add: queueStroke,
    canUndo: Boolean(last),
    undo: () => { if (last) erase([last.id]); },
    erase,
    saving: pending.some(({ status }) => status === "saving") || Object.values(removedHere).includes("saving"),
    error: Boolean(failed.length || readError || failedRemovals.length),
    retry: () => {
      if (readError) void reload();
      failed.forEach(({ stroke }) => queueStroke(stroke));
      erase(failedRemovals);
    },
  };
}
