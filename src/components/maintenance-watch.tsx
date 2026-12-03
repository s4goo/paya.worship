"use client";

import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";

function WatchMaintenance() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname === "/maintenance") return;
    const controller = new AbortController();
    let checking = false;

    async function check() {
      if (checking || document.hidden) return;
      checking = true;
      try {
        const response = await fetch("/api/maintenance", { cache: "no-store", signal: controller.signal });
        if (response.ok && (await response.json()).enabled && !controller.signal.aborted) {
          window.location.replace("/maintenance");
        }
      } catch {
        // Retry on the next poll when the network becomes available.
      } finally {
        checking = false;
      }
    }

    void check();
    const interval = window.setInterval(check, 3000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    return () => {
      controller.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
    };
  }, [pathname]);

  return null;
}

export function MaintenanceWatch() {
  return <Suspense fallback={null}><WatchMaintenance /></Suspense>;
}
