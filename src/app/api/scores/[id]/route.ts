import fs from "node:fs";
import { getScoreFile } from "@/lib/queries";
import { catalogScoreAbsolutePath, sheetCatalogRoot } from "@/lib/sheet-catalog";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const score = await getScoreFile(id);
  if (!score) return new Response("악보를 찾지 못했습니다.", { status: 404 });

  try {
    const xml = await fs.promises.readFile(catalogScoreAbsolutePath(sheetCatalogRoot(), score.catalogSlug, score.scoreFile), "utf8");
    return new Response(xml, {
      headers: {
        "Content-Type": "text/xml; charset=utf-8",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("악보를 찾지 못했습니다.", { status: 404 });
  }
}
