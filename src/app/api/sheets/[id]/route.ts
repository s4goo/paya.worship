import { readSheetFile } from "@/lib/files";
import { getSheetFile } from "@/lib/queries";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const sheet = await getSheetFile(id);
  if (!sheet) return new Response("악보를 찾지 못했습니다.", { status: 404 });

  const bytes = await readSheetFile(sheet.storedName);
  return new Response(bytes, {
    headers: {
      "Content-Type": sheet.mime || "application/octet-stream",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(sheet.originalName)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
