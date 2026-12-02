"use client";

import { useCallback, useRef, useState } from "react";
import type { ActionResult } from "@/lib/types";

export function useSaveQueue() {
  const queue = useRef(Promise.resolve());
  const [error, setError] = useState<string | null>(null);

  const enqueue = useCallback(<T,>(task: () => Promise<ActionResult<T>>, reportError = true) => {
    const result = queue.current
      .then(async () => {
        const result = await task();
        if (reportError) setError(result.ok ? null : result.message);
        return result;
      })
      .catch(() => {
        const message = "저장하지 못했습니다.";
        if (reportError) setError(message);
        return { ok: false, message } as const;
      });
    queue.current = result.then(() => undefined);
    return result;
  }, []);

  return { enqueue, error, clearError: () => setError(null) };
}
