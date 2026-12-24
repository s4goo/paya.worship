import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getDbConnection } from "@/lib/db";

const cookieName = "paya-admin";
const lifetime = 7 * 24 * 60 * 60;
export const adminName = "s4goo";

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

export async function isAdmin() {
  await connection();
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return false;
  return Boolean(getDbConnection().prepare(
    "SELECT 1 FROM admin_sessions WHERE token_hash = ? AND expires_at > ?",
  ).get(digest(token).toString("hex"), Date.now()));
}

export async function startAdminSession(username: string, password: string) {
  const expected = process.env.PAYA_ADMIN_PASSWORD;
  if (!expected) return "관리자 로그인이 설정되지 않았습니다.";
  const db = getDbConnection();
  const now = Date.now();
  const attempt = db.prepare(`
    INSERT INTO admin_login_attempts VALUES (1, ?, 1)
    ON CONFLICT(id) DO UPDATE SET
      attempts = CASE WHEN window_end <= ? THEN 1 ELSE attempts + 1 END,
      window_end = CASE WHEN window_end <= ? THEN excluded.window_end ELSE window_end END
    RETURNING attempts
  `).get(now + 60_000, now, now);
  if (Number(attempt?.attempts) > 10) return "시도 횟수가 많습니다. 잠시 후 다시 시도해 주세요.";
  if (username !== adminName || password.length > 1024 || !timingSafeEqual(digest(password), digest(expected))) {
    return "아이디 또는 비밀번호를 확인해 주세요.";
  }
  const token = randomBytes(32).toString("hex");
  db.prepare("DELETE FROM admin_login_attempts").run();
  db.prepare("DELETE FROM admin_sessions WHERE expires_at <= ?").run(now);
  db.prepare("INSERT INTO admin_sessions VALUES (?, ?)").run(digest(token).toString("hex"), now + lifetime * 1000);
  (await cookies()).set(cookieName, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: lifetime,
  });
  return "";
}

export async function endAdminSession() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) getDbConnection().prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(digest(token).toString("hex"));
  jar.delete(cookieName);
}
