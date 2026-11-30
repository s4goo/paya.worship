import { loadCatalog, repertoireRoot } from "../src/lib/repertoire.ts";

const loaded = loadCatalog(repertoireRoot());
for (const issue of loaded.issues) {
  console.error(`고정 곡 ${issue.slug}: ${issue.message}`);
}
if (loaded.issues.length > 0) process.exit(1);
console.log(`고정 곡 ${loaded.songs.length}개를 확인했습니다.`);
