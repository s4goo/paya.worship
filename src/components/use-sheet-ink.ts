"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createId } from "@/lib/ids";
import type { InkStroke } from "@/lib/sheet-ink";

export type SheetInkScope = { itemId: string; sheetId: string };
type Edit = { stroke: InkStroke } | { erase: string[] } | { clear: string };
type QueuedEdit = { id: string; edit: Edit };
type Failure = { message: string; retryable: boolean };
type PendingEdit = QueuedEdit & { url: string; state: "queued" | "saving" | Failure | number };
type Snapshot = { revision: number; etag: string | null; strokes: InkStroke[] };
const storagePrefix = "paya:unsent-ink:";
const channelName = "paya:sheet-ink";

function readQueued(url: string): QueuedEdit[] {
  try {
    return JSON.parse(sessionStorage.getItem(storagePrefix + url) ?? "[]");
  } catch {
    return [];
  }
}

function storeQueued(url: string, edit: QueuedEdit, remove = false) {
  try {
    const edits = readQueued(url).filter(({ id }) => id !== edit.id);
    if (!remove) edits.push({ id: edit.id, edit: edit.edit });
    if (edits.length) sessionStorage.setItem(storagePrefix + url, JSON.stringify(edits));
    else sessionStorage.removeItem(storagePrefix + url);
  } catch {
    // The in-memory queue still works if browser storage is disabled or full.
  }
}

function responseRevision(response: Response) {
  const header = response.headers.get("X-Paya-Ink-Revision");
  const revision = header === null ? NaN : Number(header);
  if (!Number.isSafeInteger(revision) || revision < 0) throw new Error("Invalid ink revision");
  return revision;
}

function saveFailure(status: number): Failure {
  if (status === 404) return { message: "이 악보의 필기 저장 위치를 찾을 수 없어요.", retryable: false };
  if (status === 409) return { message: "필기 저장 한도에 도달했어요. 저장되지 않은 마지막 획을 되돌려 주세요.", retryable: false };
  return { message: "서버에 필기를 저장하지 못했어요.", retryable: status >= 500 || status === 429 };
}

