export type SheetKind = "image" | "interactive";

export const MUSICXML_MIME = "application/vnd.recordare.musicxml+xml";
export const IMAGE_SHEET_KEY_LOCKED = "이미지 악보에서는 키 변경 기능을 사용할 수 없습니다.";

export function sheetKind(mime: string): SheetKind {
  return mime === MUSICXML_MIME ? "interactive" : "image";
}

export function sheetOptionLabel(sheet: { label: string; sheetKey: string; mime: string }) {
  const kind = sheetKind(sheet.mime) === "interactive" ? "인터랙티브" : "이미지";
  return `${sheet.label} · ${kind} · ${sheet.sheetKey || "키 미지정"}`;
}

export function defaultSheetId<T extends { id: string; mime: string; sheetKey: string }>(sheets: T[], key: string) {
  return (sheets.find((sheet) => sheetKind(sheet.mime) === "interactive")
    ?? sheets.find((sheet) => sheet.sheetKey === key)
    ?? sheets[0])?.id ?? null;
}
