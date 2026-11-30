"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "오늘" },
  { href: "/setlists", label: "콘티" },
  { href: "/songs", label: "곡" },
];

export function AppHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-sheet px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 lg:static lg:z-auto lg:min-h-screen lg:border-r lg:border-b-0 lg:bg-table lg:px-4 lg:py-8">
      <div className="flex items-center justify-between gap-3 lg:block">
        <Link href="/" className="flex items-baseline gap-2 lg:block">
          <span className="text-lg font-bold">Paya</span>
          <span className="text-sm text-muted">찬양 콘티</span>
        </Link>
        <nav className="flex gap-1 lg:mt-8 lg:flex-col lg:gap-1" aria-label="주요">
          {links.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium lg:border-b-0 lg:border-l-2 lg:px-3 ${
                  active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
