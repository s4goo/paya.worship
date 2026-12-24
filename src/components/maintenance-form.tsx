"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/button";

export function MaintenanceForm({ enabled, admin = false }: { enabled: boolean; admin?: boolean }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const code = new FormData(event.currentTarget).get("code");
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(admin && enabled ? { enabled: false } : { enabled: !enabled, code }),
      });
      if (!response.ok) {
        const error = await response.json();
        setMessage(error.message);
        return;
      }
      window.location.replace(enabled ? "/" : "/maintenance");
    } catch {
      setMessage("점검 상태를 변경하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-4">
      {!(admin && enabled) && <label className="block space-y-1">
        <span className="block text-sm font-semibold">액세스 코드</span>
        <input className="field" name="code" type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]{12}" required maxLength={12} />
      </label>}
      {message && <p className="text-sm text-danger" role="alert">{message}</p>}
      <Button type="submit" disabled={pending} className="min-h-11 w-full">
        {pending ? "확인 중…" : enabled ? "점검 해제" : "점검 시작"}
      </Button>
    </form>
  );
}
