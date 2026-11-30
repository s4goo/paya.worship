import { repertoireRoot, scaffoldRepertoireSong } from "../src/lib/repertoire.ts";

const title = process.argv.slice(2).join(" ").trim();
const result = scaffoldRepertoireSong(repertoireRoot(), title);
if (!result.ok) {
  console.error(result.message);
  process.exit(1);
}
console.log(`repertoire/${result.slug}/song.json`);
