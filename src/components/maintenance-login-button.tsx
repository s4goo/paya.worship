"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { login, logout } from "@/actions/admin";
import { Button } from "@/components/button";

const HOLD_MS = 5_000;

export function MaintenanceLoginButton({ account, className }: { account: string | null; className: string }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const held = useRef(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function cancelHold() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }

  function startHold() {
    cancelHold();
    held.current = false;
    timer.current = setTimeout(() => {
      timer.current = null;
      held.current = true;
      window.location.assign(new URL("/maintenance", window.location.origin));
    }, HOLD_MS);
  }

  useEffect(() => {
    window.addEventListener("blur", cancelHold);
    document.addEventListener("visibilitychange", cancelHold);
    return () => {
      cancelHold();
      window.removeEventListener("blur", cancelHold);
      document.removeEventListener("visibilitychange", cancelHold);
    };
  }, []);

  return (
    <>
    <button
      type="button"
      className={`${className} select-none [-webkit-touch-callout:none]`}
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        startHold();
      }}
      onPointerMove={(event) => {
        if (timer.current === null || !event.isPrimary) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) cancelHold();
      }}
      onPointerUp={cancelHold}
      onPointerCancel={cancelHold}
      onLostPointerCapture={cancelHold}
      onBlur={cancelHold}
      onKeyDown={(event) => {
        if (event.key !== " " && event.key !== "Enter") return;
        if (event.repeat) event.preventDefault();
        else if (event.key === " ") startHold();
      }}
      onKeyUp={(event) => {
        if (event.key === " " || event.key === "Enter") cancelHold();
      }}
      aria-haspopup="dialog"
      onClick={() => {
        if (!held.current) {
          setMessage("");
          form.current?.reset();
          dialog.current?.showModal();
        }
      }}
    >
      {account ?? "로그인"}
    </button>
    <dialog ref={dialog} aria-labelledby="account-title" className="fixed inset-0 m-auto w-[min(calc(100%-2rem),24rem)] border border-line bg-sheet p-6 text-ink backdrop:bg-black/35">
      <div className="mb-5 flex items-center justify-between">
        <h2 id="account-title" className="text-xl font-semibold">{account ? "관리자 계정" : "관리자 로그인"}</h2>
        <button type="button" className="min-h-11 px-2 text-sm text-muted" onClick={() => dialog.current?.close()}>닫기</button>
      </div>
      {account ? (
        <form action={logout} onSubmit={() => dialog.current?.close()} className="space-y-4">
          <p>{account}</p>
          <Button type="submit" tone="ghost">로그아웃</Button>
        </form>
      ) : (
        <form ref={form} className="space-y-4" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(async () => {
            try {
              const error = await login(data);
              setMessage(error);
              if (!error) dialog.current?.close();
            } catch {
              setMessage("로그인하지 못했습니다. 다시 시도해 주세요.");
            }
          });
        }}>
          <label className="block text-sm text-muted">아이디<input className="field mt-1" name="username" autoComplete="username" required /></label>
          <label className="block text-sm text-muted">비밀번호<input className="field mt-1" type="password" name="password" autoComplete="current-password" required /></label>
          {message && <p role="alert" className="text-sm text-danger">{message}</p>}
          <Button type="submit" disabled={pending} className="w-full">{pending ? "로그인 중…" : "로그인"}</Button>
        </form>
      )}
    </dialog>
    </>
  );
}
