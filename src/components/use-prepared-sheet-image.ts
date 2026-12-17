"use client";

import { useEffect, useState } from "react";
import { loadSheetImage, peekSheetImage, type PreparedImage } from "@/components/sheet-cache";

export function usePreparedSheetImage(sheetId?: string) {
  const peeked = sheetId ? peekSheetImage(sheetId) : undefined;
  const [loaded, setLoaded] = useState<{ id: string; image: PreparedImage | null }>();

  useEffect(() => {
    if (!sheetId || peekSheetImage(sheetId)) return;
    let cancelled = false;
    void loadSheetImage(sheetId, "visible").then((image) => {
      if (!cancelled) setLoaded({ id: sheetId, image });
    });
    return () => { cancelled = true; };
  }, [sheetId]);

  if (!sheetId) return undefined;
  if (peeked) return peeked;
  if (loaded?.id === sheetId) return loaded.image;
  return undefined;
}
