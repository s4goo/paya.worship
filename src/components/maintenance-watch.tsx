"use client";

import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";

function WatchMaintenance() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname === "/maintenance") return;
    const controller = new AbortController();
    let checking = false;

    async function check(poll = false) {
      if (checking || document.hidden) return;
      checking = true;
      try {
        const response = await fetch(poll ? "/api/maintenance?poll=1" : "/api/maintenance", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (response.ok && (await response.json()).enabled && !controller.signal.aborted) {
          window.location.replace("/maintenance");
        }
      } catch {
        // Retry on the next poll when the network becomes available.
      } finally {
        checking = false;
      }
    }

    const checkNow = () => { void check(); };
    checkNow();
    const interval = window.setInterval(() => { void check(true); }, 3000);
    document.addEventListener("visibilitychange", checkNow);
    window.addEventListener("pageshow", checkNow);
    return () => {
      controller.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", checkNow);
      window.removeEventListener("pageshow", checkNow);
    };
  }, [pathname]);

  return null;
}

export function MaintenanceWatch() {
  return <Suspense fallback={null}><WatchMaintenance /></Suspense>;
}
