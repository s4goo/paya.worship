"use client";

import { useCallback, useRef, useState } from "react";
import type { ActionResult } from "@/lib/types";

export function useSaveQueue() {
  const queue = useRef(Promise.resolve());
  const [error, setError] = useState<string | null>(null);

  const enqueue = useCallback((task: () => Promise<ActionResult<unknown>>) => {
    queue.current = queue.current
      .then(async () => {
        const result = await task();
        setError(result.ok ? null : result.message);
      })
      .catch(() => {
        setError("저장하지 못했습니다.");
      });
  }, []);

  return { enqueue, error, clearError: () => setError(null) };
}
