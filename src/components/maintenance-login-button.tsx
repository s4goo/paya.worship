"use client";

import { useEffect, useRef } from "react";

const HOLD_MS = 10_000;

export function MaintenanceLoginButton({ className }: { className: string }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function cancelHold() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }

  function startHold() {
    cancelHold();
    timer.current = setTimeout(() => {
      timer.current = null;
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
        event.preventDefault();
        if (!event.repeat) startHold();
      }}
      onKeyUp={(event) => {
        if (event.key === " " || event.key === "Enter") cancelHold();
      }}
    >
      로그인
    </button>
  );
}
