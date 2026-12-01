"use client";

import { useState, type ReactNode } from "react";
import { AppHeader } from "@/components/app-header";

export function DeskShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(true);

  return (
    <div className={`desk-shell ${open ? "is-open" : ""}`}>
      <AppHeader open={open} onToggle={() => setOpen((value) => !value)} />
      <main className="min-w-0 bg-sheet px-4 py-5 tablet:px-8 tablet:py-8 desktop:min-h-screen desktop:bg-stage desktop:px-8 desktop:py-8">
        {children}
      </main>
    </div>
  );
}
