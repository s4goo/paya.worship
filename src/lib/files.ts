import "server-only";
import fs from "node:fs";
import path from "node:path";

export const SHEET_EXTENSIONS: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

export const MAX_SHEET_BYTES = 20 * 1024 * 1024;

export function dataRoot() {
  return path.resolve(process.cwd(), "data");
}

export function sheetsRoot() {
  return path.join(dataRoot(), "sheets");
}

export function ensureDataDirs() {
  fs.mkdirSync(dataRoot(), { recursive: true });
  fs.mkdirSync(sheetsRoot(), { recursive: true });
}

export function sheetAbsolutePath(storedName: string) {
  const root = path.resolve(sheetsRoot());
  const full = path.resolve(root, storedName);
  if (full !== root && !full.startsWith(root + path.sep)) {
    throw new Error("잘못된 악보 경로입니다.");
  }
  return full;
}

export function removeSheetFile(storedName: string) {
  const full = sheetAbsolutePath(storedName);
  if (fs.existsSync(full)) fs.unlinkSync(full);
}

export async function writeSheetFile(storedName: string, bytes: Uint8Array) {
  await fs.promises.writeFile(sheetAbsolutePath(storedName), bytes);
}

export function readSheetFile(storedName: string) {
  return fs.promises.readFile(sheetAbsolutePath(storedName));
}

export function safeOriginalName(name: string) {
  const base = path.basename(name).replace(/[^\w.\- ()[\]가-힣]/g, "_").slice(0, 180);
  return base || "sheet";
}
