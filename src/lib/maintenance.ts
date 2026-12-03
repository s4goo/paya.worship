import "server-only";
import { timingSafeEqual } from "node:crypto";
import { getDbConnection } from "@/lib/db";

export function changeMaintenance(enabled: boolean, code: string) {
  const expected = process.env.PAYA_MAINTENANCE_CODE;
  if (!expected || !/^\d{12}$/.test(expected)) {
    return { status: 503, message: "점검 기능이 아직 설정되지 않았습니다." };
  }

  const db = getDbConnection();
  const now = Date.now();
  db.exec("BEGIN IMMEDIATE");
  try {
    const read = db.prepare("SELECT value FROM meta WHERE key = ?");
    const write = db.prepare("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
    const until = Number(read.get("maintenance_retry_after")?.value ?? 0);
    const failures = until > now ? Number(read.get("maintenance_failures")?.value ?? 0) : 0;
    let result;
    if (failures >= 10) {
      result = { status: 429, message: "시도 횟수가 많습니다. 잠시 뒤 다시 시도해 주세요." };
    } else if (!/^\d{12}$/.test(code) || !timingSafeEqual(Buffer.from(code), Buffer.from(expected))) {
      write.run("maintenance_failures", String(failures + 1));
      if (!failures) write.run("maintenance_retry_after", String(now + 60_000));
      result = { status: 403, message: "액세스 코드가 올바르지 않습니다." };
    } else {
      write.run("maintenance", enabled ? "1" : "0");
      db.exec("DELETE FROM meta WHERE key IN ('maintenance_retry_after', 'maintenance_failures')");
      result = { status: 200, message: "" };
    }
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
