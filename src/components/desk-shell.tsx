"use client";

import { useState, type ReactNode } from "react";
import { AppHeader } from "@/components/app-header";

export function DeskShell({ version, account, children }: { version: string; account: string | null; children: ReactNode }) {
  const [open, setOpen] = useState(true);

  return (
    <div className={`desk-shell ${open ? "is-open" : ""}`}>
      <AppHeader version={version} account={account} />
      <main className="min-w-0 bg-sheet px-4 py-5 tablet:px-8 tablet:py-8 desktop:min-h-screen desktop:bg-stage desktop:px-8 desktop:py-8">
        <button
          type="button"
          className="menu-toggle mb-4 inline-flex h-11 w-11 items-center justify-center"
          aria-expanded={open}
          aria-controls="desk-nav"
          aria-label={open ? "메뉴 접기" : "메뉴 열기"}
          onClick={() => setOpen((value) => !value)}
        >
          <span className="menu-toggle-icon" aria-hidden="true" />
        </button>
        {children}
      </main>
    </div>
  );
}
