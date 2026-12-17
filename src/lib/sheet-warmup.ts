import { sheetKind, type SheetKind } from "./sheet-selection.ts";

export type WarmSheet = {
  itemId: string;
  sheetId: string;
  kind: SheetKind;
};

// The next score matters most during a page turn. Then keep the previous one,
// and one further ahead, so a quick second turn is already downloading.
const warmOffsets = [1, -1, 2];

export function sheetsToWarm(items: readonly {
  id: string;
  selectedSheetId: string | null;
  sheets: readonly { id: string; mime: string }[];
}[], index: number): WarmSheet[] {
  const warmed: WarmSheet[] = [];
  const seen = new Set<string>();
  for (const offset of warmOffsets) {
    const item = items[index + offset];
    if (!item?.selectedSheetId) continue;
    const sheet = item.sheets.find((entry) => entry.id === item.selectedSheetId);
    if (!sheet) continue;
    const key = `${item.id}:${sheet.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    warmed.push({ itemId: item.id, sheetId: sheet.id, kind: sheetKind(sheet.mime) });
  }
  return warmed;
}
