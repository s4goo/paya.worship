import { compareKeys } from "./transpose.ts";

export function sheetKeyOptions<T extends { sheetKey: string }>(sheets: T[]) {
  const keyed = [...new Set(sheets.map((sheet) => sheet.sheetKey).filter(Boolean))].sort(compareKeys);
  const unkeyed = sheets.some((sheet) => !sheet.sheetKey);
  return unkeyed ? [...keyed, ""] : keyed;
}

export function defaultSheetKey<T extends { sheetKey: string }>(sheets: T[], preferred: string, fallback: string) {
  const options = new Set(sheetKeyOptions(sheets));
  if (preferred && options.has(preferred)) return preferred;
  if (fallback && options.has(fallback)) return fallback;
  const keyed = [...options].filter(Boolean);
  return keyed[0] ?? "";
}

export function sheetsForKey<T extends { sheetKey: string }>(sheets: T[], key: string) {
  const options = sheetKeyOptions(sheets);
  if (options.length === 0) return sheets;
  return sheets.filter((sheet) => (sheet.sheetKey || "") === key);
}

export function sortSheets<T extends { sheetKey: string }>(sheets: T[]) {
  return sheets
    .map((sheet, index) => ({ sheet, index }))
    .sort((left, right) => {
      if (!left.sheet.sheetKey && !right.sheet.sheetKey) return left.index - right.index;
      if (!left.sheet.sheetKey) return 1;
      if (!right.sheet.sheetKey) return -1;
      const byKey = compareKeys(left.sheet.sheetKey, right.sheet.sheetKey);
      if (byKey !== 0) return byKey;
      return left.index - right.index;
    })
    .map(({ sheet }) => sheet);
}

export function sheetLinkLabel(sheet: { sheetKey: string; label: string; originalName: string }) {
  const name = sheet.label || sheet.originalName;
  return sheet.sheetKey ? `${sheet.sheetKey} ${name}` : name;
}
