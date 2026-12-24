"use client";

import { useState, useTransition } from "react";
import { changeDirectory, enableMaintenance } from "@/actions/admin";
import { Button } from "@/components/button";
import type { DirectoryEntry, DirectoryKind } from "@/lib/directory";

export function MaintenanceControl() {
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-6">
      <div>
        <h2 className="font-semibold">점검 모드</h2>
        <p className="mt-1 text-sm text-muted">점검을 시작하면 모든 기기에 점검 화면이 표시됩니다.</p>
      </div>
      <Button tone="ghost" disabled={pending} onClick={() => {
        if (window.confirm("모든 사용자가 점검 화면으로 이동합니다. 점검을 시작할까요?")) {
          start(async () => setMessage(await enableMaintenance()));
        }
      }}>점검 시작</Button>
      {message && <p role="alert" className="text-sm text-danger">{message}</p>}
    </section>
  );
}

export function DirectoryPanel({ kind, entries }: { kind: DirectoryKind; entries: DirectoryEntry[] }) {
  const label = { leader: "인도자", member: "세션", artist: "아티스트" }[kind];
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<DirectoryEntry | null>(null);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  function submit(op: "add" | "rename" | "remove", id: number, name: string) {
    setMessage("");
    start(async () => {
      try {
        const error = await changeDirectory(kind, op, id, name);
        setMessage(error);
        if (!error && op === "add") setNewName("");
        if (!error && op !== "add") setEditing(null);
      } catch {
        setMessage("목록을 저장하지 못했습니다. 다시 시도해 주세요.");
      }
    });
  }
  return (
    <section className="min-w-0 space-y-3">
      <h2 className="text-lg font-semibold">{label} 목록</h2>
      <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); submit("add", 0, newName); }}>
        <input className="field min-w-0 flex-1" aria-label={label + " 이름"} placeholder={label + " 이름"} required maxLength={120}
          value={newName} disabled={pending} onChange={(event) => setNewName(event.target.value)} />
        <Button type="submit" disabled={pending}>추가</Button>
      </form>
      {message && <p role="alert" className="text-sm text-danger">{message}</p>}
      {entries.length === 0 && <p className="border-t border-line pt-4 text-sm text-muted">등록된 이름이 없습니다.</p>}
      <ul className="divide-y divide-line">
        {entries.map((entry) => (
          <li key={entry.id} className="py-2">
            {editing?.id === entry.id ? (
              <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); submit("rename", editing.id, editing.name); }}>
                <input className="field min-w-0 flex-1" aria-label="수정할 이름" required maxLength={120} value={editing.name}
                  disabled={pending} onChange={(event) => setEditing({ ...editing, name: event.target.value })} />
                <Button type="submit" disabled={pending}>저장</Button>
                <Button tone="ghost" disabled={pending} onClick={() => setEditing(null)}>취소</Button>
              </form>
            ) : (
              <div className="flex items-center gap-3">
                <span className="min-w-0 flex-1 break-words">{entry.name}</span>
                <button className="min-h-11 text-sm text-muted" disabled={pending} onClick={() => setEditing(entry)}>수정</button>
                <button className="min-h-11 text-sm text-muted" disabled={pending} onClick={() => {
                  if (window.confirm(`‘${entry.name}’을 목록에서 삭제할까요? 기존 곡과 콘티에는 입력한 이름이 유지됩니다.`)) submit("remove", entry.id, entry.name);
                }}>삭제</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
