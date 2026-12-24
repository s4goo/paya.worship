"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { endAdminSession, isAdmin, startAdminSession } from "@/lib/admin";
import { getDb, getDbConnection } from "@/lib/db";
import type { DirectoryKind } from "@/lib/directory";

export async function login(form: FormData) {
  return startAdminSession(String(form.get("username") ?? ""), String(form.get("password") ?? ""));
}

export async function logout() {
  await endAdminSession();
  redirect("/");
}

export async function enableMaintenance() {
  if (!(await isAdmin())) return "관리자 로그인이 필요합니다.";
  getDbConnection().prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('maintenance', '1')").run();
  redirect("/maintenance");
}

export async function changeDirectory(kind: DirectoryKind, operation: "add" | "rename" | "remove", id: number, input: string) {
  if (!(await isAdmin())) return "관리자 로그인이 필요합니다.";
  if (kind !== "artist" && kind !== "member" && kind !== "leader") return "목록을 확인해 주세요.";
  const name = input.normalize("NFC").trim().replace(/\s+/g, " ");
  if (operation !== "remove" && (!name || name.length > 120)) return "이름을 1~120자로 입력해 주세요.";
  const db = getDb();
  if (operation === "add") {
    const result = db.prepare("INSERT INTO directory_names(kind, name) VALUES (?, ?) ON CONFLICT DO NOTHING").run(kind, name);
    if (!result.changes) return "이미 등록된 이름입니다.";
  } else if (operation === "rename") {
    const result = db.prepare("UPDATE OR IGNORE directory_names SET name = ? WHERE kind = ? AND id = ?").run(name, kind, id);
    if (!result.changes) return "중복된 이름이거나 이미 삭제된 항목입니다.";
  } else if (operation === "remove") {
    db.prepare("DELETE FROM directory_names WHERE kind = ? AND id = ?").run(kind, id);
  } else {
    return "요청을 확인해 주세요.";
  }
  revalidatePath("/admin");
  revalidatePath(kind === "artist" ? "/songs" : "/setlists", "layout");
  return "";
}
