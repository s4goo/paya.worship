import { sheetCatalogRoot, scaffoldSheetSong } from "../src/lib/sheet-catalog.ts";

const title = process.argv.slice(2).join(" ").trim();
const result = scaffoldSheetSong(sheetCatalogRoot(), title);
if (!result.ok) {
  console.error(result.message);
  process.exit(1);
}
console.log(`sheets/${result.slug}/song.json`);
