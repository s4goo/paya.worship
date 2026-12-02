"use client";

import { useCallback, useState } from "react";

export function useSetlistSelection(items: readonly { id: string }[]) {
  const [selected, setSelected] = useState({ id: items[0]?.id, index: 0 });
  const matchedIndex = items.findIndex((item) => item.id === selected.id);
  const index = matchedIndex === -1 ? Math.min(selected.index, Math.max(0, items.length - 1)) : matchedIndex;
  const id = items[index]?.id;

  if (id !== selected.id || index !== selected.index) setSelected({ id, index });

  const select = useCallback((id: string, index: number) => setSelected({ id, index }), []);
  return { index, id, select };
}
