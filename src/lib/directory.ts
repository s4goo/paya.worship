import "server-only";
import { getDb } from "@/lib/db";

export type DirectoryKind = "leader" | "member" | "artist";
export type DirectoryEntry = { id: number; name: string };

export function listNames(kind: DirectoryKind) {
  const entries = getDb().prepare("SELECT id, name FROM directory_names WHERE kind = ?").all(kind) as DirectoryEntry[];
  return entries.map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "ko"));
}
