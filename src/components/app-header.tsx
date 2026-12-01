"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "오늘" },
  { href: "/setlists", label: "콘티" },
  { href: "/songs", label: "곡" },
];

export function AppHeader({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-sheet px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 tablet:static tablet:px-8 tablet:pt-6 tablet:pb-5 desktop:static desktop:z-auto desktop:min-h-screen desktop:overflow-hidden desktop:border-r desktop:border-b-0 desktop:bg-menu desktop:px-3 desktop:py-4">
      <div className="flex items-center justify-between gap-3 desktop:flex-col desktop:items-stretch">
        <Link href="/" className="desk-brand flex min-w-0 items-baseline gap-2 desktop:order-2 desktop:mt-4 desktop:block">
          <span className="text-lg font-bold tablet:text-2xl">PAYA </span>
          <span className="text-sm text-muted">Praise God</span>
        </Link>
        <button
          type="button"
          className="menu-toggle inline-flex h-11 w-11 shrink-0 items-center justify-center desktop:order-1"
          aria-expanded={open}
          aria-controls="desk-nav"
          aria-label={open ? "메뉴 접기" : "메뉴 열기"}
          onClick={onToggle}
        >
          <span className="menu-toggle-icon" aria-hidden="true" />
        </button>
      </div>
      <div id="desk-nav" className="desk-nav">
        <div>
          <nav className="flex gap-1 pt-2 tablet:grid tablet:grid-cols-3 tablet:gap-2 tablet:pt-4 desktop:flex desktop:flex-col desktop:gap-1 desktop:pt-6" aria-label="주요">
            {links.map((link) => {
              const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center px-3 text-sm font-medium ${active ? "text-ink" : "text-muted hover:text-ink"}`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
