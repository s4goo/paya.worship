import fs from "node:fs";
import { readSheetFile } from "@/lib/files";
import { getSheetFile } from "@/lib/queries";
import { catalogSheetAbsolutePath, sheetCatalogRoot } from "@/lib/sheet-catalog";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const sheet = await getSheetFile(id);
  if (!sheet) return new Response("악보를 찾지 못했습니다.", { status: 404 });

  let bytes: ArrayBuffer;
  try {
    const file =
      sheet.catalogSlug && sheet.catalogFile
        ? await fs.promises.readFile(catalogSheetAbsolutePath(sheetCatalogRoot(), sheet.catalogSlug, sheet.catalogFile))
        : await readSheetFile(sheet.storedName);
    bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
  } catch {
    return new Response("악보를 찾지 못했습니다.", { status: 404 });
  }
  return new Response(bytes, {
    headers: {
      "Content-Type": sheet.mime || "application/octet-stream",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(sheet.originalName)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