export function useSheetInk(scope: SheetInkScope | undefined, revision: number) {
  const url = scope ? `/api/setlists/ink?item=${scope.itemId}&sheet=${scope.sheetId}` : undefined;
  const [snapshots, setSnapshots] = useState<Record<string, Snapshot>>({});
  const saved = useRef(new Map<string, Snapshot>());
  const queue = useRef<PendingEdit[]>([]);
  const [pending, setPending] = useState<PendingEdit[]>([]);
  const writers = useRef(new Set<string>());
  const broadcast = useRef<BroadcastChannel | null>(null);
  const [readError, setReadError] = useState<string>();
  const [refresh, setRefresh] = useState(0);

  const updateQueue = useCallback((update: (entries: PendingEdit[]) => PendingEdit[]) => {
    queue.current = update(queue.current);
    setPending(queue.current);
  }, []);

  const flush = useCallback(async (target: string, retry = false) => {
    if (writers.current.has(target)) return;
    writers.current.add(target);
    function setStatus(id: string, state: PendingEdit["state"]) {
      updateQueue((current) => current.map((entry) => entry.id === id ? { ...entry, state } : entry));
    }

    try {
      while (true) {
        const entry = queue.current.find((entry) => entry.url === target && typeof entry.state !== "number");
        if (!entry || (typeof entry.state === "object" && !retry)) break;
        retry = false;
        setStatus(entry.id, "saving");
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 12_000);
        try {
          const response = await fetch(target, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(entry.edit),
            keepalive: true,
            signal: controller.signal,
          });
          if (response.status !== 204) {
            setStatus(entry.id, saveFailure(response.status));
            break;
          }
          const acknowledged = responseRevision(response);
          storeQueued(target, entry, true);
          const known = saved.current.get(target)?.revision ?? -1;
          if (acknowledged > known) setStatus(entry.id, acknowledged);
          else updateQueue((current) => current.filter(({ id }) => id !== entry.id));
          setRefresh((count) => count + 1);
          broadcast.current?.postMessage(target);
        } catch {
          setStatus(entry.id, { message: "서버 연결을 확인한 뒤 다시 시도해 주세요.", retryable: true });
          break;
        } finally {
          window.clearTimeout(timeout);
        }
      }
    } finally {
      writers.current.delete(target);
    }
  }, [updateQueue]);

  useEffect(() => {
    if (!url) return;
    let channel: BroadcastChannel | undefined;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(channelName);
      broadcast.current = channel;
      channel.onmessage = ({ data }) => {
        if (data === url) setRefresh((count) => count + 1);
      };
    }

    const retry = () => { void flush(url, true); };
    window.addEventListener("online", retry);
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const existing = new Set(queue.current.map(({ id }) => id));
      const recovered = readQueued(url).filter(({ id }) => !existing.has(id));
      if (recovered.length) {
        updateQueue((current) => [...current, ...recovered.map((entry) => ({ ...entry, url, state: "queued" as const }))]);
      }
      retry();
    });
    return () => {
      cancelled = true;
      broadcast.current = null;
      channel?.close();
      window.removeEventListener("online", retry);
    };
  }, [url, flush, updateQueue]);

  useEffect(() => {
    if (!url) return;
    let request: AbortController | undefined;
    function read(poll = false) {
      if (!url || request) return;
      const controller = new AbortController();
      request = controller;
      const etag = saved.current.get(url)?.etag;
      void fetch(poll ? `${url}&poll=1` : url, {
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
          revision: responseRevision(response),
          etag: response.headers.get("ETag"),
          strokes: await response.json(),
        };
        if (!Array.isArray(next.strokes)) throw new Error("Invalid ink snapshot");
        if (controller.signal.aborted || next.revision < (saved.current.get(url)?.revision ?? -1)) return;
        saved.current.set(url, next);
        setSnapshots((current) => ({ ...current, [url]: next }));
        setReadError(undefined);
        updateQueue((current) => current.filter((entry) =>
          entry.url !== url || typeof entry.state !== "number" || entry.state > next.revision));
      }).catch(() => {
        if (!controller.signal.aborted) setReadError(url);
      }).finally(() => {
        if (request === controller) request = undefined;
      });
    }

    function readVisible() {
      if (!document.hidden) read();
    }
    read();
    // Poll only the visible page when a live notification is lost.
    const timer = window.setInterval(() => {
      if (!document.hidden) read(true);
    }, 4_000);
    window.addEventListener("online", readVisible);
    window.addEventListener("pageshow", readVisible);
    document.addEventListener("visibilitychange", readVisible);
    return () => {
      request?.abort();
      window.clearInterval(timer);
      window.removeEventListener("online", readVisible);
      window.removeEventListener("pageshow", readVisible);
      document.removeEventListener("visibilitychange", readVisible);
    };
  }, [url, revision, refresh, updateQueue]);

  const snapshot = url ? snapshots[url] : undefined;
  const savedRevision = snapshot?.revision ?? -1;
  const active = pending.filter((entry) => entry.url === url && (typeof entry.state !== "number" || entry.state > savedRevision));
  const visible = new Map(snapshot?.strokes.map((stroke) => [stroke.id, stroke]));
  for (const { edit } of active) {
    if ("stroke" in edit) visible.set(edit.stroke.id, edit.stroke);
    else if ("erase" in edit) for (const id of edit.erase) visible.delete(id);
    else visible.clear();
  }
  const strokes = [...visible.values()];
  const firstUnsent = active.find(({ state }) => typeof state !== "number");
  const failure = typeof firstUnsent?.state === "object" ? firstUnsent.state : undefined;

  useEffect(() => {
    if (!url || !failure?.retryable) return;
    const timer = window.setTimeout(() => {
      if (navigator.onLine) void flush(url, true);
    }, 6_000);
    return () => window.clearTimeout(timer);
  }, [url, failure, flush]);

  function enqueue(edit: Edit) {
    if (!url) return;
    const entry = { id: createId(), url, edit, state: "queued" } as const;
    storeQueued(url, entry);
    updateQueue((current) => [...current, entry]);
    void flush(url);
  }

  function discardUnsent(matches: (edit: Edit) => boolean) {
    if (!url) return;
    const skipped = queue.current.filter((entry) => entry.url === url &&
      (entry.state === "queued" || typeof entry.state === "object") &&
      matches(entry.edit));
    if (!skipped.length) return;
    const ids = new Set(skipped.map((entry) => entry.id));
    for (const entry of skipped) storeQueued(url, entry, true);
    updateQueue((current) => current.filter((entry) => !ids.has(entry.id)));
  }

  function erase(ids: string[]) {
    const targets = [...new Set(ids)].filter((id) => visible.has(id));
    if (!targets.length) return;
    // The server erase also covers additions whose response was lost.
    discardUnsent((edit) => "stroke" in edit && targets.includes(edit.stroke.id));
    enqueue({ erase: targets });
  }

  function clear() {
    discardUnsent(() => true);
    enqueue({ clear: createId() });
  }

  const last = strokes.at(-1);
  return {
    strokes,
    add: (stroke: InkStroke) => enqueue({ stroke }),
    canUndo: Boolean(last),
    undo: () => { if (last) erase([last.id]); },
    erase,
    clear,
    saving: active.length > 0,
    error: failure?.message ?? (url && readError === url ? "서버에서 저장된 필기를 불러오지 못했어요." : undefined),
    retry: () => {
      setRefresh((count) => count + 1);
      if (url) void flush(url, true);
    },
  };
}
