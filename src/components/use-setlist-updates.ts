"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SetlistDetail, SetlistSnapshot, SongOption } from "@/lib/types";

export function useSetlistUpdates(initial: SetlistDetail, initialSongs?: SongOption[]) {
  const setlistId = initial.id;
  const includeSongs = initialSongs !== undefined;
  const request = useRef<AbortController | null>(null);
  const [snapshot, setSnapshot] = useState<{ id: string; data: SetlistSnapshot } | null>(null);
  const [inkRevision, setInkRevision] = useState(0);
  const sync = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      const url = `/api/setlists/${encodeURIComponent(setlistId)}${includeSongs ? "?songs" : ""}`;
      const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) return false;
      const data: SetlistSnapshot = await response.json();
      if (!controller.signal.aborted) setSnapshot({ id: setlistId, data });
      return true;
    } catch {
      // Keep the displayed score and editor drafts while the network is unavailable.
      return controller.signal.aborted;
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, [setlistId, includeSongs]);

  useEffect(() => {
    const url = `/api/setlists/events?setlist=${encodeURIComponent(setlistId)}`;
    let source: EventSource | null = null;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let heartbeatTimer: ReturnType<typeof setTimeout> | undefined;
    let retryDelay = 1000;

    function scheduleRefresh(delay = 80) {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(async () => {
        refreshTimer = undefined;
        if (await sync()) {
          retryDelay = 1000;
        } else if (source && refreshTimer === undefined) {
          scheduleRefresh(retryDelay);
          retryDelay = Math.min(retryDelay * 2, 10_000);
        }
      }, delay);
    }

    function disconnect() {
      source?.close();
      source = null;
      clearTimeout(refreshTimer);
      refreshTimer = undefined;
      clearTimeout(heartbeatTimer);
      request.current?.abort();
    }

    function watchConnection() {
      clearTimeout(heartbeatTimer);
      heartbeatTimer = setTimeout(reconnect, 60_000);
    }

    function syncVisibility() {
      if (document.visibilityState === "hidden") {
        disconnect();
      } else if (!source) {
        source = new EventSource(url);
        source.onopen = () => {
          watchConnection();
          scheduleRefresh();
          setInkRevision((revision) => revision + 1);
        };
        source.addEventListener("heartbeat", watchConnection);
        source.addEventListener("ink", () => {
          watchConnection();
          setInkRevision((revision) => revision + 1);
        });
        source.onmessage = () => scheduleRefresh();
        watchConnection();
      }
    }

    function reconnect() {
      disconnect();
      syncVisibility();
    }

    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    window.addEventListener("pagehide", disconnect);
    window.addEventListener("pageshow", syncVisibility);
    window.addEventListener("online", reconnect);
    return () => {
      disconnect();
      document.removeEventListener("visibilitychange", syncVisibility);
      window.removeEventListener("pagehide", disconnect);
      window.removeEventListener("pageshow", syncVisibility);
      window.removeEventListener("online", reconnect);
    };
  }, [sync, setlistId]);

  const latest = snapshot?.id === setlistId ? snapshot.data : undefined;
  const setlist = latest && (!latest.setlist || latest.setlist.updatedAt >= initial.updatedAt) ? latest.setlist : initial;
  return { setlist, songs: latest?.songs ?? initialSongs, sync, inkRevision };
}
